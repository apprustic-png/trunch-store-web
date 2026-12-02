import React from 'react';
import { Heart, Loader2, RefreshCw, ShoppingBag, Zap, Eye } from 'lucide-react';
import { formatIDR } from '../services/lynkApi';
import { matchCatalogItem } from '../data/productCatalog';
import ProductCarousel from './ProductCarousel';

const FILTERS = [
  'Semua',
  'Gaun Putih & Floral',
  'Gaun Hitam & Klasik',
  'Warna Eksklusif',
];

export function classifyBlock(block) {
  const name = (block.name || '').toLowerCase();
  if (name.includes('putih') || name.includes('floral') || name.includes('petal')) {
    return 'Gaun Putih & Floral';
  }
  if (
    name.includes('hitam') ||
    name.includes('noir') ||
    name.includes('raven') ||
    name.includes('midnight') ||
    name.includes('academy')
  ) {
    return 'Gaun Hitam & Klasik';
  }
  return 'Warna Eksklusif';
}

export default function CollectionSection({
  blocks,
  loading,
  error,
  onReload,
  selectedCategory,
  setSelectedCategory,
  sortBy,
  setSortBy,
  wishlist,
  onToggleWishlist,
  onSelectBlock,
  onQuickAdd,
  onQuickBuy,
}) {
  return (
    <section id="koleksi" className="section-pad">
      <div className="container">
        <div className="collection-header">
          <div>
            <div className="eyebrow">Katalog Resmi Trunch Store &bull; Gratis Ongkir</div>
            <h2 className="section-title">Koleksi Gaun Putri Pilihan</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <p style={{ maxWidth: 400, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Arahkan kursor atau geser foto untuk melihat detail setiap sudut gaun. Tersedia ukuran S, M, L, dan XL.
            </p>
            <button
              className="icon-btn"
              onClick={onReload}
              title="Segarkan katalog"
              aria-label="Segarkan katalog"
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        <div className="filter-bar">
          <div className="filter-pills">
            {FILTERS.map((cat) => (
              <button
                key={cat}
                className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            className="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Urutkan koleksi"
          >
            <option value="featured">Urutan: Kurasi Utama</option>
            <option value="price-asc">Harga: Terendah ke Tertinggi</option>
            <option value="price-desc">Harga: Tertinggi ke Terendah</option>
          </select>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '72px 20px', color: 'var(--text-secondary)' }}>
            <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', marginBottom: 12 }} />
            <p className="font-serif" style={{ fontSize: '1.4rem' }}>
              Memuat koleksi gaun Trunch Store...
            </p>
          </div>
        ) : error ? (
          <div style={{ textAlign: 'center', padding: '64px 20px', color: '#9B2C2C' }}>
            <p className="font-serif" style={{ fontSize: '1.5rem', marginBottom: 10 }}>
              Gagal memuat katalog toko
            </p>
            <p style={{ fontSize: '0.88rem', marginBottom: 18 }}>{error}</p>
            <button className="btn-luxury" onClick={onReload}>
              Coba Lagi
            </button>
          </div>
        ) : blocks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '64px 20px', color: 'var(--text-muted)' }}>
            <p className="font-serif" style={{ fontSize: '1.6rem', marginBottom: 8 }}>
              Gaun yang Anda cari belum ditemukan.
            </p>
            <p style={{ fontSize: '0.88rem' }}>
              Coba kata kunci lain atau pilih kategori &ldquo;Semua&rdquo;.
            </p>
          </div>
        ) : (
          <div className="product-grid">
            {blocks.map((block) => {
              const catalog = matchCatalogItem(block);
              const images = catalog?.images?.length
                ? catalog.images
                : [block.image_url || '/images/hero-princess.jpg'];
              const displayName = catalog?.name || block.name;
              const displayCategory = catalog?.category || classifyBlock(block);

              const isLiked = wishlist.includes(block.block_id);
              const price = block.price ?? catalog?.salePrice;
              const originalPrice = block.original_price ?? catalog?.normalPrice;
              const hasDiscount = originalPrice && price && originalPrice > price;
              const discountPct =
                catalog?.discountPercent ||
                (hasDiscount ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0);

              return (
                <article key={block.block_id} className="product-card">
                  <div className="product-media">
                    <ProductCarousel
                      images={images}
                      alt={displayName}
                      onImageClick={() => onSelectBlock(block)}
                    />

                    <button
                      className={`wishlist-float ${isLiked ? 'liked' : ''}`}
                      onClick={() => onToggleWishlist(block.block_id)}
                      aria-label="Simpan ke wishlist"
                      title="Simpan ke Wishlist"
                    >
                      <Heart size={16} fill={isLiked ? '#B4374C' : 'none'} />
                    </button>
                  </div>

                  <div className="product-info">
                    <div className="product-cat">{displayCategory}</div>
                    <h3 className="product-name" onClick={() => onSelectBlock(block)}>
                      {displayName}
                    </h3>
                    <p className="product-fabric">Ukuran S, M, L, XL &bull; Gratis Ongkir</p>

                    <div className="product-bottom">
                      <div>
                        <div className="product-price">{formatIDR(price)}</div>
                        {hasDiscount && (
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                fontSize: '0.75rem',
                                color: 'var(--text-muted)',
                                textDecoration: 'line-through',
                              }}
                            >
                              {formatIDR(originalPrice)}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: '#9B2C2C', fontWeight: 600 }}>
                              -{discountPct}%
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="card-icon-actions">
                        <button
                          type="button"
                          className="card-icon-btn"
                          onClick={() => onQuickAdd(block)}
                          title="Masukkan ke Keranjang"
                          aria-label="Masukkan ke Keranjang"
                        >
                          <ShoppingBag size={15} />
                        </button>
                        <button
                          type="button"
                          className="card-icon-btn primary"
                          onClick={() => onQuickBuy(block)}
                          title="Beli Sekarang"
                          aria-label="Beli Sekarang"
                        >
                          <Zap size={15} />
                        </button>
                        <button
                          type="button"
                          className="card-icon-btn"
                          onClick={() => onSelectBlock(block)}
                          title="Selengkapnya"
                          aria-label="Selengkapnya"
                        >
                          <Eye size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
