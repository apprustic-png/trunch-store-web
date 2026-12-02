import React from 'react';
import { ArrowRight, Crown, Truck, Sparkles, ShieldCheck, Ruler } from 'lucide-react';

export default function Hero() {
  return (
    <div id="top">
      <section className="hero">
        <img
          src="/images/hero-princess.jpg"
          alt="Trunch Store Koleksi Gaun Putri & Vintage"
          className="hero-bg"
        />
        <div className="hero-overlay" />
        <div className="container">
          <div className="hero-content">
            <div className="hero-eyebrow">
              <Crown size={14} />
              <span>Koleksi Pilihan &bull; Gratis Ongkir</span>
            </div>
            <h1 className="hero-title">
              Pesona Gaun <em>Putri</em> &amp; Siluet Klasik yang Memikat
            </h1>
            <p className="hero-desc">
              Temukan koleksi gaun bergaya Sweet Princess, French Retro, Hepburn Vintage, hingga New Chinese modern. Tersedia ukuran lengkap S hingga XL dengan pengiriman gratis ongkir ke seluruh Indonesia.
            </p>
            <div className="hero-actions">
              <a href="#koleksi" className="btn-gold">
                Lihat Koleksi Gaun <ArrowRight size={15} />
              </a>
            </div>

            <div className="hero-metrics">
              <div>
                <div className="hero-metric-val">9 Desain</div>
                <div className="hero-metric-label">Kurasi Eksklusif</div>
              </div>
              <div>
                <div className="hero-metric-val">S &ndash; XL</div>
                <div className="hero-metric-label">Panduan Ukuran Lengkap</div>
              </div>
              <div>
                <div className="hero-metric-val">Gratis</div>
                <div className="hero-metric-label">Ongkir Seluruh Indonesia</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="keunggulan" className="pillars-strip">
        <div className="container pillars-grid">
          <div className="pillar-item">
            <div className="pillar-icon">
              <Truck size={18} />
            </div>
            <div>
              <div className="pillar-title">Gratis Ongkir</div>
              <div className="pillar-sub">Berlaku untuk seluruh koleksi gaun</div>
            </div>
          </div>
          <div className="pillar-item">
            <div className="pillar-icon">
              <Ruler size={18} />
            </div>
            <div>
              <div className="pillar-title">Ukuran S &ndash; XL</div>
              <div className="pillar-sub">Panduan berat &amp; tinggi badan jelas</div>
            </div>
          </div>
          <div className="pillar-item">
            <div className="pillar-icon">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="pillar-title">Diskon Spesial</div>
              <div className="pillar-sub">Potongan harga langsung di setiap produk</div>
            </div>
          </div>
          <div className="pillar-item">
            <div className="pillar-icon">
              <ShieldCheck size={18} />
            </div>
            <div>
              <div className="pillar-title">Pembayaran Aman &amp; Instan</div>
              <div className="pillar-sub">QRIS, Virtual Account &amp; E-Wallet</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
