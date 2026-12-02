const API_BASE = '/api/lynk';

export function formatIDR(amount) {
  if (amount === null || amount === undefined) return 'Sesuai Pilihan';
  const num = Number(amount);
  if (Number.isNaN(num)) return 'Rp 0';
  return `Rp ${new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num)}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  const json = await res.json();
  if (!res.ok || json.status === 'error') {
    const err = new Error(json.message || 'Terjadi kesalahan pada server Lynk.id');
    err.code = json.code;
    err.data = json.data;
    err.httpStatus = res.status;
    err.requestId = json.request_id;
    throw err;
  }
  return json;
}

export const lynkApi = {
  getHealth: () => request('/health'),

  listBlocks: (q = '') => {
    const params = new URLSearchParams({ all: 'true' });
    if (q.trim()) params.set('q', q.trim());
    return request(`/blocks?${params.toString()}`);
  },

  getBlock: (blockId) => request(`/blocks/${encodeURIComponent(blockId)}`),

  getAppointmentSlots: (blockId, date, timezone = 'Asia/Jakarta') => {
    const params = new URLSearchParams({ date, timezone });
    return request(`/blocks/${encodeURIComponent(blockId)}/slots?${params.toString()}`);
  },

  listPaymentMethods: (amount) => {
    const qs = amount && amount > 0 ? `?amount=${Math.round(amount)}` : '';
    return request(`/payment-methods${qs}`);
  },

  listProvinces: (blockId) =>
    request(`/shipping/provinces?block_id=${encodeURIComponent(blockId)}`),

  listCities: (provinceId) =>
    request(`/shipping/cities?province_id=${encodeURIComponent(provinceId)}`),

  listDistricts: (cityId) =>
    request(`/shipping/districts?city_id=${encodeURIComponent(cityId)}`),

  listAreas: (districtId) =>
    request(`/shipping/areas?district_id=${encodeURIComponent(districtId)}`),

  getShippingRates: (payload) =>
    request('/shipping/rates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createCart: (payload) =>
    request('/carts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCart: (cartId) => request(`/carts/${encodeURIComponent(cartId)}`),

  updateCart: (cartId, payload) =>
    request(`/carts/${encodeURIComponent(cartId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelCart: (cartId) =>
    request(`/carts/${encodeURIComponent(cartId)}`, {
      method: 'DELETE',
    }),

  previewCheckout: (payload) =>
    request('/checkouts/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createCheckout: (payload, idempotencyKey) =>
    request('/checkouts', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    }),

  getCheckout: (checkoutId) => request(`/checkouts/${encodeURIComponent(checkoutId)}`),

  getOrder: (orderId) => request(`/orders/${encodeURIComponent(orderId)}`),
};
