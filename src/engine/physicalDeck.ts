import { TAROT_BY_ID, TAROT_DECK, type SuitType, type TarotCardData } from '../data/tarotDeck';

export interface PhysicalCard {
  id: number;
  isReversed: boolean;
}

export type PileId = 'A' | 'B' | 'C';
export type PileOrder = readonly [PileId, PileId, PileId];

const VALID_PILE_IDS: readonly PileId[] = ['A', 'B', 'C'];

export interface DrawnCard {
  card: TarotCardData;
  isReversed: boolean;
  isRevealed: boolean;
  positionIndex: number;
  positionLabel: string;
  positionHint?: string;
  rotated90?: boolean;
}

export type DeckArcanaFilter = 'all' | 'major' | 'minor' | 'court' | 'pips';

export interface DeckCompositionFilter {
  arcana: DeckArcanaFilter;
  suit: 'all' | SuitType;
}

export interface ShuffleOptions {
  allowReversals: boolean;
  cycles?: number;
  entropySeed?: number;
}

export interface DrawOptions {
  allowReversals: boolean;
  autoReveal: boolean;
  labels?: Array<{ label: string; hint?: string; rotated90?: boolean }>;
}

/**
 * Generates a cryptographically uniform float in [0, 1), optionally mixed with
 * touch/timing entropy collected during a hold-to-shuffle gesture.
 */
export function secureRandomFloat(entropySeed?: number): number {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  let value = arr[0];
  if (typeof entropySeed === 'number' && Number.isFinite(entropySeed)) {
    const mixed = Math.imul(Math.floor(Math.abs(entropySeed) * 1000) ^ 0x9e3779b9, 0x85ebca6b);
    value = (value ^ mixed) >>> 0;
  }
  return value / 4294967296;
}

export function secureRandomInt(minInclusive: number, maxInclusive: number, entropySeed?: number): number {
  const span = maxInclusive - minInclusive + 1;
  return minInclusive + Math.floor(secureRandomFloat(entropySeed) * span);
}

/**
 * Creates a fresh 78-card Rider-Waite deck aligned upright in canonical order.
 */
export function createAlignedDeck(): PhysicalCard[] {
  return TAROT_DECK.map((card) => ({
    id: card.id,
    isReversed: false,
  }));
}

/**
 * Physically straightens all cards in the stack upright while keeping their current order.
 */
export function straightenDeck(deck: readonly PhysicalCard[]): PhysicalCard[] {
  return deck.map((card) => ({
    id: card.id,
    isReversed: false,
  }));
}

/**
 * Gilbert-Shannon-Reeds riffle shuffle model:
 * Splits near the midpoint (binomial-like sum of Bernoulli draws) and interleaves
 * cards from each half with probability proportional to remaining packet size.
 */
export function riffleShuffle(deck: readonly PhysicalCard[], entropySeed?: number): PhysicalCard[] {
  const n = deck.length;
  if (n <= 1) return [...deck];

  let leftCount = 0;
  for (let i = 0; i < n; i++) {
    if (secureRandomFloat(entropySeed !== undefined ? entropySeed + i : undefined) < 0.5) {
      leftCount++;
    }
  }
  // Keep split realistic even on small filtered stacks
  if (leftCount === 0) leftCount = Math.floor(n / 2);
  if (leftCount === n) leftCount = Math.ceil(n / 2);

  const left = deck.slice(0, leftCount);
  const right = deck.slice(leftCount);
  const result: PhysicalCard[] = [];

  let li = 0;
  let ri = 0;
  let step = 0;

  while (li < left.length || ri < right.length) {
    const remLeft = left.length - li;
    const remRight = right.length - ri;
    const probLeft = remLeft / (remLeft + remRight);
    const seed = entropySeed !== undefined ? entropySeed + step * 17 : undefined;
    step++;

    if (secureRandomFloat(seed) < probLeft) {
      result.push({ ...left[li++] });
    } else {
      result.push({ ...right[ri++] });
    }
  }

  return result;
}

/**
 * Overhand shuffle: transfers irregular packets of 3-12 cards from top to a new stack.
 */
export function overhandShuffle(deck: readonly PhysicalCard[], entropySeed?: number): PhysicalCard[] {
  const n = deck.length;
  if (n <= 2) return [...deck];

  const remaining = deck.map((c) => ({ ...c }));
  let result: PhysicalCard[] = [];
  let idx = 0;

  while (remaining.length > 0) {
    const maxPacket = Math.min(remaining.length, Math.max(2, Math.floor(n * 0.16)));
    const minPacket = Math.min(remaining.length, Math.min(3, maxPacket));
    const packetSize = secureRandomInt(
      minPacket,
      maxPacket,
      entropySeed !== undefined ? entropySeed + idx * 31 : undefined,
    );
    const packet = remaining.splice(0, packetSize);
    result = [...packet, ...result];
    idx++;
  }

  return result;
}

