import http from 'node:http';
import crypto from 'node:crypto';
import 'dotenv/config';

const PORT = Number(process.env.PORT || 3001);
const LYNK_BASE = 'https://api.lynk.id';
const API_KEY = process.env.LYNK_API_KEY;
const MERCHANT_KEY = process.env.LYNK_MERCHANT_KEY || '';

if (!API_KEY) {
  console.error('[Trunch Store Server] Missing LYNK_API_KEY in .env');
  process.exit(1);
}

// In-memory store for recent webhook events (for demo/inspection)
const recentWebhooks = [];

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key',
    ...extraHeaders,
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function callLynk(path, { method = 'GET', body = null, headers = {}, skipAuth = false } = {}) {
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (!skipAuth) {
    reqHeaders.Authorization = `Bearer ${API_KEY}`;
  }
  if (body !== null) {
    reqHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${LYNK_BASE}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });

  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { status: 'error', code: 'UPSTREAM_NON_JSON', message: text, data: null };
  }

  const retryAfter = response.headers.get('retry-after');
  return {
    statusCode: response.status,
    json,
    retryAfter,
  };
}

async function fetchAllBlocks(q = '') {
  const items = [];
  let cursor = null;
  let lastMeta = null;

  do {
    const params = new URLSearchParams({ limit: '100' });
    if (q) params.set('q', q);
    if (cursor) params.set('cursor', cursor);

    const { statusCode, json } = await callLynk(`/v1/blocks?${params.toString()}`);
    if (statusCode !== 200 || json.status !== 'success') {
      return { statusCode, json };
    }
    lastMeta = json;
    if (Array.isArray(json.data?.items)) {
      items.push(...json.data.items);
    }
    cursor = json.data?.next_cursor || null;
  } while (cursor);

  return {
    statusCode: 200,
    json: {
      ...lastMeta,
      data: {
        items,
        next_cursor: null,
      },
    },
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Idempotency-Key',
    });
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  try {
    // Health check
    if (pathname === '/api/lynk/health' && req.method === 'GET') {
      const { statusCode, json } = await callLynk('/health', { skipAuth: true });
      return sendJson(res, statusCode, json);
    }

    // Webhook receiver (payment.received & payment.expired)
    if (pathname === '/api/lynk/webhook' && req.method === 'POST') {
      const rawBody = await readBody(req);
      let payload = {};
      try {
        payload = JSON.parse(rawBody || '{}');
      } catch {
        return sendJson(res, 400, { status: 'error', message: 'Invalid JSON' });
      }

      // Test event from Lynk.id dashboard
      if (payload.event === 'test_event') {
        return sendJson(res, 200, { status: 'success', message: 'Test event received' });
      }

      if (MERCHANT_KEY) {
        const sig = req.headers['x-lynk-signature'] || '';
        const md = payload.data?.message_data || {};
        const grandTotal = md.totals?.grandTotal ?? '';
        const refId = md.refId ?? '';
        const messageId = payload.data?.message_id ?? '';
        const expected = crypto
          .createHash('sha256')
          .update(`${grandTotal}${refId}${messageId}${MERCHANT_KEY}`)
          .digest('hex');

        const sigBuf = Buffer.from(String(sig), 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          return sendJson(res, 401, { status: 'error', message: 'Invalid signature' });
        }
      }

      recentWebhooks.unshift({
        receivedAt: new Date().toISOString(),
        event: payload.event,
        refId: payload.data?.message_data?.refId,
        customerPay: payload.data?.message_data?.totals?.customerPay,
      });
      if (recentWebhooks.length > 20) recentWebhooks.pop();

      return sendJson(res, 200, { status: 'success' });
    }

    if (pathname === '/api/lynk/webhooks/recent' && req.method === 'GET') {
      return sendJson(res, 200, { status: 'success', data: recentWebhooks });
    }

    // Full paginated blocks list
    if (pathname === '/api/lynk/blocks' && req.method === 'GET') {
      const all = url.searchParams.get('all') !== 'false';
      const q = (url.searchParams.get('q') || '').trim();
      if (all && !url.searchParams.get('cursor')) {
        const { statusCode, json } = await fetchAllBlocks(q);
        return sendJson(res, statusCode, json);
      }
      const { statusCode, json } = await callLynk(`/v1/blocks${url.search}`);
      return sendJson(res, statusCode, json);
    }

    // All other /api/lynk/* -> /v1/*
    if (pathname.startsWith('/api/lynk/')) {
      const targetPath = `/v1/${pathname.slice('/api/lynk/'.length)}${url.search}`;
      const body = req.method === 'POST' || req.method === 'PUT' ? await readBody(req) : null;
      const forwardHeaders = {};
      if (req.headers['idempotency-key']) {
        forwardHeaders['Idempotency-Key'] = req.headers['idempotency-key'];
      }

      const { statusCode, json, retryAfter } = await callLynk(targetPath, {
        method: req.method,
        body: body && body.length > 0 ? body : null,
        headers: forwardHeaders,
      });

      const extraHeaders = retryAfter ? { 'Retry-After': retryAfter } : {};
      return sendJson(res, statusCode, json, extraHeaders);
    }

    sendJson(res, 404, { status: 'error', code: 'NOT_FOUND', message: 'Route not found', data: null });
  } catch (err) {
    console.error('[Proxy Error]', err);
    sendJson(res, 500, {
      status: 'error',
      code: 'PROXY_ERROR',
      message: err.message || 'Internal proxy error',
      data: null,
    });
  }
});

server.listen(PORT, () => {
  console.log(`[Trunch Store API] Proxy server listening on http://localhost:${PORT}`);
});
