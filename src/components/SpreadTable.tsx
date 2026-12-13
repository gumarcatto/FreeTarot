import type { SpreadLayoutType } from '../data/spreads';
import type { TarotCardData } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { CardImage } from './CardImage';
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
  const hasUnrevealed =
    drawnCards.some((c) => !c.isRevealed) || clarifiers.some((c) => !c.isRevealed);

  const renderSpreadCards = () => {
    if (layoutType === 'peladan' && drawnCards.length === 5) {
      return (
        <div className="layout-peladan">
          {drawnCards.map((item, idx) => (
            <div key={item.card.id} className={`peladan-pos-${idx}`}>
              <TarotCardView
                item={item}
                compact
                onCardClick={(c) => onCardClick(c, 'main')}
              />
            </div>
          ))}
        </div>
      );
    }

    if (layoutType === 'aphrodite' && drawnCards.length === 7) {
      return (
        <div className="layout-aphrodite">
          <div className="aphrodite-cols">
            <div className="aphrodite-col">
              <span className="aphrodite-col-title">Pessoa A</span>
              {drawnCards.slice(0, 3).map((item) => (
                <TarotCardView
                  key={item.card.id}
                  item={item}
                  compact
                  onCardClick={(c) => onCardClick(c, 'main')}
                />
              ))}
            </div>
            <div className="aphrodite-col">
              <span className="aphrodite-col-title">Pessoa B</span>
              {drawnCards.slice(3, 6).map((item) => (
                <TarotCardView
                  key={item.card.id}
                  item={item}
                  compact
                  onCardClick={(c) => onCardClick(c, 'main')}
                />
              ))}
            </div>
          </div>
          <div className="aphrodite-future">
            <TarotCardView
              item={drawnCards[6]}
              onCardClick={(c) => onCardClick(c, 'main')}
            />
          </div>
        </div>
      );
    }

    if (layoutType === 'horseshoe' && drawnCards.length === 7) {
      return (
        <div className="layout-horseshoe">
          <div className="horseshoe-row-top">
            {drawnCards.slice(0, 4).map((item) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                onCardClick={(c) => onCardClick(c, 'main')}
              />
            ))}
          </div>
          <div className="horseshoe-row-bottom">
            {drawnCards.slice(4, 7).map((item) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                onCardClick={(c) => onCardClick(c, 'main')}
              />
            ))}
          </div>
        </div>
      );
    }

    if (layoutType === 'celtic-cross' && drawnCards.length === 10) {
      return (
        <div className="layout-celtic">
          <div className="celtic-cross-area">
            <div className="celtic-pos-4">
              <TarotCardView item={drawnCards[4]} onCardClick={(c) => onCardClick(c, 'main')} />
            </div>
            <div className="celtic-pos-3">
              <TarotCardView item={drawnCards[3]} onCardClick={(c) => onCardClick(c, 'main')} />
            </div>
            <div className="celtic-center">
              <div className="celtic-center-stack">
                <TarotCardView
                  item={drawnCards[0]}
                  hideLabel
                  hideName
                  onCardClick={(c) => onCardClick(c, 'main')}
                />
                <div className="celtic-crossing-overlay">
                  <TarotCardView
                    item={drawnCards[1]}
                    hideLabel
                    hideName
                    onCardClick={(c) => onCardClick(c, 'main')}
                  />
                </div>
              </div>
              <div className="celtic-center-legend">
                <button
                  type="button"
                  className="celtic-legend-btn"
                  onClick={() => onCardClick(drawnCards[0], 'main')}
                >
                  <span className="tarot-pos-label">1. Situação</span>
                  <span className="celtic-legend-name">
                    {drawnCards[0].isRevealed
                      ? `${drawnCards[0].card.name}${drawnCards[0].isReversed ? ' (Inv.)' : ''}`
                      : 'Fechada'}
                  </span>
                </button>
                <button
                  type="button"
                  className="celtic-legend-btn"
                  onClick={() => onCardClick(drawnCards[1], 'main')}
                >
                  <span className="tarot-pos-label">2. Desafio</span>
                  <span className="celtic-legend-name">
                    {drawnCards[1].isRevealed
                      ? `${drawnCards[1].card.name}${drawnCards[1].isReversed ? ' (Inv.)' : ''}`
                      : 'Fechada'}
                  </span>
                </button>
              </div>
            </div>
            <div className="celtic-pos-5">
              <TarotCardView item={drawnCards[5]} onCardClick={(c) => onCardClick(c, 'main')} />
            </div>
            <div className="celtic-pos-2">
              <TarotCardView item={drawnCards[2]} onCardClick={(c) => onCardClick(c, 'main')} />
            </div>
          </div>

          <div className="celtic-staff-area">
            {drawnCards.slice(6, 10).map((item) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                onCardClick={(c) => onCardClick(c, 'main')}
              />
            ))}
          </div>
        </div>
      );
    }

    if (layoutType === 'mandala' && drawnCards.length === 13) {
      return (
        <div className="layout-mandala">
          <div className="mandala-center-card">
            <TarotCardView
              item={drawnCards[12]}
              onCardClick={(c) => onCardClick(c, 'main')}
            />
          </div>
          <div className="mandala-houses-grid">
            {drawnCards.slice(0, 12).map((item) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                onCardClick={(c) => onCardClick(c, 'main')}
              />
            ))}
          </div>
        </div>
      );
    }

    const colClass =
      drawnCards.length === 1
        ? 'cols-1'
        : drawnCards.length === 2 || drawnCards.length === 4
          ? 'cols-2'
          : 'cols-3';

    return (
      <div className={`layout-grid ${colClass}`}>
        {drawnCards.map((item) => (
          <TarotCardView
            key={item.card.id}
            item={item}
            onCardClick={(c) => onCardClick(c, 'main')}
          />
        ))}
      </div>
    );
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Mesa de tiragem">
      <div className="table-header">
        <div>
          <h2 className="table-title">{spreadTitle}</h2>
          <p className="table-sub">
            {remainingCount} cartas no maço restante · Toque numa carta para{' '}
            {hasUnrevealed ? 'revelar ou consultar ficha' : 'ver ficha'}
          </p>
        </div>
        <button type="button" className="text-link-btn" onClick={onResetToSetup}>
          Configurar
        </button>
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

      {/* Main Spread Area */}
      {renderSpreadCards()}

      {/* Clarifiers & Bottom of Deck */}
      {(clarifiers.length > 0 || bottomCard) && (
        <div className="extras-section">
          {clarifiers.length > 0 && (
            <>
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
            </>
          )}

          {bottomCard && (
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
          )}
        </div>
      )}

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
