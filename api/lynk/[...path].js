import crypto from 'node:crypto';

const LYNK_BASE = 'https://api.lynk.id';

async function callLynk(apiKey, path, { method = 'GET', body = null, headers = {}, skipAuth = false } = {}) {
  const reqHeaders = {
    Accept: 'application/json',
    ...headers,
  };
  if (!skipAuth) {
    reqHeaders.Authorization = `Bearer ${apiKey}`;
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

  return {
    statusCode: response.status,
    json,
    retryAfter: response.headers.get('retry-after'),
  };
}

async function fetchAllBlocks(apiKey, q = '') {
  const items = [];
  let cursor = null;
  let lastMeta = null;

  do {
    const params = new URLSearchParams({ limit: '100' });
    if (q) params.set('q', q);
    if (cursor) params.set('cursor', cursor);

    const { statusCode, json } = await callLynk(apiKey, `/v1/blocks?${params.toString()}`);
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const apiKey = process.env.LYNK_API_KEY;
  const merchantKey = process.env.LYNK_MERCHANT_KEY || '';

  const url = new URL(req.url, 'https://localhost');
  const pathname = url.pathname;

  // Health check does not require API key
  if (pathname === '/api/lynk/health' && req.method === 'GET') {
    const { statusCode, json } = await callLynk(apiKey, '/health', { skipAuth: true });
    return res.status(statusCode).json(json);
  }

  if (!apiKey) {
    return res.status(500).json({
      status: 'error',
      code: 'MISSING_API_KEY',
      message: 'LYNK_API_KEY belum diatur di Environment Variables Vercel.',
      data: null,
    });
  }

  try {
    // Webhook receiver
    if (pathname === '/api/lynk/webhook' && req.method === 'POST') {
      const payload = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      if (payload.event === 'test_event') {
        return res.status(200).json({ status: 'success', message: 'Test event received' });
      }
      if (merchantKey) {
        const sig = req.headers['x-lynk-signature'] || '';
        const md = payload.data?.message_data || {};
        const grandTotal = md.totals?.grandTotal ?? '';
        const refId = md.refId ?? '';
        const messageId = payload.data?.message_id ?? '';
        const expected = crypto
          .createHash('sha256')
          .update(`${grandTotal}${refId}${messageId}${merchantKey}`)
          .digest('hex');

        const sigBuf = Buffer.from(String(sig), 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          return res.status(401).json({ status: 'error', message: 'Invalid signature' });
        }
      }
      return res.status(200).json({ status: 'success' });
    }

    // Full paginated blocks list
    if (pathname === '/api/lynk/blocks' && req.method === 'GET') {
      const all = url.searchParams.get('all') !== 'false';
      const q = (url.searchParams.get('q') || '').trim();
      if (all && !url.searchParams.get('cursor')) {
        const { statusCode, json } = await fetchAllBlocks(apiKey, q);
        return res.status(statusCode).json(json);
      }
      const { statusCode, json } = await callLynk(apiKey, `/v1/blocks${url.search}`);
      return res.status(statusCode).json(json);
    }

    // Forward all other /api/lynk/* -> /v1/*
    if (pathname.startsWith('/api/lynk/')) {
      const targetPath = `/v1/${pathname.slice('/api/lynk/'.length)}${url.search}`;
      const forwardHeaders = {};
      if (req.headers['idempotency-key']) {
        forwardHeaders['Idempotency-Key'] = req.headers['idempotency-key'];
      }
      const hasBody = req.method === 'POST' || req.method === 'PUT';
      const body = hasBody && req.body !== undefined ? req.body : null;

      const { statusCode, json, retryAfter } = await callLynk(apiKey, targetPath, {
        method: req.method,
        body,
        headers: forwardHeaders,
      });

      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }
      return res.status(statusCode).json(json);
    }

    return res.status(404).json({ status: 'error', code: 'NOT_FOUND', message: 'Route not found', data: null });
  } catch (err) {
    console.error('[Vercel Proxy Error]', err);
    return res.status(500).json({
      status: 'error',
      code: 'PROXY_ERROR',
      message: err.message || 'Internal proxy error',
      data: null,
    });
  }
}
