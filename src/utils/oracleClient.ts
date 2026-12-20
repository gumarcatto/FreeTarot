import type { SpreadLayoutType } from '../data/spreads';
import type { DrawnCard } from '../engine/physicalDeck';

export const DEFAULT_ORACLE_API_URL = (import.meta.env.VITE_ORACLE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '');

export type OracleSpreadId =
  | 'free'
  | 'three-cards'
  | 'peladan'
  | 'aphrodite'
  | 'horseshoe'
  | 'celtic-cross';

export interface OracleSpreadPosition {
  label: string;
  hint: string;
}

export interface OracleSpreadPlan {
  spreadId: OracleSpreadId;
  spreadName: string;
  cardCount: number;
  deckRecommendation: 'all' | 'major';
  rationale: string;
  positions: OracleSpreadPosition[];
  provider?: string;
}

export interface OracleCardInput {
  positionLabel: string;
  positionHint?: string;
  name: string;
  englishName?: string;
  isReversed: boolean;
  element?: string;
  astrology?: string;
  keywords?: string[];
  meaning?: string;
}

export interface OracleInterpretResponse {
  reading: string;
  provider?: string;
}

export interface OracleHealthResponse {
  ok: boolean;
  providers: {
    gemini: boolean;
    groq: boolean;
  };
}

const VALID_ORACLE_SPREADS: readonly OracleSpreadId[] = [
  'free',
  'three-cards',
  'peladan',
  'aphrodite',
  'horseshoe',
  'celtic-cross',
];

const FIXED_SPREAD_COUNTS: Partial<Record<OracleSpreadId, number>> = {
  'three-cards': 3,
  peladan: 5,
  aphrodite: 7,
  horseshoe: 7,
  'celtic-cross': 10,
};

export function mapOracleSpreadToLayout(spreadId: OracleSpreadId): SpreadLayoutType {
  if (spreadId === 'free') return 'grid';
  return spreadId;
}

export function normalizeApiBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Normalizes and validates an arbitrary JSON payload returned by the AI planner
 * into a safe, bounded OracleSpreadPlan. Falls back gracefully to a 3-card reading.
 */
export function normalizeSpreadPlan(raw: unknown): OracleSpreadPlan {
  const fallback: OracleSpreadPlan = {
    spreadId: 'three-cards',
    spreadName: 'Três Cartas',
    cardCount: 3,
    deckRecommendation: 'all',
    rationale:
      'Tiragem de 3 cartas selecionada para revelar raízes da questão, momento presente e desdobramento.',
    positions: [
      { label: 'Contexto', hint: 'Raiz e antecedentes da situação.' },
      { label: 'Presente', hint: 'Energia central em movimento agora.' },
      { label: 'Tendência', hint: 'Desdobramento e conselho imediato.' },
    ],
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }

  const obj = raw as Record<string, unknown>;
  const rawSpreadId = typeof obj.spreadId === 'string' ? obj.spreadId.trim() : '';
  const spreadId: OracleSpreadId = VALID_ORACLE_SPREADS.includes(rawSpreadId as OracleSpreadId)
    ? (rawSpreadId as OracleSpreadId)
    : 'three-cards';

  const fixedCount = FIXED_SPREAD_COUNTS[spreadId];
  let cardCount =
    fixedCount ??
    (typeof obj.cardCount === 'number' && Number.isFinite(obj.cardCount)
      ? Math.round(obj.cardCount)
      : 3);
  cardCount = Math.max(1, Math.min(10, cardCount));

  const deckRecommendation: 'all' | 'major' = obj.deckRecommendation === 'major' ? 'major' : 'all';

  const spreadName =
    typeof obj.spreadName === 'string' && obj.spreadName.trim()
      ? obj.spreadName.trim().slice(0, 64)
      : `Tiragem (${cardCount} cartas)`;

  const rationale =
    typeof obj.rationale === 'string' && obj.rationale.trim()
      ? obj.rationale.trim().slice(0, 480)
      : fallback.rationale;

  const rawPositions = Array.isArray(obj.positions) ? obj.positions : [];
  const positions: OracleSpreadPosition[] = [];

  for (let i = 0; i < cardCount; i++) {
    const entry = rawPositions[i];
    const entryObj =
      entry && typeof entry === 'object' && !Array.isArray(entry)
        ? (entry as Record<string, unknown>)
        : {};
    const label =
      typeof entryObj.label === 'string' && entryObj.label.trim()
        ? entryObj.label.trim().slice(0, 50)
        : `Posição ${i + 1}`;
    const hint =
      typeof entryObj.hint === 'string' && entryObj.hint.trim()
        ? entryObj.hint.trim().slice(0, 150)
        : 'Aspecto simbólico desta posição.';
    positions.push({ label, hint });
  }

  return {
    spreadId,
    spreadName,
    cardCount,
    deckRecommendation,
    rationale,
    positions,
    ...(typeof obj.provider === 'string' ? { provider: obj.provider } : {}),
  };
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignore JSON error parsing failure
  }
  return `Erro HTTP ${res.status} ao comunicar com o servidor do Cartomante.`;
}

