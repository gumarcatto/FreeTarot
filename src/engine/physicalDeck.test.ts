import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { TAROT_DECK } from '../data/tarotDeck';
import { CLASSIC_SPREADS } from '../data/spreads';
import {
  createAlignedDeck,
  cutAndTurn,
  drawCards,
  drawClarifier,
  filterDeck,
  overhandShuffle,
  peekBottomCard,
  performPhysicalShuffle,
  riffleShuffle,
  splitIntoThreePiles,
  straightenDeck,
  threePileCut,
  type PileOrder,
} from './physicalDeck';

describe('Banco de Dados Rider-Waite-Smith (78 Cartas)', () => {
  it('possui exatamente 78 cartas únicas (22 Maiores e 56 Menores)', () => {
    expect(TAROT_DECK).toHaveLength(78);
    const ids = new Set(TAROT_DECK.map((c) => c.id));
    expect(ids.size).toBe(78);

    const majors = TAROT_DECK.filter((c) => c.arcana === 'major');
    const minors = TAROT_DECK.filter((c) => c.arcana === 'minor');
    expect(majors).toHaveLength(22);
    expect(minors).toHaveLength(56);
  });

  it('possui 14 cartas para cada um dos 4 naipes e correspondência de arquivos válidos', () => {
    expect(TAROT_DECK.filter((c) => c.suit === 'wands')).toHaveLength(14);
    expect(TAROT_DECK.filter((c) => c.suit === 'cups')).toHaveLength(14);
    expect(TAROT_DECK.filter((c) => c.suit === 'swords')).toHaveLength(14);
    expect(TAROT_DECK.filter((c) => c.suit === 'pentacles')).toHaveLength(14);

    for (const card of TAROT_DECK) {
      const filePath = path.resolve(process.cwd(), 'public', card.image.replace(/^\.\//, ''));
      expect(fs.existsSync(filePath), `Arquivo ausente: ${filePath}`).toBe(true);
    }
  });

  it('possui métodos clássicos consistentes com a quantidade de posições', () => {
    for (const spread of CLASSIC_SPREADS) {
      expect(spread.positions).toHaveLength(spread.cardCount);
    }
  });
});

describe('Motor de Física Real do Maço', () => {
  it('cria um maço alinhado em pé com 78 cartas na ordem canônica', () => {
    const deck = createAlignedDeck();
    expect(deck).toHaveLength(78);
    expect(deck.every((c) => !c.isReversed)).toBe(true);
    expect(deck[0].id).toBe(0);
    expect(deck[77].id).toBe(77);
  });

  it('conserva exatamente as mesmas 78 cartas após riffle, overhand e performPhysicalShuffle', () => {
    let deck = createAlignedDeck();
    deck = overhandShuffle(deck, 123);
    deck = riffleShuffle(deck, 456);
    deck = performPhysicalShuffle(deck, { allowReversals: true, cycles: 4, entropySeed: 789 });

    expect(deck).toHaveLength(78);
    const ids = new Set(deck.map((c) => c.id));
    expect(ids.size).toBe(78);
  });

  it('gira apenas a fatia cortada quando cutAndTurn está com invertidas ativas e alinha com straightenDeck', () => {
    const deck = createAlignedDeck();
    const cut = cutAndTurn(deck, true, 42);
    const reversedCount = cut.filter((c) => c.isReversed).length;

    // Corte físico fica entre 22% e 46% de 78 (~17 a 35 cartas)
    expect(reversedCount).toBeGreaterThanOrEqual(17);
    expect(reversedCount).toBeLessThanOrEqual(36);

    const aligned = straightenDeck(cut);
    expect(aligned.every((c) => !c.isReversed)).toBe(true);
    expect(aligned.map((c) => c.id)).toEqual(cut.map((c) => c.id));
  });

  it('nunca cria cartas invertidas quando allowReversals é false', () => {
    const deck = createAlignedDeck();
    const shuffled = performPhysicalShuffle(deck, {
      allowReversals: false,
      cycles: 5,
      entropySeed: 999,
    });
    expect(shuffled.every((c) => !c.isReversed)).toBe(true);
  });

  it('aplica filtros de Maiores, Menores, Corte, Numeradas e Naipes corretamente sem perder significador', () => {
    const deck = createAlignedDeck();

    expect(filterDeck(deck, { arcana: 'major', suit: 'all' })).toHaveLength(22);
    expect(filterDeck(deck, { arcana: 'minor', suit: 'all' })).toHaveLength(56);
    expect(filterDeck(deck, { arcana: 'court', suit: 'all' })).toHaveLength(16);
    expect(filterDeck(deck, { arcana: 'pips', suit: 'all' })).toHaveLength(40);
    expect(filterDeck(deck, { arcana: 'all', suit: 'cups' })).toHaveLength(14);
    expect(filterDeck(deck, { arcana: 'court', suit: 'swords' })).toHaveLength(4);

    // Excluindo significador (O Louco = 0)
    const withoutSignificator = filterDeck(deck, { arcana: 'all', suit: 'all' }, 0);
    expect(withoutSignificator).toHaveLength(77);
    expect(withoutSignificator.some((c) => c.id === 0)).toBe(false);
  });

  it('garante zero duplicatas entre cartas da mesa, clarificadoras, significador e fundo do maço', () => {
    const deck = performPhysicalShuffle(createAlignedDeck(), {
      allowReversals: true,
      cycles: 3,
      entropySeed: 101,
    });
    const significatorId = 21; // O Mundo
    const active = filterDeck(deck, { arcana: 'all', suit: 'all' }, significatorId);

    const { drawn, remainingStack } = drawCards(active, 10, {
      allowReversals: true,
      autoReveal: true,
    });
    expect(drawn).toHaveLength(10);
    expect(remainingStack).toHaveLength(67);

    const { clarifier: c1, remainingStack: rem1 } = drawClarifier(remainingStack, 0, {
      allowReversals: true,
      autoReveal: true,
    });
    const { clarifier: c2, remainingStack: rem2 } = drawClarifier(rem1, 1, {
      allowReversals: true,
      autoReveal: true,
    });
    const bottom = peekBottomCard(rem2, { allowReversals: true });

    expect(c1).not.toBeNull();
    expect(c2).not.toBeNull();
    expect(bottom).not.toBeNull();

    const allUsedIds = [
      significatorId,
      ...drawn.map((d) => d.card.id),
      c1!.card.id,
      c2!.card.id,
      bottom!.card.id,
    ];
    expect(new Set(allUsedIds).size).toBe(allUsedIds.length);
  });

  it('splitIntoThreePiles divide em 3 montes contíguos não vazios e trata n < 3 com segurança', () => {
    const deck = createAlignedDeck();
    const piles = splitIntoThreePiles(deck, 77);

    expect(piles.A.length).toBeGreaterThan(0);
    expect(piles.B.length).toBeGreaterThan(0);
    expect(piles.C.length).toBeGreaterThan(0);
    expect([...piles.A, ...piles.B, ...piles.C].map((c) => c.id)).toEqual(deck.map((c) => c.id));

    const smallTwo = deck.slice(0, 2);
    const smallPiles = splitIntoThreePiles(smallTwo, 77);
    expect(smallPiles.A).toHaveLength(1);
    expect(smallPiles.B).toHaveLength(1);
    expect(smallPiles.C).toHaveLength(0);

    const emptyPiles = splitIntoThreePiles([], 77);
    expect(emptyPiles.A).toHaveLength(0);
    expect(emptyPiles.B).toHaveLength(0);
    expect(emptyPiles.C).toHaveLength(0);
  });

  it('threePileCut conserva as 78 cartas, é imutável e mantém ordem contígua sem inversões quando allowReversals é false', () => {
    const cryptoSpy = vi
      .spyOn(globalThis.crypto, 'getRandomValues')
      .mockImplementation((arr) => {
        if (arr instanceof Uint32Array) {
          arr.fill(0x55555555);
        }
        return arr;
      });

    try {
      const deck = createAlignedDeck();
      const snapshotIds = deck.map((c) => c.id);
      const order: PileOrder = ['C', 'A', 'B'];
      const piles = splitIntoThreePiles(deck, 2026);
      const expectedOrder = [...piles.C, ...piles.A, ...piles.B].map((c) => c.id);

      const cut = threePileCut(deck, order, false, 2026);

      expect(cut).toHaveLength(78);
      expect(new Set(cut.map((c) => c.id)).size).toBe(78);
      expect(cut.every((c) => !c.isReversed)).toBe(true);
      expect(cut.map((c) => c.id)).toEqual(expectedOrder);
      // Input permanece intacto (imutabilidade)
      expect(deck.map((c) => c.id)).toEqual(snapshotIds);
      expect(deck.every((c) => !c.isReversed)).toBe(true);
    } finally {
      cryptoSpy.mockRestore();
    }
  });

  it('threePileCut pode gerar inversões em bloco quando allowReversals é true e rejeita ordem inválida', () => {
    const deck = createAlignedDeck();
    let sawReversal = false;

    for (let seed = 1; seed <= 20; seed++) {
      const cut = threePileCut(deck, ['B', 'C', 'A'], true, seed * 13);
      expect(cut).toHaveLength(78);
      expect(new Set(cut.map((c) => c.id)).size).toBe(78);
      if (cut.some((c) => c.isReversed)) {
        sawReversal = true;
      }
    }

    expect(sawReversal).toBe(true);
    expect(() =>
      threePileCut(deck, ['A', 'A', 'B'] as unknown as PileOrder, false, 1),
    ).toThrow();
  });
});

describe('Privacidade Efêmera (Zero Persistência)', () => {
  it('não utiliza localStorage, sessionStorage ou indexedDB em nenhum módulo src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const files: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
          files.push(full);
        }
      }
    }

    walk(srcRoot);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/\blocalStorage\b/);
      expect(content).not.toMatch(/\bsessionStorage\b/);
      expect(content).not.toMatch(/\bindexedDB\b/);
    }
  });
});
