const STORAGE_KEY = 'trunch_my_orders';

export function getSavedOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
    // Migrate legacy trunch_recent_orders if present
    const legacyRaw = localStorage.getItem('trunch_recent_orders');
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (Array.isArray(legacy)) {
        const migrated = legacy.map((o) => ({
          id: o.order_id,
          type: 'order',
          order_id: o.order_id,
          cart_id: null,
          cart_url: null,
          title: o.name || 'Pesanan Trunch Store',
          items: [],
          total: null,
          status: 'PENDING',
          created_at: o.created_at || new Date().toISOString(),
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
    return [];
  } catch {
    return [];
  }
}

export function saveOrderRecord(record) {
  try {
    const current = getSavedOrders();
    const filtered = current.filter((item) => item.id !== record.id);
    const next = [record, ...filtered].slice(0, 30);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function updateOrderRecord(id, patch) {
  try {
    const current = getSavedOrders();
    const next = current.map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function removeOrderRecord(id) {
  try {
    const current = getSavedOrders();
    const next = current.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}
