import { useState } from 'react';
import type { SpreadLayoutType } from '../data/spreads';
import type { TarotCardData } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { vibrateTap } from '../utils/haptics';
import { CardImage } from './CardImage';
import {
  ExportIcon,
  EyeIcon,
  MirrorIcon,
  PlusIcon,
  ShuffleIcon,
  SlidersIcon,
} from './Icons';
import { SpreadBalanceSummary } from './SpreadBalanceSummary';
import { SpreadLayoutGrid } from './SpreadLayoutGrid';
import { TarotCardView } from './TarotCardView';

interface SpreadTableProps {
  drawBatchId: number;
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
  drawBatchId,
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
    <section className="spread-table-section" aria-label="Mesa de tiragem">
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
            className={`text-link-btn with-icon${isMirrored ? ' active' : ''}`}
            aria-pressed={isMirrored}
            onClick={() => {
              vibrateTap();
              setIsMirrored((prev) => !prev);
            }}
          >
            <MirrorIcon width={14} height={14} />
            <span>{isMirrored ? 'Desespelhar' : 'Espelhar 180°'}</span>
          </button>
          <button type="button" className="text-link-btn with-icon" onClick={onResetToSetup}>
            <SlidersIcon width={14} height={14} />
            <span>Configurar</span>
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

      {/* Main Spread Area & Clarifiers (inside recessed walnut felt stage) */}
      <div className="reading-felt-stage">
        <div className={`spread-mirror-stage${isMirrored ? ' mirrored' : ''}`}>
          <SpreadLayoutGrid
            key={drawBatchId}
            layoutType={layoutType}
            drawnCards={drawnCards}
            animateDeal
            onCardClick={(c) => onCardClick(c, 'main')}
          />

          {clarifiers.length > 0 && (
            <div className="extras-section">
              <span className="section-label">Cartas Clarificadoras</span>
              <div className="clarifiers-row">
                {clarifiers.map((item) => (
                  <TarotCardView
                    key={`${drawBatchId}-clar-${item.card.id}`}
                    item={item}
                    animateDeal
                    dealIndex={0}
                    onCardClick={(c) => onCardClick(c, 'clarifier')}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom of Deck (always stays upright for the reader) */}
      {bottomCard && (
        <div className="extras-section">
          <button
            type="button"
            className="bottom-card-banner bottom-card-banner--entering"
            onClick={() => onCardClick(bottomCard, 'bottom')}
          >
            <CardImage
              src={bottomCard.card.image}
              alt={bottomCard.card.name}
              className={`bottom-card-thumb${bottomCard.isReversed ? ' reversed' : ''}`}
            />
            <div className="bottom-card-meta">
              <span className="section-label section-label--brass">
                Fundo do Maço (Energia Oculta)
              </span>
              <span className="bottom-card-name">
                {bottomCard.card.name}
                {bottomCard.isReversed ? ' (Invertida)' : ''}
              </span>
              <span className="bottom-card-hint">Toque para abrir a ficha desta carta</span>
            </div>
          </button>
        </div>
      )}

      {/* Elemental & Arcana Balance (outside mirrored stage) */}
      <SpreadBalanceSummary cards={[...drawnCards, ...clarifiers]} />

      {/* Action Bar */}
      <div className="table-actions">
        {hasUnrevealed && (
          <button type="button" className="action-btn primary full-span with-icon" onClick={onRevealAll}>
            <EyeIcon width={15} height={15} />
            <span>Revelar Todas as Cartas</span>
          </button>
        )}

        <button
          type="button"
          className="action-btn with-icon"
          disabled={remainingCount === 0}
          onClick={onDrawClarifier}
        >
          <PlusIcon width={15} height={15} />
          <span>+1 Clarificadora ({remainingCount})</span>
        </button>

        <button
          type="button"
          className="action-btn with-icon"
          disabled={bottomCard !== null || remainingCount === 0}
          onClick={onPeekBottom}
        >
          <EyeIcon width={15} height={15} />
          <span>{bottomCard ? 'Fundo Aberto' : 'Ver Fundo do Maço'}</span>
        </button>

        <button type="button" className="action-btn with-icon" onClick={onOpenExport}>
          <ExportIcon width={15} height={15} />
          <span>Copiar / Salvar PNG</span>
        </button>

        <button type="button" className="action-btn primary with-icon" onClick={onQuickRedraw}>
          <ShuffleIcon width={15} height={15} />
          <span>Reembaralhar & Tirar</span>
        </button>
      </div>
    </section>
  );
}
