import React from 'react';

export default function Footer({ onOpenOrderTracker }) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid" style={{ gridTemplateColumns: '1.5fr 1fr 1.2fr' }}>
          <div>
            <div
              className="font-serif"
              style={{
                fontSize: '1.8rem',
                color: '#FAF7F2',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
              }}
            >
              Trunch Store
            </div>
            <p style={{ fontSize: '0.85rem', marginTop: 12, lineHeight: 1.75, maxWidth: 360 }}>
              Koleksi gaun bergaya Sweet Princess, French Retro, Hepburn Vintage, Preppy Academy, dan New Chinese modern. Semua produk tersedia dalam ukuran S–XL dengan gratis ongkir.
            </p>
          </div>

          <div>
            <div className="footer-title">Navigasi</div>
            <div className="footer-links">
              <a href="#koleksi">Koleksi Gaun</a>
              <a href="#keunggulan">Keunggulan Toko</a>
              <button
                onClick={onOpenOrderTracker}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'inherit',
                  padding: 0,
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: 'inherit',
                }}
              >
                Pesanan Saya
              </button>
            </div>
          </div>

          <div>
            <div className="footer-title">Informasi Belanja</div>
            <div className="footer-links" style={{ fontSize: '0.84rem' }}>
              <span>Gratis Ongkir Seluruh Indonesia</span>
              <span>Ukuran Tersedia: S, M, L, XL</span>
              <span>Pembayaran: QRIS, Virtual Account &amp; E-Wallet</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>&copy; 2026 Trunch Store. Seluruh hak cipta dilindungi.</span>
          <span>Gratis Ongkir &bull; Checkout Aman &amp; Instan</span>
        </div>
      </div>
    </footer>
  );
}
