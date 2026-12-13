import { useEffect, useState } from 'react';

interface CardImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  draggable?: boolean;
}

export function getCdnFallbackUrl(src: string): string {
  const clean = src.replace(/^\.\//, '').replace(/^\//, '');
  return `https://cdn.jsdelivr.net/gh/gumarcatto/FreeTarot@main/public/${clean}`;
}

export function CardImage({
  src,
  alt,
  className,
  loading = 'eager',
  draggable = false,
}: CardImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setCurrentSrc(src);
    setTriedFallback(false);
  }, [src]);

  const triggerFallback = () => {
    if (triedFallback) return;
    setTriedFallback(true);
    setCurrentSrc(getCdnFallbackUrl(src));
  };

  return (
    <img
      src={currentSrc}
      alt={alt}
      className={className}
      loading={loading}
      draggable={draggable}
      onError={triggerFallback}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth === 0) {
          triggerFallback();
        }
      }}
    />
  );
}
