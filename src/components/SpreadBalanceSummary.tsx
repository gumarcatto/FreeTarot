import { useMemo } from 'react';
import type { ElementType } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { analyzeSpreadBalance, CLASSICAL_ELEMENTS } from '../utils/spreadAnalytics';

interface SpreadBalanceSummaryProps {
  cards: readonly DrawnCard[];
}

export function SpreadBalanceSummary({ cards }: SpreadBalanceSummaryProps) {
  const balance = useMemo(() => analyzeSpreadBalance(cards), [cards]);

  if (balance.revealedCount === 0) {
    return null;
  }

  const visibleElements: ElementType[] =
    balance.elements.Éter > 0 ? [...CLASSICAL_ELEMENTS, 'Éter'] : [...CLASSICAL_ELEMENTS];

  const revealedLabel =
    balance.hiddenCount > 0
      ? `${balance.revealedCount}/${balance.revealedCount + balance.hiddenCount} reveladas`
      : `${balance.revealedCount} ${balance.revealedCount === 1 ? 'carta' : 'cartas'}`;

  return (
    <details className="balance-details">
      <summary className="balance-summary">
        <span className="balance-summary-title">Equilíbrio da Mesa</span>
        <span className="balance-summary-meta">
          {revealedLabel}
          {balance.dominantElement ? ` · ${balance.dominantElement}` : ''}
        </span>
      </summary>

      <div className="balance-body">
        <div className="balance-elements-grid">
          {visibleElements.map((element) => {
            const count = balance.elements[element];
            const pct = Math.round((count / balance.revealedCount) * 100);
            const isDominant = balance.dominantElement === element;
            return (
              <div
                key={element}
                className={`balance-el-chip${count === 0 ? ' missing' : ''}${isDominant ? ' dominant' : ''}`}
              >
                <div className="balance-el-top">
                  <span className="balance-el-name">{element}</span>
                  <span className="balance-el-count">{count}</span>
                </div>
                <div className="balance-bar-track" aria-hidden="true">
                  <div className="balance-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="balance-ratios">
          <span className="balance-ratio-pill">
            <strong>Maiores / Menores:</strong> {balance.majorCount} / {balance.minorCount}
          </span>
          <span className="balance-ratio-pill">
            <strong>Em pé / Invertidas:</strong> {balance.uprightCount} / {balance.reversedCount}
          </span>
        </div>

        {balance.missingElements.length > 0 && (
          <p className="balance-note">
            Elemento{balance.missingElements.length > 1 ? 's' : ''} ausente
            {balance.missingElements.length > 1 ? 's' : ''}: {balance.missingElements.join(', ')}
          </p>
        )}
      </div>
    </details>
  );
}
