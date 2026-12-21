import type { SpreadLayoutType } from '../data/spreads';
import type { DrawnCard } from '../engine/physicalDeck';
import { TarotCardView } from './TarotCardView';

interface SpreadLayoutGridProps {
  layoutType: SpreadLayoutType;
  drawnCards: DrawnCard[];
  animateDeal?: boolean;
  onCardClick: (item: DrawnCard) => void;
}

export function SpreadLayoutGrid({
  layoutType,
  drawnCards,
  animateDeal = false,
  onCardClick,
}: SpreadLayoutGridProps) {
  const dealStepMs = drawnCards.length >= 10 ? 58 : drawnCards.length >= 7 ? 72 : 90;

  if (layoutType === 'peladan' && drawnCards.length === 5) {
    return (
      <div className="layout-peladan">
        {drawnCards.map((item, idx) => (
          <div key={item.card.id} className={`peladan-pos-${idx}`}>
            <TarotCardView
              item={item}
              compact
              animateDeal={animateDeal}
              dealIndex={idx}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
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
            {drawnCards.slice(0, 3).map((item, idx) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                compact
                animateDeal={animateDeal}
                dealIndex={idx}
                dealStepMs={dealStepMs}
                onCardClick={onCardClick}
              />
            ))}
          </div>
          <div className="aphrodite-col">
            <span className="aphrodite-col-title">Pessoa B</span>
            {drawnCards.slice(3, 6).map((item, idx) => (
              <TarotCardView
                key={item.card.id}
                item={item}
                compact
                animateDeal={animateDeal}
                dealIndex={idx + 3}
                dealStepMs={dealStepMs}
                onCardClick={onCardClick}
              />
            ))}
          </div>
        </div>
        <div className="aphrodite-future">
          <TarotCardView
            item={drawnCards[6]}
            animateDeal={animateDeal}
            dealIndex={6}
            dealStepMs={dealStepMs}
            onCardClick={onCardClick}
          />
        </div>
      </div>
    );
  }

  if (layoutType === 'horseshoe' && drawnCards.length === 7) {
    return (
      <div className="layout-horseshoe">
        <div className="horseshoe-row-top">
          {drawnCards.slice(0, 4).map((item, idx) => (
            <TarotCardView
              key={item.card.id}
              item={item}
              animateDeal={animateDeal}
              dealIndex={idx}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
            />
          ))}
        </div>
        <div className="horseshoe-row-bottom">
          {drawnCards.slice(4, 7).map((item, idx) => (
            <TarotCardView
              key={item.card.id}
              item={item}
              animateDeal={animateDeal}
              dealIndex={idx + 4}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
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
            <TarotCardView
              item={drawnCards[4]}
              animateDeal={animateDeal}
              dealIndex={4}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
            />
          </div>
          <div className="celtic-pos-3">
            <TarotCardView
              item={drawnCards[3]}
              animateDeal={animateDeal}
              dealIndex={3}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
            />
          </div>
          <div className="celtic-center">
            <div className="celtic-center-stack">
              <TarotCardView
                item={drawnCards[0]}
                hideLabel
                hideName
                animateDeal={animateDeal}
                dealIndex={0}
                dealStepMs={dealStepMs}
                onCardClick={onCardClick}
              />
              <div className="celtic-crossing-overlay">
                <TarotCardView
                  item={drawnCards[1]}
                  hideLabel
                  hideName
                  animateDeal={animateDeal}
                  dealIndex={1}
                  dealStepMs={dealStepMs}
                  onCardClick={onCardClick}
                />
              </div>
            </div>
            <div className="celtic-center-legend">
              <button
                type="button"
                className="celtic-legend-btn"
                onClick={() => onCardClick(drawnCards[0])}
              >
                <span className="tarot-pos-label">{drawnCards[0].positionLabel}</span>
                <span className="celtic-legend-name">
                  {drawnCards[0].isRevealed
                    ? `${drawnCards[0].card.name}${drawnCards[0].isReversed ? ' (Inv.)' : ''}`
                    : 'Fechada'}
                </span>
              </button>
              <button
                type="button"
                className="celtic-legend-btn"
                onClick={() => onCardClick(drawnCards[1])}
              >
                <span className="tarot-pos-label">{drawnCards[1].positionLabel}</span>
                <span className="celtic-legend-name">
                  {drawnCards[1].isRevealed
                    ? `${drawnCards[1].card.name}${drawnCards[1].isReversed ? ' (Inv.)' : ''}`
                    : 'Fechada'}
                </span>
              </button>
            </div>
          </div>
          <div className="celtic-pos-5">
            <TarotCardView
              item={drawnCards[5]}
              animateDeal={animateDeal}
              dealIndex={5}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
            />
          </div>
          <div className="celtic-pos-2">
            <TarotCardView
              item={drawnCards[2]}
              animateDeal={animateDeal}
              dealIndex={2}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
            />
          </div>
        </div>

        <div className="celtic-staff-area">
          {drawnCards.slice(6, 10).map((item, idx) => (
            <TarotCardView
              key={item.card.id}
              item={item}
              animateDeal={animateDeal}
              dealIndex={idx + 6}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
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
            animateDeal={animateDeal}
            dealIndex={12}
            dealStepMs={dealStepMs}
            onCardClick={onCardClick}
          />
        </div>
        <div className="mandala-houses-grid">
          {drawnCards.slice(0, 12).map((item, idx) => (
            <TarotCardView
              key={item.card.id}
              item={item}
              animateDeal={animateDeal}
              dealIndex={idx}
              dealStepMs={dealStepMs}
              onCardClick={onCardClick}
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
      {drawnCards.map((item, idx) => (
        <TarotCardView
          key={item.card.id}
          item={item}
          animateDeal={animateDeal}
          dealIndex={idx}
          dealStepMs={dealStepMs}
          onCardClick={onCardClick}
        />
      ))}
    </div>
  );
}
