import { afterEach, describe, expect, it, vi } from 'vitest';
import { TAROT_BY_ID } from '../data/tarotDeck';
import {
  formatOracleConsultationText,
  isAbortError,
  normalizeSpreadPlan,
  requestInterpretation,
  requestSpreadPlan,
  type OracleSpreadPlan,
} from './oracleClient';

describe('Oracle Client (Cartomante IA)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('normaliza plano válido mantendo método, quantidade e posições', () => {
    const plan = normalizeSpreadPlan({
      spreadId: 'peladan',
      spreadName: 'Cruz de Peladan',
      cardCount: 5,
      deckRecommendation: 'major',
      rationale: 'Questão envolve decisão estratégica com prós e contras claros.',
      positions: [
        { label: 'Favorável', hint: 'Forças a favor.' },
        { label: 'Obstáculo', hint: 'Ponto contrário.' },
        { label: 'Caminho', hint: 'Direção recomendada.' },
        { label: 'Desfecho', hint: 'Resultado provável.' },
        { label: 'Síntese', hint: 'Chave geral.' },
      ],
      provider: 'gemini-2.5-flash',
    });

    expect(plan.spreadId).toBe('peladan');
    expect(plan.cardCount).toBe(5);
    expect(plan.deckRecommendation).toBe('major');
    expect(plan.positions).toHaveLength(5);
    expect(plan.provider).toBe('gemini-2.5-flash');
  });

  it('aplica fallback seguro para 3 cartas quando o JSON retornado pela IA for inválido ou nulo', () => {
    const fromNull = normalizeSpreadPlan(null);
    expect(fromNull.spreadId).toBe('three-cards');
    expect(fromNull.cardCount).toBe(3);
    expect(fromNull.positions).toHaveLength(3);

    const fromBadTypes = normalizeSpreadPlan({
      spreadId: 'desconhecido',
      cardCount: 99,
      positions: 'nao-e-array',
    });
    expect(fromBadTypes.spreadId).toBe('three-cards');
    expect(fromBadTypes.cardCount).toBe(3);
    expect(fromBadTypes.positions).toHaveLength(3);
  });

  it('faz clamping em cardCount do modo free entre 1 e 10 e preenche posições faltantes', () => {
    const tooHigh = normalizeSpreadPlan({
      spreadId: 'free',
      cardCount: 42,
      positions: [{ label: 'Carta 1', hint: 'Abertura' }],
    });
    expect(tooHigh.spreadId).toBe('free');
    expect(tooHigh.cardCount).toBe(10);
    expect(tooHigh.positions).toHaveLength(10);
    expect(tooHigh.positions[0].label).toBe('Carta 1');
    expect(tooHigh.positions[9].label).toBe('Posição 10');

    const tooLow = normalizeSpreadPlan({
      spreadId: 'free',
      cardCount: -3,
    });
    expect(tooLow.cardCount).toBe(1);
    expect(tooLow.positions).toHaveLength(1);
  });

  it('formata texto da consulta com pergunta, cartas invertidas, fundo do maço e interpretação', () => {
    const plan: OracleSpreadPlan = {
      spreadId: 'three-cards',
      spreadName: 'Três Cartas',
      cardCount: 3,
      deckRecommendation: 'all',
      rationale: 'Leitura direta de contexto e tendência.',
      positions: [
        { label: 'Passado', hint: 'Base' },
        { label: 'Presente', hint: 'Agora' },
        { label: 'Futuro', hint: 'Rumo' },
      ],
    };

    const text = formatOracleConsultationText({
      question: 'Devo aceitar a nova proposta?',
      plan,
      drawnCards: [
        {
          card: TAROT_BY_ID.get(1)!,
          isReversed: false,
          isRevealed: true,
          positionIndex: 0,
          positionLabel: 'Passado',
        },
        {
          card: TAROT_BY_ID.get(10)!,
          isReversed: true,
          isRevealed: true,
          positionIndex: 1,
          positionLabel: 'Presente',
        },
      ],
      bottomCard: {
        card: TAROT_BY_ID.get(19)!,
        isReversed: false,
        isRevealed: true,
        positionIndex: -1,
        positionLabel: 'Fundo do Maço',
      },
      reading: '## Visão Geral\nMomento favorável com atenção aos detalhes.',
    });

    expect(text).toContain('FreeTarot — Cartomante IA');
    expect(text).toContain('Devo aceitar a nova proposta?');
    expect(text).toContain('O Mago');
    expect(text).toContain('A Roda da Fortuna (Invertida)');
    expect(text).toContain('Fundo do Maço: O Sol');
    expect(text).toContain('## Visão Geral');
  });

  it('identifica erros AbortError corretamente em isAbortError', () => {
    const abortErr = new DOMException('Aborted', 'AbortError');
    const plainAbortObj = { name: 'AbortError' };
    expect(isAbortError(abortErr)).toBe(true);
    expect(isAbortError(plainAbortObj)).toBe(true);
    expect(isAbortError(new Error('Network fail'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
    expect(isAbortError('AbortError')).toBe(false);
  });

  it('repassa AbortSignal ao fetch em requestSpreadPlan e requestInterpretation', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            spreadId: 'three-cards',
            spreadName: 'Três Cartas',
            cardCount: 3,
            deckRecommendation: 'all',
            rationale: 'Leitura objetiva.',
            positions: [
              { label: 'Passado', hint: 'Raiz' },
              { label: 'Presente', hint: 'Agora' },
              { label: 'Futuro', hint: 'Tendência' },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ reading: 'Interpretação mockada.', provider: 'gemini' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const controller = new AbortController();

    await requestSpreadPlan(
      'https://worker.example.com/',
      { question: 'Qual o conselho?', allowReversals: true },
      { signal: controller.signal },
    );

    expect(fetchSpy).toHaveBeenNthCalledWith(
      1,
      'https://worker.example.com/api/plan-spread',
      expect.objectContaining({
        method: 'POST',
        signal: controller.signal,
      }),
    );

    await requestInterpretation(
      'https://worker.example.com/',
      {
        question: 'Qual o conselho?',
        spreadName: 'Três Cartas',
        rationale: 'Leitura objetiva.',
        cards: [],
        bottomCard: null,
      },
      { signal: controller.signal },
    );

    expect(fetchSpy).toHaveBeenNthCalledWith(
      2,
      'https://worker.example.com/api/interpret',
      expect.objectContaining({
        method: 'POST',
        signal: controller.signal,
      }),
    );
  });
});
