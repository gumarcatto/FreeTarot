export interface Env {
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  ALLOWED_ORIGINS?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

interface SpreadPositionInput {
  label?: string;
  hint?: string;
}

interface PlanSpreadRequest {
  question?: string;
  allowReversals?: boolean;
}

interface InterpretCardInput {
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

interface InterpretRequest {
  question?: string;
  spreadName?: string;
  rationale?: string;
  cards?: InterpretCardInput[];
  bottomCard?: {
    name: string;
    isReversed: boolean;
  } | null;
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const ipBuckets = new Map<string, RateBucket>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (ipBuckets.size > 2000) {
    for (const [key, bucket] of ipBuckets.entries()) {
      if (bucket.resetAt <= now) ipBuckets.delete(key);
    }
  }

  const existing = ipBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    ipBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= RATE_MAX_REQUESTS) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function resolveCorsOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return '*';
  const raw = env.ALLOWED_ORIGINS || 'https://gumarcatto.github.io,http://localhost:5173,http://localhost:4173';
  const allowed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowed.includes('*')) return '*';
  if (allowed.includes(origin)) return origin;
  return null;
}

function corsHeaders(allowedOrigin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': allowedOrigin ?? 'https://gumarcatto.github.io',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  allowedOrigin: string | null,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(allowedOrigin),
      ...extraHeaders,
    },
  });
}

