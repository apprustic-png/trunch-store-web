import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function ProductCarousel({
  images = [],
  alt = '',
  onImageClick,
  showThumbnails = false,
  aspectRatio = '3 / 4',
}) {
  const [index, setIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const touchStartX = useRef(null);

  const count = images.length;

  useEffect(() => {
    setIndex(0);
  }, [images]);

  // Smooth auto-slide when cursor hovers / approaches
  useEffect(() => {
    if (!hovering || count <= 1) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 1600);
    return () => clearInterval(timer);
  }, [hovering, count]);

  const goPrev = (e) => {
    e?.stopPropagation();
    if (count <= 1) return;
    setIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = (e) => {
    e?.stopPropagation();
    if (count <= 1) return;
    setIndex((prev) => (prev + 1) % count);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 35) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <div style={{ width: '100%' }}>
      <div
        className="carousel-viewport"
        style={{ aspectRatio }}
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="carousel-track"
          style={{ transform: `translateX(-${index * 100}%)` }}
          onClick={onImageClick}
        >
          {images.map((src, idx) => (
            <div key={src + idx} className="carousel-slide">
              <img src={src} alt={`${alt} - ${idx + 1}`} loading={idx === 0 ? 'eager' : 'lazy'} />
            </div>
          ))}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              className="carousel-arrow carousel-arrow-left"
              onClick={goPrev}
              aria-label="Foto sebelumnya"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="carousel-arrow carousel-arrow-right"
              onClick={goNext}
              aria-label="Foto berikutnya"
            >
              <ChevronRight size={15} />
            </button>

            <div className="carousel-dots" onClick={(e) => e.stopPropagation()}>
              {images.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`carousel-dot ${idx === index ? 'active' : ''}`}
                  onClick={() => setIndex(idx)}
                  aria-label={`Foto ${idx + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {showThumbnails && count > 1 && (
        <div className="carousel-thumbs">
          {images.map((src, idx) => (
            <button
              key={src + idx}
              type="button"
              className={`carousel-thumb ${idx === index ? 'active' : ''}`}
              onClick={() => setIndex(idx)}
            >
              <img src={src} alt={`${alt} thumb ${idx + 1}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
