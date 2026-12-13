import type { DrawnCard } from '../engine/physicalDeck';
import { CardImage } from './CardImage';

interface TarotCardViewProps {
  item: DrawnCard;
  compact?: boolean;
  hideLabel?: boolean;
  hideName?: boolean;
  onCardClick: (item: DrawnCard) => void;
}

export function TarotCardView({
  item,
  compact = false,
  hideLabel = false,
  hideName = false,
  onCardClick,
}: TarotCardViewProps) {
  const { card, isReversed, isRevealed, positionLabel } = item;

  return (
    <div className="tarot-slot">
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
        <div className={`tarot-card-inner${isRevealed ? ' revealed' : ''}`}>
          <div className="tarot-face tarot-face-back">
            <CardImage src="./cards/card-back.svg" alt="Verso do baralho" draggable={false} />
          </div>
          <div className={`tarot-face tarot-face-front${isRevealed && isReversed ? ' reversed' : ''}`}>
            <CardImage src={card.image} alt={card.name} loading="eager" draggable={false} />
          </div>
        </div>
      </button>

      {!hideName &&
        (isRevealed ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <span className="tarot-name-label">{card.name}</span>
            {isReversed && <span className="tarot-inv-tag">Invertida</span>}
          </div>
        ) : (
          <span className="tarot-name-label" style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>
            Toque p/ abrir
          </span>
        ))}
    </div>
  );
}
