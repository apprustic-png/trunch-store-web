import React, { useEffect, useState } from 'react';
import {
  X,
  Lock,
  Loader2,
  CheckCircle2,
  Copy,
  RefreshCw,
  ExternalLink,
  Truck,
  CreditCard,
  Ticket,
  AlertCircle,
  MessageCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatIDR, lynkApi } from '../services/lynkApi';
import { saveOrderRecord, updateOrderRecord } from '../services/orderStorage';

function makeIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `trunch-${crypto.randomUUID()}`;
  }
  return `trunch-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CheckoutModal({
  isOpen,
  onClose,
  items,
  onOrderCreated,
  onNotify,
}) {
  const primaryItem = items?.[0];
  const block = primaryItem?.block;
  const requiresShipping = Boolean(items?.some((it) => it.block?.requires_shipping));

  const [buyer, setBuyer] = useState({ name: '', email: '', phone: '' });
  const [addressText, setAddressText] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherStatus, setVoucherStatus] = useState('');

  // Cascading shipping state
  const [provinces, setProvinces] = useState([]);
  const [cities, setCities] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [areas, setAreas] = useState([]);
  const [provinceId, setProvinceId] = useState('');
  const [cityId, setCityId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [rates, setRates] = useState([]);
  const [selectedRateId, setSelectedRateId] = useState('');
  const [loadingRates, setLoadingRates] = useState(false);

  // Payment methods & preview
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState('');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Checkout result & live status
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [checkoutResults, setCheckoutResults] = useState([]);
  const [liveOrders, setLiveOrders] = useState({});

  const estimatedTotal = (items || []).reduce(
    (sum, it) => sum + (it.unitPrice || 0) * (it.quantity || 1),
    0
  );

  // Group items by block_id so each unique product block maps cleanly to API calls
  const groupedBlocks = React.useMemo(() => {
    if (!items?.length) return [];
    const map = new Map();
    for (const it of items) {
      const bid = it.block.block_id;
      if (!map.has(bid)) {
        map.set(bid, { block: it.block, entries: [] });
      }
      map.get(bid).entries.push(it);
    }
    return Array.from(map.values());
  }, [items]);

  useEffect(() => {
    if (!isOpen || !block) return;
    setError('');
    setVoucherStatus('');
    setCheckoutResults([]);
    setLiveOrders({});
    setPreview(null);
    setRates([]);
    setSelectedRateId('');
    setProvinceId('');
    setCityId('');
    setDistrictId('');
    setAreaId('');
    setPostalCode('');

    lynkApi
      .listPaymentMethods(Math.max(1000, estimatedTotal))
      .then((res) => {
        const list = res.data?.items || [];
        setPaymentMethods(list);
        if (list.length > 0) setSelectedMethod(list[0].code);
      })
      .catch((err) => setError(err.message));

    if (requiresShipping) {
      lynkApi
        .listProvinces(block.block_id)
        .then((res) => setProvinces(res.data?.items || []))
        .catch((err) => setError(err.message));
    }
  }, [isOpen, block?.block_id]);

  useEffect(() => {
    if (!provinceId) {
      setCities([]);
      return;
    }
    setCityId('');
    setDistrictId('');
    setAreaId('');
    setRates([]);
    lynkApi
      .listCities(provinceId)
      .then((res) => setCities(res.data?.items || []))
      .catch((err) => setError(err.message));
  }, [provinceId]);

  useEffect(() => {
    if (!cityId) {
      setDistricts([]);
      return;
    }
    setDistrictId('');
    setAreaId('');
    setRates([]);
    lynkApi
      .listDistricts(cityId)
      .then((res) => setDistricts(res.data?.items || []))
      .catch((err) => setError(err.message));
  }, [cityId]);

  useEffect(() => {
    if (!districtId) {
      setAreas([]);
      return;
    }
    setAreaId('');
    setRates([]);
    lynkApi
      .listAreas(districtId)
      .then((res) => setAreas(res.data?.items || []))
      .catch((err) => setError(err.message));
  }, [districtId]);

  const buildBasketFieldsForGroup = (group) => {
    if (group.block.has_variants) {
      return {
        variants: group.entries.map((it) => ({
          combination: it.combination,
          quantity: it.quantity,
        })),
      };
    }
    const totalQty = group.entries.reduce((s, it) => s + it.quantity, 0);
    return { quantity: totalQty };
  };

  useEffect(() => {
    if (!requiresShipping || !areaId || !groupedBlocks[0]) return;
    const areaObj = areas.find((a) => a.id === areaId);
    if (areaObj?.postal_code) setPostalCode(areaObj.postal_code);

    setLoadingRates(true);
    setRates([]);
    setSelectedRateId('');
    const firstGroup = groupedBlocks[0];
    lynkApi
      .getShippingRates({
        block_id: firstGroup.block.block_id,
        ...buildBasketFieldsForGroup(firstGroup),
        province_id: provinceId,
        city_id: cityId,
        district_id: districtId,
        area_id: areaId,
      })
      .then((res) => {
        const list = res.data?.items || [];
        setRates(list);
        if (list.length > 0) setSelectedRateId(list[0].rate_id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingRates(false));
  }, [areaId]);

  const buildCheckoutBodyForGroup = (group, rateIdOverride = null) => {
    const body = {
      block_id: group.block.block_id,
      ...buildBasketFieldsForGroup(group),
      payment_method: selectedMethod,
      buyer: {
        name: buyer.name.trim(),
        email: buyer.email.trim(),
        phone: buyer.phone.trim(),
      },
    };

    const allAddons = [...new Set(group.entries.flatMap((i) => i.addons || []))];
    if (allAddons.length > 0) body.addons = allAddons;
    if (voucherCode.trim()) body.voucher_code = voucherCode.trim();

    if (group.block.requires_shipping) {
      body.shipping = {
        name: buyer.name.trim(),
        phone: buyer.phone.trim(),
        address: addressText.trim(),
        postal_code: postalCode,
        province_id: provinceId,
        city_id: cityId,
        district_id: districtId,
        area_id: areaId,
        rate_id: rateIdOverride || selectedRateId,
      };
    }
    return body;
  };

  const handlePreviewPrice = async (isVoucherApply = false) => {
    if (!selectedMethod) return;
    if (requiresShipping && (!selectedRateId || !addressText.trim())) {
      setError('Lengkapi alamat pengiriman dan pilih kurir terlebih dahulu.');
      return;
    }
    if (!buyer.name.trim() || !buyer.email.trim() || !buyer.phone.trim()) {
      setError('Lengkapi nama, email, dan nomor WhatsApp pembeli terlebih dahulu.');
      return;
    }
    setError('');
    setVoucherStatus('');
    setLoadingPreview(true);
    try {
      const previews = await Promise.all(
        groupedBlocks.map((g, idx) => {
          if (idx === 0 || !g.block.requires_shipping) {
            return lynkApi.previewCheckout(buildCheckoutBodyForGroup(g));
          }
          // Fetch matching rate for additional physical block
          return lynkApi
            .getShippingRates({
              block_id: g.block.block_id,
              ...buildBasketFieldsForGroup(g),
              province_id: provinceId,
              city_id: cityId,
              district_id: districtId,
              area_id: areaId,
            })
            .then((rRes) => {
              const rId = rRes.data?.items?.[0]?.rate_id || selectedRateId;
              return lynkApi.previewCheckout(buildCheckoutBodyForGroup(g, rId));
            });
        })
      );

      const combined = previews.reduce(
        (acc, res) => {
          const d = res.data;
          return {
            subtotal: acc.subtotal + (d.subtotal || 0),
            discount: acc.discount + (d.discount || 0),
            shipping_fee: acc.shipping_fee + (d.shipping_fee || 0),
            fee: acc.fee + (d.fee || 0),
            grand_total: acc.grand_total + (d.grand_total || 0),
          };
        },
        { subtotal: 0, discount: 0, shipping_fee: 0, fee: 0, grand_total: 0 }
      );
      setPreview(combined);
      if (isVoucherApply && voucherCode.trim()) {
        setVoucherStatus(
          combined.discount > 0
            ? `Voucher diterapkan! Hemat ${formatIDR(combined.discount)}`
            : 'Kode voucher valid, namun tidak ada potongan untuk produk ini.'
        );
      }
    } catch (err) {
      setError(err.message);
      if (isVoucherApply) setVoucherStatus('');
    } finally {
      setLoadingPreview(false);
    }
  };

  const saveRecentOrder = (orderData, group) => {
    saveOrderRecord({
      id: orderData.order_id,
      type: 'order',
      order_id: orderData.order_id,
      cart_id: null,
      cart_url: null,
      title: group.block.name,
      items: group.entries.map((it) => ({
        name: it.block.name,
        combination: it.combination,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
      })),
      total: orderData.grand_total,
      status: orderData.status || 'PENDING',
      created_at: new Date().toISOString(),
    });
  };

  const pollPendingCheckout = async (checkoutId) => {
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const res = await lynkApi.getCheckout(checkoutId);
      if (res.code === 'CHECKOUT_CREATED' && res.data?.order_id) {
        return res.data;
      }
    }
    throw new Error('Checkout masih diproses. Silakan cek di menu Lacak Pesanan.');
  };

  const handleCreateCheckout = async (e) => {
    e.preventDefault();
    if (requiresShipping && !selectedRateId) {
      setError('Pilih kurir pengiriman terlebih dahulu.');
      return;
    }
    setError('');
    setSubmitting(true);

    try {
      const results = [];
      for (let i = 0; i < groupedBlocks.length; i++) {
        const g = groupedBlocks[i];
        let rateIdOverride = null;
        if (i > 0 && g.block.requires_shipping) {
          const rRes = await lynkApi.getShippingRates({
            block_id: g.block.block_id,
            ...buildBasketFieldsForGroup(g),
            province_id: provinceId,
            city_id: cityId,
            district_id: districtId,
            area_id: areaId,
          });
          rateIdOverride = rRes.data?.items?.[0]?.rate_id || selectedRateId;
        }
        const res = await lynkApi.createCheckout(
          buildCheckoutBodyForGroup(g, rateIdOverride),
          makeIdempotencyKey()
        );
        let data = res.data;
        if (res.code === 'CHECKOUT_PENDING' && data?.checkout_id) {
          data = await pollPendingCheckout(data.checkout_id);
        }
        if (data?.order_id) {
          saveRecentOrder(data, g);
        }
        results.push({ ...data, productName: g.block.name });
      }
      setCheckoutResults(results);
      onOrderCreated(results);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const checkAllOrderStatuses = async () => {
    if (!checkoutResults.length) return;
    try {
      const entries = await Promise.all(
        checkoutResults.map((r) => lynkApi.getOrder(r.order_id))
      );
      const updated = {};
      let allPaid = true;
      entries.forEach((res) => {
        if (res.data?.order_id) {
          updated[res.data.order_id] = res.data;
          updateOrderRecord(res.data.order_id, { status: res.data.status });
          if (res.data.status !== 'PAID') allPaid = false;
        }
      });
      setLiveOrders(updated);
      if (allPaid) {
        onNotify('Pembayaran diterima! Silakan cek email Anda.');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    if (!checkoutResults.length) return;
    const anyPending = checkoutResults.some(
      (r) => (liveOrders[r.order_id]?.status || r.status) === 'PENDING'
    );
    if (!anyPending) return;
    const timer = setInterval(checkAllOrderStatuses, 6000);
    return () => clearInterval(timer);
  }, [checkoutResults, liveOrders]);

  if (!isOpen || !block) return null;

  const activeMethodObj = paymentMethods.find((m) => m.code === selectedMethod);
  const allPaid =
    checkoutResults.length > 0 &&
    checkoutResults.every(
      (r) => (liveOrders[r.order_id]?.status || r.status) === 'PAID'
    );

  return (
    <div className="backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 740, padding: '34px 32px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label="Tutup">
          <X size={18} />
        </button>

        {checkoutResults.length > 0 ? (
          <div>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              {allPaid ? (
                <CheckCircle2 size={48} color="#2E6F40" style={{ marginBottom: 10 }} />
              ) : (
                <CreditCard size={44} color="#9D7A3B" style={{ marginBottom: 10 }} />
              )}
              <div className="eyebrow">
                {allPaid ? 'Pembayaran Berhasil' : 'Pesanan Dibuat'}
              </div>
              <h2 className="font-serif" style={{ fontSize: '2rem', marginTop: 4 }}>
                Terima Kasih Telah Berbelanja di Trunch Store
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: 6, maxWidth: 520, marginInline: 'auto' }}>
                Silakan cek <strong>email Anda ({buyer.email})</strong> untuk bukti transaksi dan detail pesanan. Jika ada kendala, jangan ragu untuk menghubungi kami via WhatsApp.
              </p>
            </div>

            <div style={{ display: 'grid', gap: 16, marginBottom: 20 }}>
              {checkoutResults.map((res) => {
                const live = liveOrders[res.order_id];
                const status = live?.status || res.status;
                return (
                  <div
                    key={res.order_id}
                    style={{
                      background: '#fff',
                      border: '1px solid var(--border-gold)',
                      padding: 22,
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                      {res.productName} &bull; Order ID: <strong>{res.order_id}</strong> &bull; Status:{' '}
                      <strong style={{ color: status === 'PAID' ? '#2E6F40' : '#9D7A3B' }}>
                        {status}
                      </strong>
                    </div>

                    <div className="font-serif" style={{ fontSize: '1.85rem', fontWeight: 600, marginBottom: 12 }}>
                      {formatIDR(res.grand_total)}
                    </div>

                    {status === 'PENDING' && (
                      <>
                        {res.qr_string && (
                          <div style={{ display: 'inline-block', padding: 12, background: '#fff', border: '1px solid var(--border-light)', marginBottom: 12 }}>
                            <QRCodeSVG value={res.qr_string} size={180} />
                            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 6 }}>
                              Scan QRIS ({activeMethodObj?.name || res.payment_method})
                            </div>
                          </div>
                        )}

                        {res.va_number && (
                          <div style={{ marginBottom: 12 }}>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                              Nomor Virtual Account ({activeMethodObj?.name || res.payment_method})
                            </div>
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 10,
                                padding: '10px 18px',
                                background: 'var(--bg-ivory)',
                                border: '1px solid var(--border-gold)',
                                fontSize: '1.22rem',
                                fontWeight: 700,
                                letterSpacing: '0.08em',
                              }}
                            >
                              <span>{res.va_number}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(res.va_number);
                                  onNotify('Nomor Virtual Account disalin!');
                                }}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--gold-dark)' }}
                                title="Salin VA"
                              >
                                <Copy size={16} />
                              </button>
                            </div>
                          </div>
                        )}

                        {res.payment_url && !res.qr_string && !res.va_number && (
                          <div style={{ marginBottom: 12 }}>
                            <a
                              href={res.payment_url}
                              target="_blank"
                              rel="noreferrer"
                              className="btn-gold"
                            >
                              Lanjutkan Pembayaran <ExternalLink size={15} />
                            </a>
                          </div>
                        )}

                        {res.expires_at && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Batas waktu pembayaran: {new Date(res.expires_at).toLocaleString('id-ID')}
                          </div>
                        )}
                      </>
                    )}

                    {status === 'PAID' && live?.purchase_url && (
                      <a
                        href={live.purchase_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-luxury"
                        style={{ marginTop: 8 }}
                      >
                        Lihat Bukti Pembayaran <ExternalLink size={15} />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            <div
              style={{
                background: 'var(--bg-cream)',
                border: '1px solid var(--border-gold)',
                padding: '14px 18px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginBottom: 18,
              }}
            >
              <span style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                Jika ada kendala terkait pesanan Anda, hubungi admin kami:
              </span>
              <a
                href="https://wa.me/6285179944243"
                target="_blank"
                rel="noreferrer"
                className="btn-gold"
                style={{ padding: '10px 18px', fontSize: '0.74rem' }}
              >
                <MessageCircle size={15} /> WhatsApp 6285179944243
              </a>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                type="button"
                className="btn-outline-luxury"
                style={{ flex: 1 }}
                onClick={checkAllOrderStatuses}
              >
                <RefreshCw size={14} /> Cek Status Pembayaran
              </button>
              <button type="button" className="btn-luxury" style={{ flex: 1 }} onClick={onClose}>
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateCheckout}>
            <div className="eyebrow" style={{ marginBottom: 4 }}>
              Checkout Trunch Store
            </div>
            <h2 className="font-serif" style={{ fontSize: '1.9rem', marginBottom: 16 }}>
              {groupedBlocks.length > 1
                ? `Ringkasan Pesanan (${items.length} Item)`
                : block.name}
            </h2>

            {/* Basket Summary */}
            <div
              style={{
                background: '#fff',
                border: '1px solid var(--border-light)',
                padding: 14,
                marginBottom: 16,
                fontSize: '0.84rem',
                display: 'grid',
                gap: 6,
              }}
            >
              {items.map((it) => (
                <div key={it.key} style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>
                    {it.block.name} {it.combination ? `(${it.combination})` : ''} &times; {it.quantity}
                  </span>
                  <strong>{formatIDR(it.unitPrice * it.quantity)}</strong>
                </div>
              ))}
            </div>

            {/* Buyer Details */}
            <div style={{ display: 'grid', gap: 12, marginBottom: 14 }}>
              <div className="light-field">
                <label>Nama Lengkap Pembeli *</label>
                <input
                  required
                  type="text"
                  placeholder="Nama lengkap penerima"
                  value={buyer.name}
                  onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="light-field">
                  <label>Email *</label>
                  <input
                    required
                    type="email"
                    placeholder="email@domain.com"
                    value={buyer.email}
                    onChange={(e) => setBuyer({ ...buyer, email: e.target.value })}
                  />
                </div>
                <div className="light-field">
                  <label>No. WhatsApp *</label>
                  <input
                    required
                    type="tel"
                    placeholder="081234567890"
                    value={buyer.phone}
                    onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })}
                  />
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '9px 12px',
                  background: 'var(--bg-cream)',
                  border: '1px solid var(--border-gold)',
                  fontSize: '0.78rem',
                  color: 'var(--text-primary)',
                }}
              >
                <AlertCircle size={15} color="#9D7A3B" style={{ flexShrink: 0 }} />
                <span>
                  <strong>Catatan Penting:</strong> Pastikan email dan nomor WhatsApp Anda sudah benar untuk pengiriman bukti pesanan dan informasi pengiriman.
                </span>
              </div>
            </div>

            {/* Physical Shipping Address & Courier */}
            {requiresShipping && (
              <div
                style={{
                  background: '#fff',
                  border: '1px solid var(--border-light)',
                  padding: 16,
                  marginBottom: 16,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.76rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--gold-dark)', fontWeight: 600, marginBottom: 12 }}>
                  <Truck size={15} /> Alamat &amp; Kurir Pengiriman (Gratis Ongkir)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                  <div className="light-field">
                    <label>Provinsi *</label>
                    <select
                      required
                      value={provinceId}
                      onChange={(e) => setProvinceId(e.target.value)}
                    >
                      <option value="">-- Pilih Provinsi --</option>
                      {provinces.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="light-field">
                    <label>Kota / Kabupaten *</label>
                    <select
                      required
                      disabled={!provinceId}
                      value={cityId}
                      onChange={(e) => setCityId(e.target.value)}
                    >
                      <option value="">-- Pilih Kota --</option>
                      {cities.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="light-field">
                    <label>Kecamatan *</label>
                    <select
                      required
                      disabled={!cityId}
                      value={districtId}
                      onChange={(e) => setDistrictId(e.target.value)}
                    >
                      <option value="">-- Pilih Kecamatan --</option>
                      {districts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="light-field">
                    <label>Kelurahan / Kode Pos *</label>
                    <select
                      required
                      disabled={!districtId}
                      value={areaId}
                      onChange={(e) => setAreaId(e.target.value)}
                    >
                      <option value="">-- Pilih Kelurahan --</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.postal_code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="light-field" style={{ marginBottom: 12 }}>
                  <label>Alamat Lengkap (Jalan &amp; Nomor Rumah) *</label>
                  <input
                    required
                    type="text"
                    placeholder="Contoh: Jl. Melati No. 12 RT 01/02"
                    value={addressText}
                    onChange={(e) => setAddressText(e.target.value)}
                  />
                </div>

                {loadingRates ? (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                    Memuat layanan kurir...
                  </div>
                ) : rates.length > 0 ? (
                  <div className="light-field">
                    <label>Pilih Layanan Kurir *</label>
                    <select
                      required
                      value={selectedRateId}
                      onChange={(e) => {
                        setSelectedRateId(e.target.value);
                        setPreview(null);
                      }}
                    >
                      {rates.map((r) => (
                        <option key={r.rate_id} value={r.rate_id}>
                          {r.courier} - {r.service} ({r.etd}) &mdash; {r.fee === 0 ? 'Gratis Ongkir' : formatIDR(r.fee)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : areaId ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Tidak ada layanan kurir tersedia untuk area ini.
                  </div>
                ) : null}
              </div>
            )}

            {/* Voucher + Apply button ABOVE Payment Method */}
            <div style={{ marginBottom: 14 }}>
              <div className="light-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Ticket size={13} color="#9D7A3B" /> Kode Voucher (Opsional)
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Masukkan kode voucher"
                    value={voucherCode}
                    onChange={(e) => {
                      setVoucherCode(e.target.value);
                      setPreview(null);
                      setVoucherStatus('');
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handlePreviewPrice(true)}
                    disabled={loadingPreview}
                    className="btn-outline-luxury"
                    style={{ padding: '10px 18px', whiteSpace: 'nowrap' }}
                  >
                    {loadingPreview ? 'Mengecek...' : 'Terapkan'}
                  </button>
                </div>
                {voucherStatus && (
                  <div style={{ fontSize: '0.78rem', color: '#2E6F40', marginTop: 6 }}>
                    {voucherStatus}
                  </div>
                )}
              </div>
            </div>

            {/* Payment Method */}
            <div className="light-field" style={{ marginBottom: 16 }}>
              <label>Metode Pembayaran *</label>
              <select
                required
                value={selectedMethod}
                onChange={(e) => {
                  setSelectedMethod(e.target.value);
                  setPreview(null);
                }}
              >
                {paymentMethods.map((pm) => (
                  <option key={pm.code} value={pm.code}>
                    {pm.name} {pm.fee ? `(+${formatIDR(pm.fee)})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {error && (
              <div style={{ padding: 11, background: '#FFF5F5', border: '1px solid #FEB2B2', color: '#9B2C2C', fontSize: '0.82rem', marginBottom: 14 }}>
                {error}
              </div>
            )}

            {/* Price Preview Box */}
            {preview && (
              <div
                style={{
                  background: 'var(--bg-cream)',
                  border: '1px solid var(--border-gold)',
                  padding: 16,
                  marginBottom: 16,
                  fontSize: '0.84rem',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal Produk</span>
                  <span>{formatIDR(preview.subtotal)}</span>
                </div>
                {preview.discount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#2E6F40' }}>
                    <span>Diskon Voucher</span>
                    <span>-{formatIDR(preview.discount)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ongkos Kirim</span>
                  <span>{preview.shipping_fee === 0 ? 'Gratis Ongkir' : formatIDR(preview.shipping_fee)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Biaya Layanan Pembayaran</span>
                  <span>{formatIDR(preview.fee)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border-light)',
                    paddingTop: 8,
                    marginTop: 4,
                    fontWeight: 600,
                    fontSize: '1.05rem',
                  }}
                >
                  <span>Grand Total</span>
                  <span className="font-serif" style={{ fontSize: '1.35rem' }}>
                    {formatIDR(preview.grand_total)}
                  </span>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => handlePreviewPrice(false)}
                disabled={loadingPreview}
                className="btn-outline-luxury"
                style={{ flex: 0.8 }}
              >
                {loadingPreview ? 'Menghitung...' : 'Hitung Total'}
              </button>
              <button type="submit" className="btn-luxury" style={{ flex: 1.2 }} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Memproses...
                  </>
                ) : (
                  <>
                    <Lock size={14} /> Buat Pesanan &amp; Bayar
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
