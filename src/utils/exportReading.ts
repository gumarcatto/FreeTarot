import type { TarotCardData } from '../data/tarotDeck';
import type { DrawnCard } from '../engine/physicalDeck';

export interface ReadingExportPayload {
  spreadTitle: string;
  deckModeLabel: string;
  significator: TarotCardData | null;
  drawnCards: DrawnCard[];
  clarifiers: DrawnCard[];
  bottomCard: DrawnCard | null;
  question?: string;
  customSummaryText?: string;
}

export function formatReadingText(payload: ReadingExportPayload): string {
  const now = new Date();
  const dateStr = now.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const lines: string[] = [];
  lines.push(`*FreeTarot — ${payload.spreadTitle}*`);
  lines.push(`Data: ${dateStr} · Maço: ${payload.deckModeLabel}`);

  if (payload.question?.trim()) {
    lines.push(`Pergunta: ${payload.question.trim()}`);
  }

  if (payload.significator) {
    lines.push(`Significador: ${payload.significator.name} (${payload.significator.numeral})`);
  }

  lines.push('');
  lines.push('*Cartas Tiradas:*');

  for (const item of payload.drawnCards) {
    const orientation = item.isReversed ? ' (Invertida)' : '';
    const cardName = item.isRevealed ? `${item.card.name}${orientation}` : '[Carta ainda fechada]';
    lines.push(`• ${item.positionLabel}: ${cardName}`);
  }

  if (payload.clarifiers.length > 0) {
    lines.push('');
    lines.push('*Clarificadoras:*');
    for (const clar of payload.clarifiers) {
      const orientation = clar.isReversed ? ' (Invertida)' : '';
      const cardName = clar.isRevealed ? `${clar.card.name}${orientation}` : '[Carta fechada]';
      lines.push(`• ${clar.positionLabel}: ${cardName}`);
    }
  }

  if (payload.bottomCard) {
    const orientation = payload.bottomCard.isReversed ? ' (Invertida)' : '';
    lines.push('');
    lines.push(`*Fundo do Maço:* ${payload.bottomCard.card.name}${orientation}`);
  }

  return lines.join('\n');
}

function loadSingleImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) resolve(img);
      else reject(new Error(`Zero-byte image: ${src}`));
    };
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  try {
    return await loadSingleImage(src);
  } catch {
    const clean = src.replace(/^\.\//, '').replace(/^\//, '');
    const fallbackUrl = `https://cdn.jsdelivr.net/gh/gumarcatto/FreeTarot@main/public/${clean}`;
    return await loadSingleImage(fallbackUrl);
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let truncated = text;
  while (truncated.length > 3 && ctx.measureText(`${truncated}…`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return `${truncated}…`;
}

export function computeExportGrid(count: number): { cols: number; rows: number } {
  if (count <= 0) {
    throw new Error('Nenhuma carta na mesa para exportar.');
  }
  const cols = count === 1 ? 1 : count === 2 || count === 4 ? 2 : count > 10 ? 4 : 3;
  const rows = Math.ceil(count / cols);
  return { cols, rows };
}

/**
 * Renders the current ephemeral table into an editorial PNG Blob in memory.
 */
export async function renderSpreadToPngBlob(payload: ReadingExportPayload): Promise<Blob> {
  const allEntries: Array<{ item: DrawnCard; isClarifier?: boolean }> = [
    ...payload.drawnCards.map((item) => ({ item })),
    ...payload.clarifiers.map((item) => ({ item, isClarifier: true })),
  ];

  const { cols, rows } = computeExportGrid(allEntries.length);

  const cardW = 240;
  const cardH = 412;
  const gapX = 36;
  const gapY = 74;
  const padX = 56;
  const trimmedQuestion = payload.question?.trim() ?? '';
  const hasQuestion = trimmedQuestion.length > 0;
  const headerH = 140 + (hasQuestion ? 42 : 0) + (payload.significator ? 50 : 0);
  const footerH = payload.bottomCard ? 120 : 80;

  const canvasW = Math.max(760, padX * 2 + cols * cardW + (cols - 1) * gapX);
  const canvasH = headerH + rows * cardH + (rows - 1) * gapY + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível neste dispositivo.');

  // Background
  ctx.fillStyle = '#0c0b0e';
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle editorial border
  ctx.strokeStyle = 'rgba(201, 168, 106, 0.35)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 18, 18, canvasW - 36, canvasH - 36, 16);
  ctx.stroke();

  // Header
  const maxHeaderW = canvasW - padX * 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9a86a';
  ctx.font = '600 34px Georgia, "Times New Roman", serif';
  ctx.fillText(truncateText(ctx, payload.spreadTitle, maxHeaderW), canvasW / 2, 72);

  const nowStr = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  ctx.fillStyle = '#9a9387';
  ctx.font = '400 18px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    truncateText(ctx, `${nowStr} · ${payload.deckModeLabel}`, maxHeaderW),
    canvasW / 2,
    106,
  );

  let metaY = 144;
  if (hasQuestion) {
    ctx.fillStyle = '#e5dccb';
    ctx.font = 'italic 400 18px Georgia, "Times New Roman", serif';
    ctx.fillText(truncateText(ctx, `"${trimmedQuestion}"`, maxHeaderW), canvasW / 2, metaY);
    metaY += 36;
  }

  if (payload.significator) {
    ctx.fillStyle = '#d9cfbe';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      truncateText(ctx, `Significador: ${payload.significator.name}`, maxHeaderW),
      canvasW / 2,
      metaY,
    );
  }

  // Load images in parallel
  const loadedImages = await Promise.all(
    allEntries.map(async ({ item }) => {
      const src = item.isRevealed ? item.card.image : './cards/card-back.svg';
      try {
        return await loadImage(src);
      } catch {
        return null;
      }
    }),
  );

  // Draw Grid
  const gridTotalW = cols * cardW + (cols - 1) * gapX;
  const startX = (canvasW - gridTotalW) / 2;

  allEntries.forEach(({ item }, index) => {
    const r = Math.floor(index / cols);
    const c = index % cols;
    const x = startX + c * (cardW + gapX);
    const y = headerH + r * (cardH + gapY);

    // Position Label
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9a86a';
    ctx.font = '600 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(truncateText(ctx, item.positionLabel.toUpperCase(), cardW + 20), x + cardW / 2, y - 12);

    // Card frame
    ctx.save();
    drawRoundedRect(ctx, x, y, cardW, cardH, 10);
    ctx.clip();

    const img = loadedImages[index];
    if (img) {
      ctx.save();
      ctx.translate(x + cardW / 2, y + cardH / 2);
      if (item.isRevealed && item.isReversed) {
        ctx.rotate(Math.PI);
      }
      ctx.drawImage(img, -cardW / 2, -cardH / 2, cardW, cardH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#141218';
      ctx.fillRect(x, y, cardW, cardH);
    }
    ctx.restore();

    // Gold border around card
    ctx.strokeStyle = 'rgba(201, 168, 106, 0.55)';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, x, y, cardW, cardH, 10);
    ctx.stroke();

    // Card title underneath
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0ebe1';
    ctx.font = '500 17px Georgia, "Times New Roman", serif';
    const title = item.isRevealed
      ? `${item.card.name}${item.isReversed ? ' (Inv.)' : ''}`
      : 'Carta Fechada';
    ctx.fillText(truncateText(ctx, title, cardW + 24), x + cardW / 2, y + cardH + 26);
  });

  // Footer
  if (payload.bottomCard) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9a9387';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    const bottomText = `Fundo do Maço: ${payload.bottomCard.card.name}${
      payload.bottomCard.isReversed ? ' (Invertida)' : ''
    }`;
    ctx.fillText(truncateText(ctx, bottomText, maxHeaderW), canvasW / 2, canvasH - 58);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(201, 168, 106, 0.55)';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('FreeTarot · Rider-Waite-Smith 1909', canvasW / 2, canvasH - 28);

  return await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Falha ao gerar imagem PNG.'));
    }, 'image/png');
  });
}
