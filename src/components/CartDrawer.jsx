import React, { useEffect, useState } from 'react';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Sparkles,
  Truck,
  Ticket,
  Loader2,
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import { formatIDR, lynkApi } from '../services/lynkApi';
import { saveOrderRecord, updateOrderRecord } from '../services/orderStorage';

export default function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onStartDirectCheckout,
  onNotify,
}) {
  const [voucherCode, setVoucherCode] = useState('');
  const [creatingCart, setCreatingCart] = useState(false);
  const [cartError, setCartError] = useState('');
  const [activeCartPopup, setActiveCartPopup] = useState(null);

  useEffect(() => {
    if (!activeCartPopup?.cart_id || activeCartPopup.status === 'PAID') return;
    const timer = setInterval(async () => {
      try {
        const res = await lynkApi.getCart(activeCartPopup.cart_id);
        setActiveCartPopup(res.data);
        if (res.data.status === 'PAID') {
          updateOrderRecord(activeCartPopup.cart_id, {
            status: 'PAID',
            order_id: res.data.order_id || null,
          });
          onClearCart();
          onNotify('Pembayaran berhasil diterima!');
        } else if (res.data.status !== activeCartPopup.status) {
          updateOrderRecord(activeCartPopup.cart_id, { status: res.data.status });
        }
      } catch {
        // ignore transient polling error
      }
    }, 4500);
    return () => clearInterval(timer);
  }, [activeCartPopup?.cart_id, activeCartPopup?.status]);

  if (!isOpen && !activeCartPopup) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const uniqueBlockIds = [...new Set(cart.map((c) => c.block.block_id))];
  const isMultiProduct = uniqueBlockIds.length > 1;

  const buildCartPayload = () => {
    const grouped = new Map();
    for (const item of cart) {
      const bid = item.block.block_id;
      if (!grouped.has(bid)) {
        grouped.set(bid, {
          block_id: bid,
          has_variants: item.block.has_variants,
          variants: [],
          quantity: 0,
          addons: new Set(),
        });
      }
      const entry = grouped.get(bid);
      if (item.block.has_variants && item.combination) {
        const existingVar = entry.variants.find((v) => v.combination === item.combination);
        if (existingVar) {
          existingVar.quantity += item.quantity;
        } else {
          entry.variants.push({ combination: item.combination, quantity: item.quantity });
        }
      } else {
        entry.quantity += item.quantity;
      }
      (item.addons || []).forEach((a) => entry.addons.add(a));
    }

    const items = Array.from(grouped.values()).map((g) => {
      const line = { block_id: g.block_id };
      if (g.has_variants && g.variants.length > 0) {
        line.variants = g.variants;
      } else {
        line.quantity = g.quantity;
      }
      if (g.addons.size > 0) {
        line.addons = Array.from(g.addons);
      }
      return line;
    });

    const payload = { items };
    if (voucherCode.trim()) payload.voucher_code = voucherCode.trim();
    return payload;
  };

  const openCenteredPopup = (url) => {
    const w = 480;
    const h = 740;
    const left = Math.max(0, Math.round((window.screen.width - w) / 2));
    const top = Math.max(0, Math.round((window.screen.height - h) / 2));
    window.open(
      url,
      'TrunchStoreCheckoutPopup',
      `width=${w},height=${h},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes`
    );
  };

  const handleMultiProductPopupCheckout = async () => {
    setCreatingCart(true);
    setCartError('');
    try {
      const res = await lynkApi.createCart(buildCartPayload());
      setActiveCartPopup(res.data);
      if (res.data?.cart_id) {
        saveOrderRecord({
          id: res.data.cart_id,
          type: 'cart',
          order_id: res.data.order_id || null,
          cart_id: res.data.cart_id,
          cart_url: res.data.cart_url || null,
          title: `Pesanan Gabungan (${cart.length} Item)`,
          items: cart.map((it) => ({
            name: it.block.name,
            combination: it.combination,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
          })),
          total: res.data.total,
          status: res.data.status || 'OPEN',
          created_at: new Date().toISOString(),
        });
      }
      if (res.data?.cart_url) {
        openCenteredPopup(res.data.cart_url);
      }
    } catch (err) {
      setCartError(err.message);
    } finally {
      setCreatingCart(false);
    }
  };

  const handleManualCheckStatus = async () => {
    if (!activeCartPopup?.cart_id) return;
    try {
      const res = await lynkApi.getCart(activeCartPopup.cart_id);
      setActiveCartPopup(res.data);
      if (res.data.status === 'PAID') {
        onClearCart();
        onNotify('Pembayaran berhasil diterima!');
      }
    } catch (err) {
      setCartError(err.message);
    }
  };

  // Overlay modal while multi-product popup is active or completed
  if (activeCartPopup) {
    const isPaid = activeCartPopup.status === 'PAID';
    return (
      <div className="backdrop" onClick={() => setActiveCartPopup(null)}>
        <div
          className="modal-card"
          style={{ maxWidth: 540, padding: '34px 30px', textAlign: 'center' }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            className="modal-close"
            onClick={() => setActiveCartPopup(null)}
            aria-label="Tutup"
          >
            <X size={18} />
          </button>

          {isPaid ? (
            <>
              <CheckCircle2 size={50} color="#2E6F40" style={{ marginBottom: 12 }} />
              <div className="eyebrow">Pembayaran Berhasil</div>
              <h2 className="font-serif" style={{ fontSize: '2rem', marginTop: 4, marginBottom: 10 }}>
                Terima Kasih Telah Berbelanja di Trunch Store
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginBottom: 18 }}>
                Silakan cek <strong>email Anda</strong> untuk detail dan bukti pesanan.
                {activeCartPopup.order_id && (
                  <>
                    <br />
                    Nomor Pesanan: <strong>{activeCartPopup.order_id}</strong>
                  </>
                )}
              </p>
            </>
          ) : (
            <>
              <Loader2
                size={38}
                color="#9D7A3B"
                style={{ animation: 'spin 1.2s linear infinite', marginBottom: 12 }}
              />
              <div className="eyebrow">Checkout Gabungan ({activeCartPopup.items?.length || 0} Produk)</div>
              <h2 className="font-serif" style={{ fontSize: '1.85rem', marginTop: 4, marginBottom: 8 }}>
                Selesaikan Pembayaran di Jendela Popup
              </h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
                Total Belanja: <strong>{formatIDR(activeCartPopup.total)}</strong>. Setelah Anda menyelesaikan pembayaran di popup, halaman ini akan otomatis memperbarui status pesanan Anda.
              </p>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginBottom: 18, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={() => openCenteredPopup(activeCartPopup.cart_url)}
                  style={{ padding: '10px 18px', fontSize: '0.74rem' }}
                >
                  <ExternalLink size={14} /> Buka Ulang Popup Pembayaran
                </button>
                <button
                  type="button"
                  className="btn-outline-luxury"
                  onClick={handleManualCheckStatus}
                  style={{ padding: '10px 18px', fontSize: '0.74rem' }}
                >
                  <RefreshCw size={14} /> Cek Status
                </button>
              </div>
            </>
          )}

          <div
            style={{
              background: 'var(--bg-cream)',
              border: '1px solid var(--border-gold)',
              padding: '12px 16px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              fontSize: '0.82rem',
            }}
          >
            <span>Jika ada kendala, hubungi WhatsApp kami:</span>
            <a
              href="https://wa.me/6285179944243"
              target="_blank"
              rel="noreferrer"
              className="btn-luxury"
              style={{ padding: '8px 16px', fontSize: '0.72rem' }}
            >
              <MessageCircle size={14} /> 6285179944243
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-header">
          <div>
            <div className="eyebrow" style={{ fontSize: '0.64rem' }}>
              Trunch Store
            </div>
            <h3 className="font-serif" style={{ fontSize: '1.6rem', fontWeight: 600 }}>
              Tas Belanja ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h3>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Tutup tas">
            <X size={19} />
          </button>
        </div>

        <div className="drawer-body">
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '68px 16px', color: 'var(--text-muted)' }}>
              <ShoppingBag size={36} strokeWidth={1.2} style={{ marginBottom: 14, opacity: 0.6 }} />
              <p className="font-serif" style={{ fontSize: '1.4rem', color: 'var(--text-primary)', marginBottom: 6 }}>
                Tas belanja Anda masih kosong
              </p>
              <p style={{ fontSize: '0.84rem' }}>
                Pilih gaun dan ukuran favorit Anda, lalu tambahkan ke tas belanja.
              </p>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 18 }}>
              {cart.map((item) => (
                <div
                  key={item.key}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '80px 1fr',
                    gap: 14,
                    paddingBottom: 16,
                    borderBottom: '1px solid var(--border-light)',
                  }}
                >
                  <img
                    src={item.block.image_url || '/images/hero-princess.jpg'}
                    alt={item.block.name}
                    style={{
                      width: 80,
                      height: 106,
                      objectFit: 'cover',
                      objectPosition: 'center top',
                      background: 'var(--bg-cream)',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <h4 className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600, lineHeight: 1.2 }}>
                        {item.block.name}
                      </h4>
                      <button
                        onClick={() => onRemoveItem(item.key)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-muted)',
                        }}
                        aria-label="Hapus item"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    {item.combination && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 3 }}>
                        Ukuran: <strong>{item.combination}</strong>
                      </div>
                    )}

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: 10,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          border: '1px solid var(--border-light)',
                          background: '#fff',
                        }}
                      >
                        <button
                          onClick={() => onUpdateQty(item.key, -1)}
                          style={{ padding: '4px 9px', border: 'none', background: 'none', cursor: 'pointer' }}
                          aria-label="Kurangi"
                        >
                          <Minus size={12} />
                        </button>
                        <span style={{ padding: '0 8px', fontSize: '0.8rem' }}>{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQty(item.key, 1)}
                          style={{ padding: '4px 9px', border: 'none', background: 'none', cursor: 'pointer' }}
                          aria-label="Tambah"
                        >
                          <Plus size={12} />
                        </button>
                      </div>

                      <span className="font-serif" style={{ fontSize: '1.08rem', fontWeight: 600 }}>
                        {formatIDR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {isMultiProduct && (
                <div style={{ background: '#fff', padding: 12, border: '1px solid var(--border-light)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    <Ticket size={14} color="#9D7A3B" /> Kode Voucher (Opsional)
                  </div>
                  <input
                    type="text"
                    placeholder="Masukkan kode voucher"
                    value={voucherCode}
                    onChange={(e) => setVoucherCode(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      border: '1px solid var(--border-light)',
                      fontSize: '0.84rem',
                      outline: 'none',
                    }}
                  />
                </div>
              )}

              {cartError && (
                <div style={{ padding: 10, background: '#FFF5F5', border: '1px solid #FEB2B2', color: '#9B2C2C', fontSize: '0.8rem' }}>
                  {cartError}
                </div>
              )}
            </div>
          )}
        </div>

        {cart.length > 0 && (
          <div className="drawer-footer">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: '0.76rem',
                color: 'var(--gold-dark)',
                marginBottom: 12,
              }}
            >
              <Truck size={15} />
              <span>Gratis Ongkir ke Seluruh Indonesia</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                Subtotal
              </span>
              <span className="font-serif" style={{ fontSize: '1.45rem', fontWeight: 600 }}>
                {formatIDR(subtotal)}
              </span>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {isMultiProduct ? (
                <button
                  className="btn-luxury"
                  style={{ width: '100%' }}
                  disabled={creatingCart}
                  onClick={handleMultiProductPopupCheckout}
                >
                  {creatingCart ? (
                    <>
                      <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Membuka Pembayaran...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} /> Lanjutkan ke Pembayaran
                    </>
                  )}
                </button>
              ) : (
                <button
                  className="btn-luxury"
                  style={{ width: '100%' }}
                  onClick={() => onStartDirectCheckout(cart)}
                >
                  <Sparkles size={14} /> Lanjutkan ke Pembayaran
                </button>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
