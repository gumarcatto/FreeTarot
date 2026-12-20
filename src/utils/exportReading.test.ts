import { describe, expect, it } from 'vitest';
import { TAROT_BY_ID } from '../data/tarotDeck';
import { computeExportGrid, formatReadingText, type ReadingExportPayload } from './exportReading';

describe('exportReading', () => {
  const basePayload: ReadingExportPayload = {
    spreadTitle: 'Três Cartas',
    deckModeLabel: 'Completo (78) · Com Invertidas',
    significator: null,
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
      {
        card: TAROT_BY_ID.get(19)!,
        isReversed: false,
        isRevealed: false,
        positionIndex: 2,
        positionLabel: 'Futuro',
      },
    ],
    clarifiers: [],
    bottomCard: null,
  };

  it('formata tiragem básica sem pergunta com cartas reveladas, invertida e fechada', () => {
    const text = formatReadingText(basePayload);

    expect(text).toContain('*FreeTarot — Três Cartas*');
    expect(text).toContain('Maço: Completo (78) · Com Invertidas');
    expect(text).not.toContain('Pergunta:');
    expect(text).toContain('• Passado: O Mago');
    expect(text).toContain('• Presente: A Roda da Fortuna (Invertida)');
    expect(text).toContain('• Futuro: [Carta ainda fechada]');
  });

  it('inclui pergunta aparada, significador, clarificadoras e fundo do maço quando presentes', () => {
    const text = formatReadingText({
      ...basePayload,
      question: '  Qual o próximo passo profissional?  ',
      significator: TAROT_BY_ID.get(0)!,
      clarifiers: [
        {
          card: TAROT_BY_ID.get(2)!,
          isReversed: true,
          isRevealed: true,
          positionIndex: 0,
          positionLabel: 'Clarificadora 1',
        },
      ],
      bottomCard: {
        card: TAROT_BY_ID.get(21)!,
        isReversed: false,
        isRevealed: true,
        positionIndex: -1,
        positionLabel: 'Fundo do Maço',
      },
    });

    expect(text).toContain('Pergunta: Qual o próximo passo profissional?');
    expect(text).toContain('Significador: O Louco');
    expect(text).toContain('*Clarificadoras:*');
    expect(text).toContain('• Clarificadora 1: A Sacerdotisa (Invertida)');
    expect(text).toContain('*Fundo do Maço:* O Mundo');
  });

  it('omite linha de pergunta quando question contém apenas espaços', () => {
    const text = formatReadingText({
      ...basePayload,
      question: '   ',
    });

    expect(text).not.toContain('Pergunta:');
  });

  it('permite override do resumo via customSummaryText seguindo a precedência do ExportModal', () => {
    const payload: ReadingExportPayload = {
      ...basePayload,
      customSummaryText: 'Resumo customizado do Cartomante IA',
    };

    const resolved = payload.customSummaryText ?? formatReadingText(payload);
    expect(resolved).toBe('Resumo customizado do Cartomante IA');

    const fallback = basePayload.customSummaryText ?? formatReadingText(basePayload);
    expect(fallback).toContain('*FreeTarot — Três Cartas*');
  });

  it('computeExportGrid calcula colunas/linhas equilibradas e rejeita lista vazia', () => {
    expect(() => computeExportGrid(0)).toThrow('Nenhuma carta na mesa para exportar.');
    expect(() => computeExportGrid(-2)).toThrow('Nenhuma carta na mesa para exportar.');

    expect(computeExportGrid(1)).toEqual({ cols: 1, rows: 1 });
    expect(computeExportGrid(2)).toEqual({ cols: 2, rows: 1 });
    expect(computeExportGrid(3)).toEqual({ cols: 3, rows: 1 });
    expect(computeExportGrid(4)).toEqual({ cols: 2, rows: 2 });
    expect(computeExportGrid(7)).toEqual({ cols: 3, rows: 3 });
    expect(computeExportGrid(10)).toEqual({ cols: 3, rows: 4 });
    expect(computeExportGrid(13)).toEqual({ cols: 4, rows: 4 });
  });
});