/**
 * Simulates cutting 22% to 46% of the stack. If allowReversals is true,
 * the cut packet is physically turned 180° (each card flips orientation) while
 * staying face-down before being placed back in the stack.
 */
export function cutAndTurn(
  deck: readonly PhysicalCard[],
  allowReversals: boolean,
  entropySeed?: number,
): PhysicalCard[] {
  const n = deck.length;
  if (n <= 2) return [...deck];

  const minCut = Math.max(1, Math.floor(n * 0.22));
  const maxCut = Math.max(minCut, Math.floor(n * 0.46));
  const cutIndex = secureRandomInt(minCut, maxCut, entropySeed);

  const topSlice = deck.slice(0, cutIndex).map((card) => ({
    id: card.id,
    isReversed: allowReversals ? !card.isReversed : card.isReversed,
  }));
  const bottomSlice = deck.slice(cutIndex).map((card) => ({ ...card }));

  // Reversing slice order mimics flipping the cut packet horizontally as a block
  if (allowReversals) {
    topSlice.reverse();
  }

  return [...bottomSlice, ...topSlice];
}

/**
 * Splits a physical deck into 3 contiguous piles (A, B, C) near 1/3 each.
 * Safely handles small stacks with fewer than 3 cards.
 */
export function splitIntoThreePiles(
  deck: readonly PhysicalCard[],
  entropySeed?: number,
): Record<PileId, PhysicalCard[]> {
  const n = deck.length;
  if (n < 3) {
    return {
      A: deck.slice(0, 1).map((c) => ({ ...c })),
      B: deck.slice(1, 2).map((c) => ({ ...c })),
      C: [],
    };
  }

  const base = Math.floor(n / 3);
  const maxJitter = Math.max(0, Math.min(3, Math.floor(n * 0.08)));

  const minFirst = Math.max(1, base - maxJitter);
  const maxFirst = Math.min(n - 2, base + maxJitter);
  const firstCut = secureRandomInt(minFirst, maxFirst, entropySeed);

  const remaining = n - firstCut;
  const remBase = Math.floor(remaining / 2);
  const remJitter = Math.max(0, Math.min(maxJitter, Math.max(0, remBase - 1)));
  const minSecondLen = Math.max(1, remBase - remJitter);
  const maxSecondLen = Math.min(remaining - 1, remBase + remJitter);
  const secondLen = secureRandomInt(
    minSecondLen,
    maxSecondLen,
    entropySeed !== undefined ? entropySeed + 41 : undefined,
  );
  const secondCut = firstCut + secondLen;

  return {
    A: deck.slice(0, firstCut).map((c) => ({ ...c })),
    B: deck.slice(firstCut, secondCut).map((c) => ({ ...c })),
    C: deck.slice(secondCut).map((c) => ({ ...c })),
  };
}

/**
 * Performs a manual 3-pile cut preserving all cards without mutating the input deck.
 * Validates that `order` is a unique permutation of A, B, and C.
 * When `allowReversals` is true, each pile may rotate 180° as a block.
 * When `allowReversals` is false, no card changes orientation or intra-pile order.
 */
export function threePileCut(
  deck: readonly PhysicalCard[],
  order: PileOrder,
  allowReversals: boolean,
  entropySeed?: number,
): PhysicalCard[] {
  if (
    order.length !== 3 ||
    new Set(order).size !== 3 ||
    !order.every((id) => VALID_PILE_IDS.includes(id))
  ) {
    throw new Error('Ordem inválida: informe uma permutação única de A, B e C.');
  }

  const piles = splitIntoThreePiles(deck, entropySeed);
  const result: PhysicalCard[] = [];

  order.forEach((pileId, idx) => {
    const slice = piles[pileId].map((c) => ({ ...c }));
    if (allowReversals && slice.length > 0) {
      const seed = entropySeed !== undefined ? entropySeed + (idx + 1) * 67 : undefined;
      if (secureRandomFloat(seed) < 0.5) {
        slice.reverse();
        for (const card of slice) {
          card.isReversed = !card.isReversed;
        }
      }
    }
    result.push(...slice);
  });

  return result;
}

/**
 * Performs one or more realistic physical shuffle cycles combining overhand,
 * cut-and-turn (only turning 180° when allowReversals is enabled), and GSR riffles.
 */
