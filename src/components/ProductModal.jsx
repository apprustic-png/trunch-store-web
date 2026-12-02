import React, { useEffect, useState } from 'react';
import { X, Sparkles, Loader2, ShoppingBag, Check, Truck, AlertCircle } from 'lucide-react';
import { formatIDR, lynkApi } from '../services/lynkApi';
import { matchCatalogItem } from '../data/productCatalog';
import ProductCarousel from './ProductCarousel';

export default function ProductModal({
  block,
  initialNotice = '',
  onClose,
  onAddToCart,
  onDirectCheckout,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sizeError, setSizeError] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedAddons, setSelectedAddons] = useState([]);

  useEffect(() => {
    if (!block) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    setSizeError(initialNotice || '');
    setDetail(null);
    setSelectedVariant(null); // Wajib dipilih oleh pembeli
    setQuantity(1);
    setSelectedAddons([]);

    lynkApi
      .getBlock(block.block_id)
      .then((res) => {
        if (!cancelled) setDetail(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [block, initialNotice]);

  if (!block) return null;

  const activeData = detail || block;
  const catalog = matchCatalogItem(activeData);
  const images = catalog?.images?.length
    ? catalog.images
    : [activeData.image_url || '/images/hero-princess.jpg'];

  const displayPrice = selectedVariant
    ? selectedVariant.price
    : activeData.price ?? catalog?.salePrice;
  const displayOriginal = selectedVariant
    ? selectedVariant.original_price
    : activeData.original_price ?? catalog?.normalPrice;

  const toggleAddon = (id) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const validateAndBuild = () => {
    if (detail?.has_variants && !selectedVariant) {
      setSizeError('Silakan pilih ukuran produk terlebih dahulu sebelum melanjutkan.');
      return null;
    }
    return {
      block: activeData,
      variant: selectedVariant,
      quantity,
      addons: selectedAddons,
      customAnswers: [],
    };
  };

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Tutup">
          <X size={18} />
        </button>

        <div className="modal-product-grid">
          <div style={{ background: 'var(--bg-cream)', padding: 16 }}>
            <ProductCarousel
              images={images}
              alt={catalog?.name || activeData.name}
              showThumbnails={true}
            />
          </div>

          <div style={{ padding: '30px 28px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="eyebrow">
              {catalog?.category || activeData.type} &bull; Gratis Ongkir
            </div>
            <h2 className="font-serif" style={{ fontSize: '1.95rem', lineHeight: 1.15 }}>
              {catalog?.name || activeData.name}
            </h2>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span className="font-serif" style={{ fontSize: '1.6rem', fontWeight: 600, color: 'var(--gold-dark)' }}>
                {formatIDR(displayPrice)}
              </span>
              {displayOriginal && displayOriginal > displayPrice && (
                <>
                  <span style={{ fontSize: '0.95rem', color: 'var(--text-muted)', textDecoration: 'line-through' }}>
                    {formatIDR(displayOriginal)}
                  </span>
                  <span style={{ fontSize: '0.72rem', padding: '2px 8px', background: 'var(--bg-blush)', color: '#9B2C2C', fontWeight: 600 }}>
                    Hemat {catalog?.discountPercent || Math.round(((displayOriginal - displayPrice) / displayOriginal) * 100)}%
                  </span>
                </>
              )}
            </div>

            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              {catalog?.description || detail?.description_text}
            </p>

            {catalog?.specs && (
              <div
                style={{
                  background: '#fff',
                  border: '1px solid var(--border-light)',
                  padding: '12px 14px',
                  fontSize: '0.8rem',
                  display: 'grid',
                  gap: 5,
                }}
              >
                {catalog.specs.map((sp) => (
                  <div key={sp.label}>
                    <strong style={{ color: 'var(--text-primary)' }}>{sp.label}:</strong>{' '}
                    <span style={{ color: 'var(--text-secondary)' }}>{sp.value}</span>
                  </div>
                ))}
              </div>
            )}

            {loading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 0', color: 'var(--text-secondary)' }}>
                <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '0.84rem' }}>Memuat pilihan ukuran &amp; stok...</span>
              </div>
            ) : error ? (
              <div style={{ color: '#9B2C2C', fontSize: '0.84rem' }}>{error}</div>
            ) : (
              <>
                {detail?.has_variants && detail.variants?.items?.length > 0 && (
                  <div
                    style={{
                      padding: sizeError ? 10 : 0,
                      border: sizeError ? '1px solid #C53030' : 'none',
                      background: sizeError ? '#FFF5F5' : 'transparent',
                    }}
                  >
                    <div style={{ fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                      Pilih Ukuran ({detail.variants.groups?.[0]?.name || 'UKURAN'}) *Wajib
                    </div>
                    <div className="size-pills">
                      {detail.variants.items.map((v) => {
                        const isSelected = selectedVariant?.combination === v.combination;
                        return (
                          <button
                            key={v.combination}
                            type="button"
                            disabled={!v.in_stock}
                            className={`size-pill ${isSelected ? 'active' : ''}`}
                            style={!v.in_stock ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                            onClick={() => {
                              setSelectedVariant(v);
                              setSizeError('');
                            }}
                          >
                            {v.combination} {!v.in_stock && '(Habis)'}
                          </button>
                        );
                      })}
                    </div>
                    {sizeError && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#9B2C2C', fontSize: '0.78rem', marginTop: 8 }}>
                        <AlertCircle size={14} />
                        <span>{sizeError}</span>
                      </div>
                    )}
                  </div>
                )}

                {detail?.addons?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 6 }}>
                      Tambahan (Add-ons)
                    </div>
                    <div style={{ display: 'grid', gap: 6 }}>
                      {detail.addons.map((addon) => {
                        const checked = selectedAddons.includes(addon.id);
                        return (
                          <label
                            key={addon.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              border: '1px solid var(--border-light)',
                              background: checked ? 'var(--bg-cream)' : '#fff',
                              cursor: 'pointer',
                              fontSize: '0.82rem',
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAddon(addon.id)}
                              />
                              {addon.name}
                            </span>
                            <strong>+{formatIDR(addon.price)}</strong>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: '0.72rem', letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                      Jumlah
                    </span>
                    <div style={{ display: 'inline-flex', border: '1px solid var(--border-light)', background: '#fff' }}>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        style={{ padding: '6px 12px', border: 'none', background: 'none', cursor: 'pointer' }}
                      >
                        -
                      </button>
                      <span style={{ padding: '6px 12px', fontSize: '0.88rem' }}>{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        style={{ padding: '6px 12px', border: 'none', background: 'none', cursor: 'pointer' }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.76rem' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--gold-dark)', fontWeight: 600 }}>
                      <Truck size={14} /> Gratis Ongkir
                    </span>
                    {detail?.quantity?.in_stock && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#2E6F40' }}>
                        <Check size={14} /> Stok Tersedia
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 10, marginTop: 'auto', paddingTop: 8 }}>
                  <button
                    type="button"
                    className="btn-luxury"
                    style={{ width: '100%' }}
                    onClick={() => {
                      const sel = validateAndBuild();
                      if (!sel) return;
                      onDirectCheckout(sel);
                      onClose();
                    }}
                  >
                    <Sparkles size={15} /> Beli Sekarang
                  </button>

                  <button
                    type="button"
                    className="btn-outline-luxury"
                    style={{ width: '100%' }}
                    onClick={() => {
                      const sel = validateAndBuild();
                      if (!sel) return;
                      onAddToCart(sel);
                      onClose();
                    }}
                  >
                    <ShoppingBag size={15} /> Masukkan ke Keranjang
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
