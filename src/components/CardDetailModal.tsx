import { useState } from 'react';
import { SUIT_LABELS } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { CardImage } from './CardImage';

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
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="section-label" style={{ color: 'var(--gold)' }}>
              {positionLabel}
            </span>
            <h3 className="modal-title">
              {card.name}
              {isReversed ? ' · Invertida' : ''}
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {card.englishName} · {SUIT_LABELS[card.suit]}
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            Fechar
          </button>
        </div>

        {positionHint && (
          <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            <em>Casa:</em> {positionHint}
          </p>
        )}

        <div className="detail-hero">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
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
                className="text-link-btn"
                style={{ width: '100%', textAlign: 'center' }}
                onClick={() => setViewUprightTemp((v) => !v)}
              >
                {viewUprightTemp ? 'Ver Invertida' : 'Ver em Pé'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="meta-tags">
              <span className="meta-tag">Numeral: {card.numeral}</span>
              <span className="meta-tag">Elemento: {card.element}</span>
              <span className="meta-tag">Astrologia: {card.astrology}</span>
            </div>

            <div>
              <span className="section-label" style={{ display: 'block', marginBottom: 4 }}>
                Palavras-chave ({isReversed ? 'Invertida' : 'Normal'})
              </span>
              <div className="meta-tags">
                {(isReversed ? card.keywordsReversed : card.keywordsUpright).map((kw) => (
                  <span
                    key={kw}
                    className="meta-tag"
                    style={{ color: 'var(--gold)', borderColor: 'rgba(201, 168, 106, 0.35)' }}
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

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
  );
}
