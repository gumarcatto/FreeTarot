import { useState } from 'react';
import type { SpreadLayoutType } from '../data/spreads';
import type { TarotCardData } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { vibrateTap } from '../utils/haptics';
import { CardImage } from './CardImage';
import { SpreadBalanceSummary } from './SpreadBalanceSummary';
import { SpreadLayoutGrid } from './SpreadLayoutGrid';
import { TarotCardView } from './TarotCardView';

interface SpreadTableProps {
  spreadTitle: string;
  layoutType: SpreadLayoutType;
  drawnCards: DrawnCard[];
  clarifiers: DrawnCard[];
  bottomCard: DrawnCard | null;
  significator: TarotCardData | null;
  remainingCount: number;
  onCardClick: (item: DrawnCard, source: 'main' | 'clarifier' | 'bottom') => void;
  onRevealAll: () => void;
  onDrawClarifier: () => void;
  onPeekBottom: () => void;
  onOpenExport: () => void;
  onResetToSetup: () => void;
  onQuickRedraw: () => void;
}

export function SpreadTable({
  spreadTitle,
  layoutType,
  drawnCards,
  clarifiers,
  bottomCard,
  significator,
  remainingCount,
  onCardClick,
  onRevealAll,
  onDrawClarifier,
  onPeekBottom,
  onOpenExport,
  onResetToSetup,
  onQuickRedraw,
}: SpreadTableProps) {
  const [isMirrored, setIsMirrored] = useState(false);

  const hasUnrevealed =
    drawnCards.some((c) => !c.isRevealed) || clarifiers.some((c) => !c.isRevealed);

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Mesa de tiragem">
      <div className="table-header">
        <div className="table-header-meta">
          <h2 className="table-title">{spreadTitle}</h2>
          <p className="table-sub">
            {remainingCount} cartas no maço restante · Toque numa carta para{' '}
            {hasUnrevealed ? 'revelar ou consultar ficha' : 'ver ficha'}
          </p>
        </div>
        <div className="table-header-actions">
          <button
            type="button"
            className={`text-link-btn${isMirrored ? ' active' : ''}`}
            aria-pressed={isMirrored}
            onClick={() => {
              vibrateTap();
              setIsMirrored((prev) => !prev);
            }}
          >
            {isMirrored ? 'Desespelhar' : 'Espelhar 180°'}
          </button>
          <button type="button" className="text-link-btn" onClick={onResetToSetup}>
            Configurar
          </button>
        </div>
      </div>

      {significator && (
        <button
          type="button"
          className="significator-chip"
          onClick={() =>
            onCardClick(
              {
                card: significator,
                isReversed: false,
                isRevealed: true,
                positionIndex: -2,
                positionLabel: 'Significador',
                positionHint: 'Carta escolhida para representar o consulente na tiragem.',
              },
              'main',
            )
          }
        >
          <CardImage className="significator-thumb" src={significator.image} alt={significator.name} />
          <span>
            <strong>Significador:</strong> {significator.name}
          </span>
        </button>
      )}

      {isMirrored && (
        <p className="mirror-caption" role="status" aria-live="polite">
          Mesa espelhada para o consulente
        </p>
      )}

      {/* Main Spread Area & Clarifiers (mirrored together for the querent) */}
      <div className={`spread-mirror-stage${isMirrored ? ' mirrored' : ''}`}>
        <SpreadLayoutGrid
          layoutType={layoutType}
          drawnCards={drawnCards}
          onCardClick={(c) => onCardClick(c, 'main')}
        />

        {clarifiers.length > 0 && (
          <div className="extras-section">
            <span className="section-label">Cartas Clarificadoras</span>
            <div className="clarifiers-row">
              {clarifiers.map((item) => (
                <TarotCardView
                  key={item.card.id}
                  item={item}
                  onCardClick={(c) => onCardClick(c, 'clarifier')}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom of Deck (always stays upright for the reader) */}
      {bottomCard && (
        <div className="extras-section">
          <button
            type="button"
            className="bottom-card-banner"
            style={{ textAlign: 'left', width: '100%' }}
            onClick={() => onCardClick(bottomCard, 'bottom')}
          >
            <CardImage
              src={bottomCard.card.image}
              alt={bottomCard.card.name}
              className={`bottom-card-thumb${bottomCard.isReversed ? ' reversed' : ''}`}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="section-label" style={{ color: 'var(--gold)' }}>
                Fundo do Maço (Energia Oculta)
              </span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.08rem', fontWeight: 600 }}>
                {bottomCard.card.name}
                {bottomCard.isReversed ? ' (Invertida)' : ''}
              </span>
              <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                Toque para abrir a ficha desta carta
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Elemental & Arcana Balance (outside mirrored stage) */}
      <SpreadBalanceSummary cards={[...drawnCards, ...clarifiers]} />

      {/* Action Bar */}
      <div className="table-actions">
        {hasUnrevealed && (
          <button type="button" className="action-btn primary full-span" onClick={onRevealAll}>
            Revelar Todas as Cartas
          </button>
        )}

        <button
          type="button"
          className="action-btn"
          disabled={remainingCount === 0}
          onClick={onDrawClarifier}
        >
          +1 Clarificadora ({remainingCount})
        </button>

        <button
          type="button"
          className="action-btn"
          disabled={bottomCard !== null || remainingCount === 0}
          onClick={onPeekBottom}
        >
          {bottomCard ? 'Fundo Aberto' : 'Ver Fundo do Maço'}
        </button>

        <button type="button" className="action-btn" onClick={onOpenExport}>
          Copiar / Salvar PNG
        </button>

        <button type="button" className="action-btn primary" onClick={onQuickRedraw}>
          Reembaralhar & Tirar
        </button>
      </div>
    </section>
  );
}