export function performPhysicalShuffle(
  deck: readonly PhysicalCard[],
  options: ShuffleOptions,
): PhysicalCard[] {
  const cycles = Math.max(1, options.cycles ?? 2);
  let stack = deck.map((c) => ({ ...c }));

  for (let c = 0; c < cycles; c++) {
    const cycleSeed = options.entropySeed !== undefined ? options.entropySeed + c * 97 : undefined;
    stack = overhandShuffle(stack, cycleSeed);

    if (options.allowReversals) {
      // ~65% chance per cycle to rotate a cut packet 180°, letting natural reversals accumulate organically
      if (secureRandomFloat(cycleSeed !== undefined ? cycleSeed + 13 : undefined) < 0.65) {
        stack = cutAndTurn(stack, true, cycleSeed !== undefined ? cycleSeed + 29 : undefined);
      }
    } else {
      // Plain cut without turning cards upside down
      stack = cutAndTurn(stack, false, cycleSeed !== undefined ? cycleSeed + 29 : undefined);
    }

    stack = riffleShuffle(stack, cycleSeed !== undefined ? cycleSeed + 53 : undefined);
    stack = riffleShuffle(stack, cycleSeed !== undefined ? cycleSeed + 71 : undefined);
  }

  return stack;
}

/**
 * Filters the physical stack according to deck composition settings and optional significator,
 * preserving the physical order and orientation of every eligible card.
 */
export function filterDeck(
  deck: readonly PhysicalCard[],
  filter: DeckCompositionFilter,
  significatorId: number | null = null,
): PhysicalCard[] {
  return deck.filter((item) => {
    if (significatorId !== null && item.id === significatorId) {
      return false;
    }

    const meta = TAROT_BY_ID.get(item.id);
    if (!meta) return false;

    if (filter.arcana === 'major') {
      return meta.arcana === 'major';
    }
    if (filter.arcana === 'minor') {
      if (meta.arcana !== 'minor') return false;
    } else if (filter.arcana === 'court') {
      if (meta.rank !== 'court') return false;
    } else if (filter.arcana === 'pips') {
      if (meta.rank !== 'pip') return false;
    }

    if (filter.suit !== 'all') {
      return meta.suit === filter.suit;
    }

    return true;
  });
}

/**
 * Draws `count` cards from the top of `activeStack` without replacement.
 * Returns the drawn cards and the remaining untouched stack for clarifiers / bottom card.
 */
export function drawCards(
  activeStack: readonly PhysicalCard[],
  count: number,
  options: DrawOptions,
): { drawn: DrawnCard[]; remainingStack: PhysicalCard[] } {
  const safeCount = Math.max(0, Math.min(count, activeStack.length));
  const slice = activeStack.slice(0, safeCount);
  const remainingStack = activeStack.slice(safeCount).map((c) => ({ ...c }));

  const drawn: DrawnCard[] = slice.map((phys, idx) => {
    const card = TAROT_BY_ID.get(phys.id)!;
    const labelMeta = options.labels?.[idx];
    return {
      card,
      isReversed: options.allowReversals ? phys.isReversed : false,
      isRevealed: options.autoReveal,
      positionIndex: idx,
      positionLabel: labelMeta?.label ?? `${idx + 1}ª Carta`,
      positionHint: labelMeta?.hint,
      rotated90: labelMeta?.rotated90,
    };
  });

  return { drawn, remainingStack };
}

/**
 * Draws 1 clarifier card from the top of the remaining stack without replacement.
 */
export function drawClarifier(
  remainingStack: readonly PhysicalCard[],
  clarifierIndex: number,
  options: { allowReversals: boolean; autoReveal: boolean },
): { clarifier: DrawnCard | null; remainingStack: PhysicalCard[] } {
  if (remainingStack.length === 0) {
    return { clarifier: null, remainingStack: [] };
  }

  const [top, ...rest] = remainingStack;
  const card = TAROT_BY_ID.get(top.id)!;
  return {
    clarifier: {
      card,
      isReversed: options.allowReversals ? top.isReversed : false,
      isRevealed: options.autoReveal,
      positionIndex: clarifierIndex,
      positionLabel: `Clarificadora ${clarifierIndex + 1}`,
      positionHint: 'Carta complementar puxada do topo do maço restante.',
    },
    remainingStack: rest.map((c) => ({ ...c })),
  };
}

/**
 * Peeks at the bottom card of the remaining stack (Fundo do Maço / Energia Oculta).
 */
export function peekBottomCard(
  remainingStack: readonly PhysicalCard[],
  options: { allowReversals: boolean },
): DrawnCard | null {
  if (remainingStack.length === 0) return null;
  const bottom = remainingStack[remainingStack.length - 1];
  const card = TAROT_BY_ID.get(bottom.id)!;
  return {
    card,
    isReversed: options.allowReversals ? bottom.isReversed : false,
    isRevealed: true,
    positionIndex: -1,
    positionLabel: 'Fundo do Maço',
    positionHint: 'Energia de base / contexto oculto na base do baralho restante.',
  };
}
