import { useState } from 'react';
import type { PileId, PileOrder } from '../engine/physicalDeck';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { vibrateTap } from '../utils/haptics';
import { CloseIcon } from './Icons';

interface ThreePileCutModalProps {
  allowReversals: boolean;
  cardCount: number;
  canDrawNow: boolean;
  onApply: (order: PileOrder) => void;
  onCutAndDraw: (order: PileOrder) => void;
  onClose: () => void;
}

const PILES: readonly { id: PileId; label: string; hint: string }[] = [
  { id: 'A', label: 'Monte A', hint: 'Topo' },
  { id: 'B', label: 'Monte B', hint: 'Meio' },
  { id: 'C', label: 'Monte C', hint: 'Base' },
];

const ORDINALS = ['1º', '2º', '3º'] as const;

export function ThreePileCutModal({
  allowReversals,
  cardCount,
  canDrawNow,
  onApply,
  onCutAndDraw,
  onClose,
}: ThreePileCutModalProps) {
  useModalBehavior(onClose);
  const [order, setOrder] = useState<PileId[]>([]);

  const isComplete = order.length === 3;

  const handleTogglePile = (id: PileId) => {
    vibrateTap();
    setOrder((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleApply = () => {
    if (!isComplete) return;
    vibrateTap();
    onApply(order as unknown as PileOrder);
  };

  const handleCutAndDraw = () => {
    if (!isComplete || !canDrawNow) return;
    vibrateTap();
    onCutAndDraw(order as unknown as PileOrder);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Corte Manual em 3 Montes"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div className="modal-header-text">
            <h3 className="modal-title">Corte em 3 Montes</h3>
            <span className="modal-subtitle">
              {cardCount} cartas divididas em 3 montes · Toque na ordem para reagrupar
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Fechar">
            <CloseIcon width={16} height={16} />
          </button>
        </div>

        <p className="cut-helper-text">
          {allowReversals
            ? 'Cada monte escolhido pode girar 180° em bloco ao ser reagrupado.'
            : 'Invertidas desativadas: todas as cartas permanecem em pé.'}
        </p>

        <div className="piles-grid" role="group" aria-label="Escolha a ordem dos três montes">
          {PILES.map((pile) => {
            const pickIndex = order.indexOf(pile.id);
            const isSelected = pickIndex !== -1;
            return (
              <button
                key={pile.id}
                type="button"
                className={`pile-btn${isSelected ? ' selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => handleTogglePile(pile.id)}
              >
                <div className="pile-stack-visual">
                  <img src="./cards/card-back.svg" alt="" draggable={false} />
                  {isSelected && (
                    <span className="pile-order-badge" aria-label={`${ORDINALS[pickIndex]} lugar`}>
                      {ORDINALS[pickIndex]}
                    </span>
                  )}
                </div>
                <span className="pile-label">{pile.label}</span>
                <span className="pile-hint">{pile.hint}</span>
              </button>
            );
          })}
        </div>

        <div className="cut-order-bar">
          <span className="cut-order-preview">
            {order.length === 0 ? 'Ordem: toque nos 3 montes' : `Ordem: ${order.join(' → ')}`}
          </span>
          <button
            type="button"
            className="text-link-btn"
            disabled={order.length === 0}
            onClick={() => {
              vibrateTap();
              setOrder([]);
            }}
          >
            Limpar
          </button>
        </div>

        <div className="table-actions">
          <button
            type="button"
            className="action-btn"
            disabled={!isComplete}
            onClick={handleApply}
          >
            Aplicar ao Maço
          </button>
          <button
            type="button"
            className="action-btn primary"
            disabled={!isComplete || !canDrawNow}
            onClick={handleCutAndDraw}
          >
            Cortar &amp; Tirar Agora
          </button>
        </div>
      </div>
    </div>
  );
}
