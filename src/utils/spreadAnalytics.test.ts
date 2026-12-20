import { describe, expect, it } from 'vitest';
import { TAROT_BY_ID, TAROT_DECK } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';
import { analyzeSpreadBalance } from './spreadAnalytics';

function makeDrawn(id: number, options?: { isReversed?: boolean; isRevealed?: boolean }): DrawnCard {
  return {
    card: TAROT_BY_ID.get(id)!,
    isReversed: options?.isReversed ?? false,
    isRevealed: options?.isRevealed ?? true,
    positionIndex: 0,
    positionLabel: `Posição ${id}`,
  };
}

describe('analyzeSpreadBalance', () => {
  it('retorna zeros e dominantElement null para lista vazia', () => {
    const result = analyzeSpreadBalance([]);

    expect(result.revealedCount).toBe(0);
    expect(result.hiddenCount).toBe(0);
    expect(result.majorCount).toBe(0);
    expect(result.minorCount).toBe(0);
    expect(result.uprightCount).toBe(0);
    expect(result.reversedCount).toBe(0);
    expect(result.dominantElement).toBeNull();
    expect(result.missingElements).toEqual(['Fogo', 'Água', 'Ar', 'Terra']);
    expect(result.elements).toEqual({
      Fogo: 0,
      Água: 0,
      Ar: 0,
      Terra: 0,
      Éter: 0,
    });
  });

  it('ignora cartas fechadas (isRevealed === false) nas contagens elementais e de orientação', () => {
    const wandsCard = TAROT_DECK.find((c) => c.element === 'Fogo' && c.arcana === 'minor')!;
    const cupsCard = TAROT_DECK.find((c) => c.element === 'Água' && c.arcana === 'minor')!;

    const result = analyzeSpreadBalance([
      makeDrawn(wandsCard.id, { isRevealed: true, isReversed: true }),
      makeDrawn(cupsCard.id, { isRevealed: false, isReversed: false }),
    ]);

    expect(result.revealedCount).toBe(1);
    expect(result.hiddenCount).toBe(1);
    expect(result.elements.Fogo).toBe(1);
    expect(result.elements.Água).toBe(0);
    expect(result.reversedCount).toBe(1);
    expect(result.uprightCount).toBe(0);
    expect(result.dominantElement).toBe('Fogo');
    expect(result.missingElements).toEqual(['Água', 'Ar', 'Terra']);
  });

  it('contabiliza corretamente o elemento Éter quando presente e separa Maiores / Menores', () => {
    const baseMajor = TAROT_DECK.find((c) => c.arcana === 'major')!;
    const etherCard: DrawnCard = {
      card: { ...baseMajor, element: 'Éter' },
      isReversed: false,
      isRevealed: true,
      positionIndex: 0,
      positionLabel: 'Centro',
    };
    const fireMajor = TAROT_DECK.find((c) => c.element === 'Fogo' && c.arcana === 'major')!;
    const minorEarth = TAROT_DECK.find((c) => c.element === 'Terra' && c.arcana === 'minor')!;

    const result = analyzeSpreadBalance([
      etherCard,
      makeDrawn(fireMajor.id),
      makeDrawn(minorEarth.id, { isReversed: true }),
    ]);

    expect(result.elements.Éter).toBe(1);
    expect(result.elements.Fogo).toBe(1);
    expect(result.elements.Terra).toBe(1);
    expect(result.dominantElement).toBeNull(); // empate triplo
    expect(result.missingElements).toEqual(['Água', 'Ar']);
    expect(result.majorCount).toBe(2);
    expect(result.minorCount).toBe(1);
    expect(result.uprightCount).toBe(2);
    expect(result.reversedCount).toBe(1);
  });

  it('retorna dominantElement null em empate entre os maiores e lista missingElements corretamente', () => {
    const fireCard = TAROT_DECK.find((c) => c.element === 'Fogo')!;
    const waterCard = TAROT_DECK.find((c) => c.element === 'Água')!;

    const result = analyzeSpreadBalance([makeDrawn(fireCard.id), makeDrawn(waterCard.id)]);

    expect(result.dominantElement).toBeNull();
    expect(result.missingElements).toEqual(['Ar', 'Terra']);
  });

  it('identifica missingElements vazio quando todos os 4 elementos clássicos estão presentes', () => {
    const fire = TAROT_DECK.find((c) => c.element === 'Fogo')!;
    const water = TAROT_DECK.find((c) => c.element === 'Água')!;
    const air = TAROT_DECK.find((c) => c.element === 'Ar')!;
    const earth = TAROT_DECK.find((c) => c.element === 'Terra')!;
    const extraAir = TAROT_DECK.find((c) => c.element === 'Ar' && c.id !== air.id)!;

    const result = analyzeSpreadBalance([
      makeDrawn(fire.id),
      makeDrawn(water.id),
      makeDrawn(air.id),
      makeDrawn(earth.id),
      makeDrawn(extraAir.id),
    ]);

    expect(result.dominantElement).toBe('Ar');
    expect(result.missingElements).toEqual([]);
  });
});
