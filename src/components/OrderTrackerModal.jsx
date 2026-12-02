import React, { useEffect, useState } from 'react';
import {
  X,
  Search,
  Loader2,
  CheckCircle2,
  Clock,
  XCircle,
  ExternalLink,
  RefreshCw,
  Trash2,
  MessageCircle,
  Package,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatIDR, lynkApi } from '../services/lynkApi';
import {
  getSavedOrders,
  saveOrderRecord,
  updateOrderRecord,
  removeOrderRecord,
} from '../services/orderStorage';

export default function OrderTrackerModal({ isOpen, onClose }) {
  const [orders, setOrders] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [orderIdInput, setOrderIdInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [error, setError] = useState('');

  const refreshPendingOrders = async (list) => {
    const pending = list.filter((o) => o.status === 'PENDING' || o.status === 'OPEN');
    if (pending.length === 0) return;
    setRefreshingAll(true);
    try {
      await Promise.all(
        pending.map(async (item) => {
          try {
            if (item.type === 'cart' && item.cart_id) {
              const res = await lynkApi.getCart(item.cart_id);
              const d = res.data;
              updateOrderRecord(item.id, {
                status: d.status,
                order_id: d.order_id || item.order_id,
              });
            } else if (item.order_id) {
              const res = await lynkApi.getOrder(item.order_id);
              const d = res.data;
              updateOrderRecord(item.id, { status: d.status });
            }
          } catch {
            // ignore individual lookup errors
          }
        })
      );
      setOrders(getSavedOrders());
    } finally {
      setRefreshingAll(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSelectedDetail(null);
    const saved = getSavedOrders();
    setOrders(saved);
    refreshPendingOrders(saved);
  }, [isOpen]);

  if (!isOpen) return null;

  const openOrderDetail = async (record) => {
    setLoading(true);
    setError('');
    setSelectedDetail(null);
    try {
      if (record.type === 'cart' && record.cart_id && !record.order_id) {
        const res = await lynkApi.getCart(record.cart_id);
        const d = res.data;
        updateOrderRecord(record.id, {
          status: d.status,
          order_id: d.order_id || null,
        });
        setOrders(getSavedOrders());
        if (d.order_id) {
          const oRes = await lynkApi.getOrder(d.order_id);
          setSelectedDetail({ kind: 'order', data: oRes.data, record });
        } else {
          setSelectedDetail({ kind: 'cart', data: d, record });
        }
      } else if (record.order_id) {
        const res = await lynkApi.getOrder(record.order_id);
        updateOrderRecord(record.id, { status: res.data.status });
        setOrders(getSavedOrders());
        setSelectedDetail({ kind: 'order', data: res.data, record });
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat detail pesanan.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualLookup = async (e) => {
    e.preventDefault();
    const id = orderIdInput.trim();
    if (!id) return;
    setLoading(true);
    setError('');
    setSelectedDetail(null);
    try {
      const res = await lynkApi.getOrder(id);
      const d = res.data;
      const saved = saveOrderRecord({
        id: d.order_id,
        type: 'order',
        order_id: d.order_id,
        cart_id: null,
        cart_url: null,
        title: d.items?.[0]?.name || 'Pesanan Trunch Store',
        items: (d.items || []).map((it) => ({
          name: it.name,
          combination: it.variant,
          quantity: it.quantity,
          unitPrice: it.price,
        })),
        total: d.grand_total,
        status: d.status,
        created_at: d.created_at || new Date().toISOString(),
      });
      setOrders(saved);
      setSelectedDetail({ kind: 'order', data: d });
      setOrderIdInput('');
    } catch (err) {
      setError(err.message || 'Order ID tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRecord = (e, id) => {
    e.stopPropagation();
    const next = removeOrderRecord(id);
    setOrders(next);
    if (selectedDetail?.record?.id === id) setSelectedDetail(null);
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

  const renderStatusBadge = (status) => {
    const isPaid = status === 'PAID';
    const isPending = status === 'PENDING' || status === 'OPEN';
    const label =
      status === 'PAID'
        ? 'Lunas • Diproses Penjual'
        : status === 'PENDING' || status === 'OPEN'
        ? 'Menunggu Pembayaran'
        : status === 'EXPIRED'
        ? 'Kedaluwarsa'
        : status === 'CANCELLED'
        ? 'Dibatalkan'
        : status;
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '3px 10px',
          fontSize: '0.72rem',
          fontWeight: 600,
          background: isPaid ? '#EDF7F0' : isPending ? '#FDF8EC' : '#FFF5F5',
          color: isPaid ? '#2E6F40' : isPending ? '#9D7A3B' : '#9B2C2C',
          border: `1px solid ${isPaid ? '#B7DFC2' : isPending ? '#E6CF9E' : '#FEB2B2'}`,
        }}
      >
        {isPaid && <CheckCircle2 size={13} />}
        {isPending && <Clock size={13} />}
        {!isPaid && !isPending && <XCircle size={13} />}
        {label}
      </span>
    );
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 680, padding: '34px 30px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Tutup">
          <X size={18} />
        </button>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, marginBottom: 18, paddingRight: 36 }}>
          <div>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Trunch Store
            </div>
            <h2 className="font-serif" style={{ fontSize: '2rem', lineHeight: 1.1 }}>
              Pesanan Saya
            </h2>
          </div>

          {orders.length > 0 && (
            <button
              type="button"
              onClick={() => refreshPendingOrders(orders)}
              disabled={refreshingAll}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 12px',
                border: '1px solid var(--border-light)',
                background: '#fff',
                fontSize: '0.74rem',
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={13} style={refreshingAll ? { animation: 'spin 1s linear infinite' } : undefined} />
              {refreshingAll ? 'Memeriksa...' : 'Perbarui Status'}
            </button>
          )}
        </div>

        {/* Manual lookup */}
        <form onSubmit={handleManualLookup} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
          <input
            type="text"
            placeholder="Cari atau tambahkan Order ID lain..."
            value={orderIdInput}
            onChange={(e) => setOrderIdInput(e.target.value)}
            style={{
              flex: 1,
              padding: '10px 14px',
              border: '1px solid var(--border-light)',
              background: '#fff',
              fontSize: '0.86rem',
              outline: 'none',
            }}
          />
          <button type="submit" className="btn-outline-luxury" style={{ padding: '10px 18px' }} disabled={loading}>
            <Search size={14} /> Cek
          </button>
        </form>

        {error && (
          <div style={{ padding: 12, background: '#FFF5F5', border: '1px solid #FEB2B2', color: '#9B2C2C', fontSize: '0.84rem', marginBottom: 16 }}>
            {error}
          </div>
        )}

        {/* Selected Order Detail View */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '32px 10px', color: 'var(--text-secondary)' }}>
            <Loader2 size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }} />
            <div style={{ fontSize: '0.86rem' }}>Mengambil status terbaru pesanan...</div>
          </div>
        ) : selectedDetail ? (
          <div style={{ background: '#fff', border: '1px solid var(--border-gold)', padding: 22, marginBottom: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                style={{ background: 'none', border: 'none', color: 'var(--gold-dark)', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
              >
                &larr; Kembali ke Daftar Pesanan
              </button>
              {renderStatusBadge(selectedDetail.data.status)}
            </div>

            {selectedDetail.kind === 'order' ? (
              <>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                  Order ID: <strong>{selectedDetail.data.order_id}</strong>
                </div>

                {selectedDetail.data.items?.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 10, marginBottom: 10, display: 'grid', gap: 6 }}>
                    {selectedDetail.data.items.map((it, idx) => (
                      <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                        <span>
                          {it.name} {it.variant ? `(${it.variant})` : ''} &times; {it.quantity}
                        </span>
                        <strong>{formatIDR(it.price * it.quantity)}</strong>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-light)', paddingTop: 10, marginBottom: 14 }}>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>Total Pembayaran</span>
                  <span className="font-serif" style={{ fontSize: '1.35rem', fontWeight: 600 }}>
                    {formatIDR(selectedDetail.data.grand_total)}
                  </span>
                </div>

                {selectedDetail.data.status === 'PENDING' && selectedDetail.data.payment && (
                  <div style={{ background: 'var(--bg-ivory)', padding: 16, border: '1px solid var(--border-light)', textAlign: 'center', marginBottom: 14 }}>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
                      Instruksi Pembayaran ({selectedDetail.data.payment.method})
                    </div>
                    {selectedDetail.data.payment.qr_string && (
                      <div style={{ display: 'inline-block', padding: 12, background: '#fff', marginBottom: 10 }}>
                        <QRCodeSVG value={selectedDetail.data.payment.qr_string} size={160} />
                      </div>
                    )}
                    {selectedDetail.data.payment.va_number && (
                      <div style={{ fontSize: '1.2rem', fontWeight: 700, letterSpacing: '0.08em', marginBottom: 8 }}>
                        {selectedDetail.data.payment.va_number}
                      </div>
                    )}
                    {selectedDetail.data.payment.payment_url && !selectedDetail.data.payment.qr_string && !selectedDetail.data.payment.va_number && (
                      <a
                        href={selectedDetail.data.payment.payment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-gold"
                        style={{ padding: '10px 20px', fontSize: '0.74rem' }}
                      >
                        Lanjutkan Pembayaran <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                )}

                {selectedDetail.data.status === 'PAID' && (
                  <div
                    style={{
                      background: '#EDF7F0',
                      border: '1px solid #B7DFC2',
                      padding: '12px 14px',
                      fontSize: '0.8rem',
                      color: '#234E30',
                      marginBottom: 12,
                      lineHeight: 1.55,
                    }}
                  >
                    <strong>Status Pengiriman:</strong> Pembayaran telah diterima dan pesanan sedang diproses oleh penjual. Informasi resi pengiriman akan dikirimkan ke email Anda setelah diinput admin, atau tanyakan langsung via WhatsApp di bawah.
                  </div>
                )}

                {selectedDetail.data.status === 'PAID' && selectedDetail.data.purchase_url && (
                  <a
                    href={selectedDetail.data.purchase_url}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-luxury"
                    style={{ width: '100%', marginBottom: 12 }}
                  >
                    Buka Bukti &amp; Detail Pembelian <ExternalLink size={14} />
                  </a>
                )}
              </>
            ) : (
              <>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 10 }}>
                  ID Keranjang: <strong>{selectedDetail.data.cart_id}</strong>
                </div>
                <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
                  {(selectedDetail.data.items || []).map((it, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem' }}>
                      <span>
                        {it.name} {it.variant ? `(${it.variant})` : ''} &times; {it.quantity}
                      </span>
                      <strong>{formatIDR(it.subtotal)}</strong>
                    </div>
                  ))}
                </div>
                {selectedDetail.data.status === 'OPEN' && selectedDetail.data.cart_url && (
                  <button
                    type="button"
                    className="btn-gold"
                    style={{ width: '100%', marginBottom: 12 }}
                    onClick={() => openCenteredPopup(selectedDetail.data.cart_url)}
                  >
                    <ExternalLink size={14} /> Lanjutkan Pembayaran di Popup
                  </button>
                )}
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 6 }}>
              <a
                href={`https://wa.me/6285179944243?text=${encodeURIComponent(
                  `Halo Trunch Store, saya ingin menanyakan status/resi pesanan dengan Order ID: ${
                    selectedDetail.data.order_id || selectedDetail.data.cart_id || ''
                  }`
                )}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.78rem', color: 'var(--gold-dark)', fontWeight: 600 }}
              >
                <MessageCircle size={14} /> Cek Resi / Kendala? Hubungi WhatsApp 6285179944243
              </a>
            </div>
          </div>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '44px 16px', color: 'var(--text-muted)', background: '#fff', border: '1px solid var(--border-light)' }}>
            <Package size={34} strokeWidth={1.2} style={{ marginBottom: 10, opacity: 0.6 }} />
            <p className="font-serif" style={{ fontSize: '1.35rem', color: 'var(--text-primary)', marginBottom: 4 }}>
              Belum ada riwayat pesanan
            </p>
            <p style={{ fontSize: '0.84rem' }}>
              Pesanan yang Anda buat akan otomatis tersimpan di sini agar mudah dipantau kapan saja.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 10, maxHeight: 380, overflowY: 'auto' }}>
            {orders.map((ord) => (
              <div
                key={ord.id}
                onClick={() => openOrderDetail(ord)}
                style={{
                  background: '#fff',
                  border: '1px solid var(--border-light)',
                  padding: '14px 16px',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong className="font-serif" style={{ fontSize: '1.12rem' }}>
                      {ord.title}
                    </strong>
                    {renderStatusBadge(ord.status)}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    ID: {ord.order_id || ord.cart_id} &bull;{' '}
                    {new Date(ord.created_at).toLocaleString('id-ID')}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {ord.total !== null && (
                    <span className="font-serif" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                      {formatIDR(ord.total)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleDeleteRecord(e, ord.id)}
                    title="Hapus dari daftar"
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