async function callGemini(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
): Promise<{ text: string; provider: string }> {
  const models = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
  const payload: Record<string, unknown> = {
    system_instruction: {
      parts: [{ text: systemPrompt }],
    },
    contents: [
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ],
    generationConfig: {
      temperature: jsonMode ? 0.45 : 0.75,
      maxOutputTokens: jsonMode ? 1500 : 6144,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  let lastError = 'No Gemini model attempted.';
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(jsonMode ? 15000 : 28000),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        lastError = `${model} HTTP ${res.status}: ${errText.slice(0, 200)}`;
        continue;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };

      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!text) {
        lastError = `${model} returned empty text.`;
        continue;
      }

      return { text, provider: model };
    } catch (err) {
      lastError = `${model} error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  throw new Error(`Gemini error: ${lastError}`);
}

async function callGroq(
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
): Promise<{ text: string; provider: string }> {
  const payload: Record<string, unknown> = {
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: jsonMode ? 0.45 : 0.75,
    max_tokens: jsonMode ? 1500 : 4096,
    ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
  };

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(jsonMode ? 15000 : 28000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) {
    throw new Error('Groq returned empty text.');
  }

  return { text, provider: 'groq-llama-3.3-70b' };
}

async function generateWithFallback(
  env: Env,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
): Promise<{ text: string; provider: string }> {
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const groqKey = env.GROQ_API_KEY?.trim();

  if (!geminiKey && !groqKey) {
    throw new Error('Nenhuma chave de IA configurada no Worker (GEMINI_API_KEY ou GROQ_API_KEY).');
  }

  const errors: string[] = [];

  if (geminiKey) {
    try {
      return await callGemini(geminiKey, systemPrompt, userPrompt, jsonMode);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  if (groqKey) {
    try {
      return await callGroq(groqKey, systemPrompt, userPrompt, jsonMode);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  throw new Error(`Provedores de IA indisponíveis no momento: ${errors.join(' | ')}`);
}

const VALID_SPREAD_IDS = new Set([
  'free',
  'three-cards',
  'peladan',
  'aphrodite',
  'horseshoe',
  'celtic-cross',
]);

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildFallbackPlan(question: string) {
  return {
    spreadId: 'three-cards',
    spreadName: 'Três Cartas',
    cardCount: 3,
    deckRecommendation: 'all',
    rationale: `Para responder com clareza à sua questão ("${question.slice(0, 90)}"), uma tiragem de 3 cartas equilibra contexto atual, ponto de atenção e tendência imediata.`,
    positions: [
      { label: 'Contexto / Base', hint: 'O que sustenta ou originou a situação.' },
      { label: 'Momento Atual', hint: 'O núcleo vivo da questão agora.' },
      { label: 'Tendência / Conselho', hint: 'Desdobramento provável e postura recomendada.' },
    ],
  };
}

function sanitizePlan(rawObj: Record<string, unknown> | null, question: string) {
  if (!rawObj) return buildFallbackPlan(question);

  const spreadIdRaw = typeof rawObj.spreadId === 'string' ? rawObj.spreadId.trim() : 'three-cards';
  const spreadId = VALID_SPREAD_IDS.has(spreadIdRaw) ? spreadIdRaw : 'three-cards';

  const fixedCountMap: Record<string, number> = {
    'three-cards': 3,
    peladan: 5,
    aphrodite: 7,
    horseshoe: 7,
    'celtic-cross': 10,
  };

  let cardCount =
    fixedCountMap[spreadId] ??
    (typeof rawObj.cardCount === 'number' && Number.isFinite(rawObj.cardCount)
      ? Math.round(rawObj.cardCount)
      : 3);
  cardCount = Math.max(1, Math.min(10, cardCount));

  const deckRecommendation = rawObj.deckRecommendation === 'major' ? 'major' : 'all';

  const spreadName =
    typeof rawObj.spreadName === 'string' && rawObj.spreadName.trim()
      ? rawObj.spreadName.trim().slice(0, 60)
      : `Tiragem (${cardCount} cartas)`;

  const rationale =
    typeof rawObj.rationale === 'string' && rawObj.rationale.trim()
      ? rawObj.rationale.trim().slice(0, 420)
      : 'Tiragem escolhida para equilibrar clareza prática e profundidade simbólica diante da pergunta.';

  const rawPositions = Array.isArray(rawObj.positions) ? rawObj.positions : [];
  const positions: Array<{ label: string; hint: string }> = [];

  for (let i = 0; i < cardCount; i++) {
    const entry = rawPositions[i] as SpreadPositionInput | undefined;
    const label =
      typeof entry?.label === 'string' && entry.label.trim()
        ? entry.label.trim().slice(0, 48)
        : `Posição ${i + 1}`;
    const hint =
      typeof entry?.hint === 'string' && entry.hint.trim()
        ? entry.hint.trim().slice(0, 140)
        : 'Aspecto simbólico desta casa na tiragem.';
    positions.push({ label, hint });
  }

  return {
    spreadId,
    spreadName,
    cardCount,
    deckRecommendation,
    rationale,
    positions,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const allowedOrigin = resolveCorsOrigin(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(allowedOrigin),
      });
    }

    if (allowedOrigin === null) {
      return new Response(JSON.stringify({ error: 'Origem não autorizada.' }), {
        status: 403,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          Vary: 'Origin',
        },
      });
    }

    const url = new URL(request.url);

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          providers: {
            gemini: Boolean(env.GEMINI_API_KEY?.trim()),
            groq: Boolean(env.GROQ_API_KEY?.trim()),
          },
        },
        200,
        allowedOrigin,
      );
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'Rota ou método não suportado.' }, 405, allowedOrigin);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      return jsonResponse(
        { error: 'Limite temporário de consultas atingido. Aguarde alguns minutos.' },
        429,
        allowedOrigin,
        { 'Retry-After': String(rate.retryAfterSec) },
      );
    }

    if (url.pathname === '/api/plan-spread') {
      let body: PlanSpreadRequest;
      try {
        body = (await request.json()) as PlanSpreadRequest;
      } catch {
        return jsonResponse({ error: 'JSON inválido.' }, 400, allowedOrigin);
      }

      const question = typeof body.question === 'string' ? body.question.trim() : '';
      if (!question || question.length < 3) {
        return jsonResponse({ error: 'Digite uma pergunta com pelo menos 3 caracteres.' }, 400, allowedOrigin);
      }
      if (question.length > 600) {
        return jsonResponse({ error: 'A pergunta deve ter no máximo 600 caracteres.' }, 400, allowedOrigin);
      }

      const systemPrompt = [
        'Você é um cartomante experiente usando o baralho Rider-Waite-Smith (78 cartas).',
        'Sua tarefa agora é APENAS decidir o método de tiragem e quantas cartas tirar para a pergunta feita.',
        'Use português brasileiro simples, claro e natural do dia a dia nos campos "rationale" e "positions" (sem palavras difíceis ou termos esotéricos rebuscados).',
        'Responda ESTRITAMENTE com um objeto JSON válido (sem texto antes ou depois) no formato:',
        '{',
        '  "spreadId": "free" | "three-cards" | "peladan" | "aphrodite" | "horseshoe" | "celtic-cross",',
        '  "spreadName": string,',
        '  "cardCount": number (1 a 10),',
        '  "deckRecommendation": "all" | "major",',
        '  "rationale": string (em português simples, 1 a 2 frases curtas explicando por que essa tiragem combina com a pergunta),',
        '  "positions": [{ "label": string, "hint": string }] (exatamente cardCount itens em português simples)',
        '}',
        'Regras:',
        '- Perguntas simples, diretas ou conselho do dia: 1 a 3 cartas ("free" com 1 ou "three-cards" com 3).',
        '- Decisões práticas, dilemas ou prós/contras: "peladan" (5 cartas).',
        '- Relacionamentos/amor entre duas pessoas: "aphrodite" (7 cartas).',
        '- Evolução prática de trabalho/projetos: "horseshoe" (7 cartas).',
        '- Questões profundas, complexas ou panorâmicas: "celtic-cross" (10 cartas).',
      ].join('\n');

      const userPrompt = [
        `Pergunta feita: "${question}"`,
        `Cartas invertidas habilitadas na mesa: ${body.allowReversals ? 'Sim' : 'Não'}`,
      ].join('\n');

      try {
        const ai = await generateWithFallback(env, systemPrompt, userPrompt, true);
        const parsed = extractJsonObject(ai.text);
        const plan = sanitizePlan(parsed, question);
        return jsonResponse({ ...plan, provider: ai.provider }, 200, allowedOrigin);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'Erro ao planejar tiragem com a IA.' },
          502,
          allowedOrigin,
        );
      }
    }

    if (url.pathname === '/api/interpret') {
      let body: InterpretRequest;
      try {
        body = (await request.json()) as InterpretRequest;
      } catch {
        return jsonResponse({ error: 'JSON inválido.' }, 400, allowedOrigin);
      }

      const question = typeof body.question === 'string' ? body.question.trim() : '';
      const cards = Array.isArray(body.cards) ? body.cards : [];
      if (!question || cards.length === 0 || cards.length > 15) {
        return jsonResponse({ error: 'Dados insuficientes para interpretação.' }, 400, allowedOrigin);
      }

      const systemPrompt = [
        'Você é um cartomante experiente de Tarot Rider-Waite-Smith conversando de forma sincera, próxima e direta com quem fez a pergunta.',
        'LINGUAGEM SIMPLES (obrigatório): escreva em português brasileiro comum do dia a dia, como numa conversa clara frente a frente. Proibido usar palavras difíceis, jargão esotérico ou texto de autoajuda genérico (evite termos como "transmutação", "arquétipo", "manifestação plena", "alinhamento energético", "sinergia", "estagnação"). Traduza o significado das cartas para situações reais e fáceis de entender — nunca copie o texto formal da "Base tradicional".',
        'SEM FUGIR DA PERGUNTA (obrigatório): responda diretamente à pergunta logo na primeira frase, com base no que as cartas realmente mostram. Se for uma pergunta de sim/não, dúvida ou escolha (ex.: "vai dar certo?", "ele sente X?", "devo escolher A ou B?"), diga com clareza para qual lado as cartas pendem (ex.: "As cartas apontam para **sim**...", "No momento, as cartas dizem **não**...", "Ainda não é a hora...", "A opção A está mais favorável...") e explique o motivo concreto. Proibido ficar em cima do muro com frases evasivas como "tudo depende da sua energia", "só você pode saber" ou "o futuro está em aberto".',
        'Limite de segurança: apenas não dê diagnósticos médicos nem pareceres jurídicos; em todos os outros assuntos (amor, trabalho, dinheiro, escolhas), seja claro e objetivo no que as cartas indicam.',
        `OBRIGATÓRIO: Esta tiragem possui exatamente ${cards.length} cartas. Na seção "## O que cada carta diz", você DEVE interpretar TODAS as ${cards.length} cartas, uma por uma, em ordem (de 1 até ${cards.length}), sem pular, agrupar ou omitir nenhuma carta.`,
        'Escreva de 1 a 2 frases simples, diretas e conectadas à pergunta para cada carta, comente o Fundo do Maço quando presente em linguagem simples e termine obrigatoriamente com "## O que fazer agora".',
        'Use exatamente estas 3 seções em Markdown simples:',
        '## Resposta Direta',
        '(2 a 3 frases curtas respondendo direto à pergunta logo na primeira frase, sem rodeios)',
        '## O que cada carta diz',
        `(tópicos numerados para TODAS as ${cards.length} cartas: \`- **1. Posição — Carta**: explicação simples ligada à pergunta\`)`,
        '## O que fazer agora',
        '(conselho prático, pé no chão e fácil de aplicar em 1 parágrafo curto)',
      ].join('\n');

      const cardsLines = cards.map((c, idx) => {
        const rev = c.isReversed ? 'INVERTIDA' : 'Em pé (Normal)';
        const kw = Array.isArray(c.keywords) && c.keywords.length > 0 ? ` | Ideias-chave: ${c.keywords.join(', ')}` : '';
        return `${idx + 1}. [${c.positionLabel}] (${c.positionHint || ''}) -> ${c.name} (${rev})${kw}${
          c.meaning ? ` | Referência: ${c.meaning}` : ''
        }`;
      });

      const bottomLine = body.bottomCard
        ? `Fundo do Maço (o que está por trás da situação): ${body.bottomCard.name} (${
            body.bottomCard.isReversed ? 'Invertida' : 'Em pé'
          })`
        : '';

      const userPrompt = [
        `Pergunta feita: "${question}"`,
        `Tiragem usada: ${body.spreadName || 'Tiragem Personalizada'}`,
        body.rationale ? `Motivo da tiragem: ${body.rationale}` : '',
        '',
        'Cartas que saíram na mesa:',
        ...cardsLines,
        bottomLine,
      ]
        .filter(Boolean)
        .join('\n');

      try {
        const ai = await generateWithFallback(env, systemPrompt, userPrompt, false);
        return jsonResponse({ reading: ai.text, provider: ai.provider }, 200, allowedOrigin);
      } catch (err) {
        return jsonResponse(
          { error: err instanceof Error ? err.message : 'Erro ao gerar interpretação com a IA.' },
          502,
          allowedOrigin,
        );
      }
    }

    return jsonResponse({ error: 'Rota não encontrada.' }, 404, allowedOrigin);
  },
};
