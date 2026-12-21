import { type CSSProperties, useEffect, useRef, useState } from 'react';
import type { DrawnCard } from '../engine/physicalDeck';
import { CardImage } from './CardImage';

interface TarotCardViewProps {
  item: DrawnCard;
  compact?: boolean;
  hideLabel?: boolean;
  hideName?: boolean;
  animateDeal?: boolean;
  dealIndex?: number;
  dealStepMs?: number;
  onCardClick: (item: DrawnCard) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function TarotCardView({
  item,
  compact = false,
  hideLabel = false,
  hideName = false,
  animateDeal = false,
  dealIndex = 0,
  dealStepMs = 80,
  onCardClick,
}: TarotCardViewProps) {
  const { card, isReversed, isRevealed, positionLabel } = item;
  const reducedMotion = prefersReducedMotion();
  const shouldAnimate = animateDeal && !reducedMotion;
  const dealDelayMs = dealIndex * dealStepMs;

  const mountedRevealedRef = useRef(isRevealed);
  const [visualRevealed, setVisualRevealed] = useState<boolean>(() =>
    shouldAnimate && isRevealed ? false : isRevealed,
  );

  useEffect(() => {
    if (!isRevealed) {
      mountedRevealedRef.current = false;
      setVisualRevealed(false);
      return;
    }
    if (!shouldAnimate || !mountedRevealedRef.current) {
      setVisualRevealed(true);
      return;
    }
    const timer = window.setTimeout(() => {
      mountedRevealedRef.current = false;
      setVisualRevealed(true);
    }, dealDelayMs + 190);
    return () => window.clearTimeout(timer);
  }, [isRevealed, shouldAnimate, dealDelayMs]);

  const slotStyle = shouldAnimate
    ? ({ '--deal-delay': `${dealDelayMs}ms` } as CSSProperties)
    : undefined;

  return (
    <div
      className={`tarot-slot${shouldAnimate ? ' tarot-slot--dealing' : ''}`}
      style={slotStyle}
    >
      {!hideLabel && (
        <span className="tarot-pos-label" title={item.positionHint ?? positionLabel}>
          {positionLabel}
        </span>
      )}

      <button
        type="button"
        className={`tarot-card-btn${compact ? ' compact' : ''}`}
        onClick={() => onCardClick(item)}
        aria-label={
          isRevealed
            ? `${positionLabel}: ${card.name}${isReversed ? ' (Invertida)' : ''}. Toque para ver ficha.`
            : `${positionLabel}: carta fechada. Toque para revelar.`
        }
      >
        <div className={`tarot-card-inner${visualRevealed ? ' revealed' : ''}`}>
          <div className="tarot-face tarot-face-back">
            <CardImage src="./cards/card-back.svg" alt="Verso do baralho" draggable={false} />
          </div>
          <div className={`tarot-face tarot-face-front${visualRevealed && isReversed ? ' reversed' : ''}`}>
            <CardImage src={card.image} alt={card.name} loading="eager" draggable={false} />
          </div>
        </div>
      </button>

      {!hideName &&
        (visualRevealed ? (
          <div className="tarot-name-wrap">
            <span className="tarot-name-label">{card.name}</span>
            {isReversed && <span className="tarot-inv-tag">Invertida</span>}
          </div>
        ) : (
          <span className="tarot-name-label tarot-name-label--hidden">Toque p/ abrir</span>
        ))}
    </div>
  );
}
