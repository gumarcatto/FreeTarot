import { useState } from 'react';
import { SUIT_LABELS } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { CardImage } from './CardImage';
import { CloseIcon } from './Icons';

interface CardDetailModalProps {
  item: DrawnCard;
  onClose: () => void;
}

export function CardDetailModal({ item, onClose }: CardDetailModalProps) {
  useModalBehavior(onClose);
  const [viewUprightTemp, setViewUprightTemp] = useState(false);
  const { card, isReversed, positionLabel, positionHint } = item;

  const showReversedImage = isReversed && !viewUprightTemp;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${card.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet modal-sheet--detail">
        <div className="modal-header">
          <div className="modal-header-text">
            <span className="section-label section-label--brass">{positionLabel}</span>
            <h3 className="modal-title">
              {card.name}
              {isReversed ? ' · Invertida' : ''}
            </h3>
            <span className="modal-subtitle">
              {card.englishName} · {SUIT_LABELS[card.suit]}
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        {positionHint && (
          <p className="detail-position-hint">
            <em>Casa:</em> {positionHint}
          </p>
        )}

        <div className="detail-hero">
          <div className="detail-plate-col">
            <div className="detail-card-frame">
              <CardImage
                src={card.image}
                alt={card.name}
                className={showReversedImage ? 'reversed' : ''}
              />
            </div>
            {isReversed && (
              <button
                type="button"
                className="text-link-btn detail-flip-btn"
                onClick={() => setViewUprightTemp((v) => !v)}
              >
                {viewUprightTemp ? 'Ver Invertida' : 'Ver em Pé'}
              </button>
            )}
          </div>

          <div className="detail-meta-col">
            <p className="detail-meta-inline">
              <span>{card.numeral}</span>
              <span aria-hidden="true">·</span>
              <span>{card.element}</span>
              <span aria-hidden="true">·</span>
              <span>{card.astrology}</span>
            </p>

            <div className="detail-keywords-group">
              <span className="section-label">
                Palavras-chave ({isReversed ? 'Invertida' : 'Normal'})
              </span>
              <div className="meta-tags">
                {(isReversed ? card.keywordsReversed : card.keywordsUpright).map((kw) => (
                  <span key={kw} className="meta-tag meta-tag--keyword">
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="detail-meanings">
          <div className={`meaning-block${!isReversed ? ' highlight' : ''}`}>
            <h4>Posição Normal (Em Pé)</h4>
            <p>{card.meaningUpright}</p>
          </div>

          <div className={`meaning-block${isReversed ? ' highlight' : ''}`}>
            <h4>Posição Invertida</h4>
            <p>{card.meaningReversed}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
