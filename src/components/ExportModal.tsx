import { useState } from 'react';
import { useModalBehavior } from '../hooks/useModalBehavior';
import {
  formatReadingText,
  renderSpreadToPngBlob,
  type ReadingExportPayload,
} from '../utils/exportReading';
import { CloseIcon } from './Icons';

interface ExportModalProps {
  payload: ReadingExportPayload;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function ExportModal({ payload, onNotify, onClose }: ExportModalProps) {
  useModalBehavior(onClose);
  const [isRendering, setIsRendering] = useState(false);
  const textSummary = payload.customSummaryText ?? formatReadingText(payload);

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(textSummary);
      onNotify('Resumo copiado para a área de transferência');
    } catch {
      onNotify('Não foi possível copiar automaticamente');
    }
  };

  const handleExportPng = async () => {
    setIsRendering(true);
    try {
      const blob = await renderSpreadToPngBlob(payload);
      const file = new File([blob], 'freetarot-tiragem.png', { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] }) &&
        typeof navigator.share === 'function'
      ) {
        try {
          await navigator.share({
            title: `FreeTarot — ${payload.spreadTitle}`,
            files: [file],
          });
          onNotify('Imagem compartilhada');
          return;
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
        }
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `freetarot-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      onNotify('Imagem PNG gerada e baixada');
    } catch {
      onNotify('Erro ao gerar imagem da mesa');
    } finally {
      setIsRendering(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Exportar tiragem atual"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-header-text">
            <h3 className="modal-title">Exportar Mesa Atual</h3>
            <span className="modal-subtitle">
              Gerado apenas em memória · Nenhum dado é salvo no aparelho
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        <div className="export-preview-text">{textSummary}</div>

        <div className="table-actions">
          <button type="button" className="action-btn" onClick={handleCopyText}>
            Copiar Texto
          </button>
          <button
            type="button"
            className="action-btn primary"
            disabled={isRendering}
            onClick={handleExportPng}
          >
            {isRendering ? 'Gerando PNG…' : 'Compartilhar / Baixar PNG'}
          </button>
        </div>
      </div>
    </div>
  );
}
