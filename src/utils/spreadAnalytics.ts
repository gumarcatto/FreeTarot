import type { ElementType } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';

export type ClassicalElement = 'Fogo' | 'Água' | 'Ar' | 'Terra';

export interface SpreadBalanceSummaryData {
  revealedCount: number;
  hiddenCount: number;
  elements: Record<ElementType, number>;
  majorCount: number;
  minorCount: number;
  uprightCount: number;
  reversedCount: number;
  dominantElement: ElementType | null;
  missingElements: ClassicalElement[];
}

export const CLASSICAL_ELEMENTS: readonly ClassicalElement[] = ['Fogo', 'Água', 'Ar', 'Terra'];

/**
 * Analyzes elemental distribution, arcana ratio, and card orientations
 * considering strictly revealed cards (`isRevealed === true`).
 */
export function analyzeSpreadBalance(cards: readonly DrawnCard[]): SpreadBalanceSummaryData {
  const elements: Record<ElementType, number> = {
    Fogo: 0,
    Água: 0,
    Ar: 0,
    Terra: 0,
    Éter: 0,
  };

  let revealedCount = 0;
  let hiddenCount = 0;
  let majorCount = 0;
  let minorCount = 0;
  let uprightCount = 0;
  let reversedCount = 0;

  for (const item of cards) {
    if (!item.isRevealed) {
      hiddenCount += 1;
      continue;
    }

    revealedCount += 1;
    elements[item.card.element] += 1;

    if (item.card.arcana === 'major') {
      majorCount += 1;
    } else {
      minorCount += 1;
    }

    if (item.isReversed) {
      reversedCount += 1;
    } else {
      uprightCount += 1;
    }
  }

  let dominantElement: ElementType | null = null;
  if (revealedCount > 0) {
    let maxCount = 0;
    let leadersCount = 0;

    for (const element of Object.keys(elements) as ElementType[]) {
      const count = elements[element];
      if (count > maxCount) {
        maxCount = count;
        dominantElement = element;
        leadersCount = 1;
      } else if (count === maxCount && count > 0) {
        leadersCount += 1;
      }
    }

    if (maxCount === 0 || leadersCount > 1) {
      dominantElement = null;
    }
  }

  const missingElements = CLASSICAL_ELEMENTS.filter((el) => elements[el] === 0);

  return {
    revealedCount,
    hiddenCount,
    elements,
    majorCount,
    minorCount,
    uprightCount,
    reversedCount,
    dominantElement,
    missingElements,
  };
}