export async function checkOracleHealth(apiBaseUrl: string): Promise<OracleHealthResponse> {
  const base = normalizeApiBaseUrl(apiBaseUrl);
  if (!base) {
    throw new Error('Informe a URL do Cloudflare Worker.');
  }
  const res = await fetch(`${base}/api/health`, { method: 'GET' });
  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  const data = (await res.json()) as OracleHealthResponse;
  if (!data?.ok) {
    throw new Error('Servidor respondeu, mas não confirmou status saudável.');
  }
  return data;
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { name?: unknown }).name === 'AbortError';
}

export async function requestSpreadPlan(
  apiBaseUrl: string,
  params: { question: string; allowReversals: boolean },
  options?: { signal?: AbortSignal },
): Promise<OracleSpreadPlan> {
  const base = normalizeApiBaseUrl(apiBaseUrl);
  const res = await fetch(`${base}/api/plan-spread`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: options?.signal,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  const raw = (await res.json()) as unknown;
  return normalizeSpreadPlan(raw);
}

export async function requestInterpretation(
  apiBaseUrl: string,
  payload: {
    question: string;
    spreadName: string;
    rationale: string;
    cards: OracleCardInput[];
    bottomCard: { name: string; isReversed: boolean } | null;
  },
  options?: { signal?: AbortSignal },
): Promise<OracleInterpretResponse> {
  const base = normalizeApiBaseUrl(apiBaseUrl);
  const res = await fetch(`${base}/api/interpret`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: options?.signal,
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  const data = (await res.json()) as OracleInterpretResponse;
  if (!data?.reading || typeof data.reading !== 'string') {
    throw new Error('A IA retornou uma interpretação vazia.');
  }
  return data;
}

export function formatOracleConsultationText(params: {
  question: string;
  plan: OracleSpreadPlan;
  drawnCards: DrawnCard[];
  bottomCard: DrawnCard | null;
  reading: string;
}): string {
  const lines: string[] = [];
  lines.push('*FreeTarot — Cartomante IA*');
  lines.push(`*Pergunta:* ${params.question.trim()}`);
  lines.push(`*Tiragem:* ${params.plan.spreadName} (${params.drawnCards.length} cartas)`);
  lines.push(`_${params.plan.rationale}_`);
  lines.push('');
  lines.push('*Cartas Sorteadas:*');

  for (const item of params.drawnCards) {
    const rev = item.isReversed ? ' (Invertida)' : '';
    lines.push(`• ${item.positionLabel}: ${item.card.name}${rev}`);
  }

  if (params.bottomCard) {
    const rev = params.bottomCard.isReversed ? ' (Invertida)' : '';
    lines.push(`• Fundo do Maço: ${params.bottomCard.card.name}${rev}`);
  }

  lines.push('');
  lines.push('*Interpretação:*');
  lines.push(params.reading.trim());

  return lines.join('\n');
}
