import React from 'react';
import { Search, Heart, ShoppingBag, Sparkles, X, PackageCheck } from 'lucide-react';

export default function Navbar({
  cartCount,
  wishlistCount,
  onOpenCart,
  onOpenOrderTracker,
  searchOpen,
  setSearchOpen,
  searchQuery,
  setSearchQuery,
  apiConnected,
}) {
  return (
    <>
      <div className="announcement-bar">
        Trunch Store &mdash;{' '}
        <span>
          Gratis Ongkir ke Seluruh Indonesia &bull;{' '}
          {apiConnected ? 'Stok Real-Time & Pembayaran Instan' : 'Menghubungkan Katalog...'}
        </span>
      </div>
      <header className="navbar">
        <div className="container navbar-inner">
          <nav className="nav-links">
            <a href="#koleksi" className="nav-link">
              Koleksi
            </a>
            <a href="#keunggulan" className="nav-link">
              Keunggulan
            </a>
            <button
              onClick={onOpenOrderTracker}
              className="nav-link"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            >
              Pesanan Saya
            </button>
          </nav>

          <a href="#top" className="brand-logo">
            <span className="brand-logo-title">Trunch Store</span>
            <span className="brand-logo-sub">Princess &amp; Vintage Dresses</span>
          </a>

          <div className="nav-actions">
            <button
              className="icon-btn"
              aria-label="Cari gaun"
              title="Cari gaun"
              onClick={() => setSearchOpen((prev) => !prev)}
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>
            <button
              className="icon-btn"
              aria-label="Pesanan saya"
              title="Pesanan Saya"
              onClick={onOpenOrderTracker}
            >
              <PackageCheck size={18} />
            </button>
            <a href="#koleksi" className="icon-btn" aria-label="Wishlist" title="Wishlist">
              <Heart size={18} />
              {wishlistCount > 0 && <span className="badge-count">{wishlistCount}</span>}
            </a>
            <button
              className="icon-btn"
              aria-label="Tas belanja"
              title="Tas Belanja"
              onClick={onOpenCart}
            >
              <ShoppingBag size={18} />
              {cartCount > 0 && <span className="badge-count">{cartCount}</span>}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="search-bar-panel">
            <div className="container">
              <div className="search-input-wrap">
                <Sparkles size={16} color="#9D7A3B" />
                <input
                  type="text"
                  placeholder="Cari nama gaun, warna, atau gaya (contoh: Floral, Ungu, Cheongsam, Matcha)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    style={{
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      color: '#8C8279',
                    }}
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
