import { useEffect, useRef, useState } from 'react';
import { vibrateDraw, vibrateShuffleTick } from '../utils/haptics';
import { playCardSound } from '../utils/sound';

interface ShuffleButtonProps {
  disabled?: boolean;
  soundEnabled: boolean;
  cardCountLabel: string;
  showDeckPreview?: boolean;
  onQuickDraw: () => void;
  onHoldCycle: (entropySample: number) => void;
  onHoldComplete: (finalEntropy: number) => void;
}

export function ShuffleButton({
  disabled = false,
  soundEnabled,
  cardCountLabel,
  showDeckPreview = true,
  onQuickDraw,
  onHoldCycle,
  onHoldComplete,
}: ShuffleButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [cyclesDone, setCyclesDone] = useState(0);

  const pressStartRef = useRef<number>(0);
  const holdModeRef = useRef<boolean>(false);
  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const entropyAccRef = useRef<number>(0);

  const cleanupTimers = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => cleanupTimers, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pressStartRef.current = performance.now();
    holdModeRef.current = false;
    entropyAccRef.current = e.clientX * 13.37 + e.clientY * 7.91 + Date.now();
    setCyclesDone(0);

    timerRef.current = window.setTimeout(() => {
      holdModeRef.current = true;
      setIsHolding(true);
      vibrateShuffleTick();
      playCardSound(soundEnabled, 'shuffle');
      onHoldCycle(entropyAccRef.current);
      setCyclesDone(1);

      intervalRef.current = window.setInterval(() => {
        entropyAccRef.current += performance.now() * 1.13;
        vibrateShuffleTick();
        playCardSound(soundEnabled, 'shuffle');
        onHoldCycle(entropyAccRef.current);
        setCyclesDone((c) => c + 1);
      }, 210);
    }, 220);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isHolding) return;
    entropyAccRef.current += e.clientX * 0.37 + e.clientY * 0.53;
  };

  const finishInteraction = () => {
    if (pressStartRef.current === 0) return;
    cleanupTimers();
    const wasHold = holdModeRef.current;
    const finalEntropy = entropyAccRef.current + (performance.now() - pressStartRef.current);
    pressStartRef.current = 0;
    holdModeRef.current = false;
    setIsHolding(false);

    vibrateDraw();
    playCardSound(soundEnabled, 'flip');

    if (wasHold) {
      onHoldComplete(finalEntropy);
    } else {
      onQuickDraw();
    }
  };

  const handlePointerCancel = () => {
    cleanupTimers();
    pressStartRef.current = 0;
    holdModeRef.current = false;
    setIsHolding(false);
  };

  const progressPct = Math.min(100, cyclesDone * 18);

  return (
    <div className="shuffle-cta-wrap">
      {showDeckPreview && !isHolding && (
        <div className="deck-stack-preview" aria-hidden="true">
          <div className="deck-preview-card deck-preview-card--back-left">
            <img src="./cards/card-back.svg" alt="" draggable={false} />
          </div>
          <div className="deck-preview-card deck-preview-card--back-right">
            <img src="./cards/card-back.svg" alt="" draggable={false} />
          </div>
          <div className="deck-preview-card deck-preview-card--front">
            <img src="./cards/card-back.svg" alt="" draggable={false} />
          </div>
        </div>
      )}

      {isHolding && (
        <div className="shuffle-stage" aria-live="polite">
          <div className="mini-packet left">
            <img src="./cards/card-back.svg" alt="" />
          </div>
          <span className="shuffle-stage-label">
            Embaralhando o maço ({cyclesDone} cortes)… solte para tirar
          </span>
          <div className="mini-packet right">
            <img src="./cards/card-back.svg" alt="" />
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={disabled}
        className={`shuffle-btn${isHolding ? ' shuffling' : ''}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishInteraction}
        onPointerCancel={handlePointerCancel}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!disabled) {
              vibrateDraw();
              playCardSound(soundEnabled, 'flip');
              onQuickDraw();
            }
          }
        }}
      >
        <span className="shuffle-btn-main">
          {isHolding ? 'Solte para Tirar as Cartas' : `Embaralhar & Tirar · ${cardCountLabel}`}
        </span>
        <span className="shuffle-btn-hint">
          {isHolding
            ? 'Misturando pilha física com entropia do toque'
            : 'Toque rápido para tirar agora · Segure para embaralhar'}
        </span>
        {isHolding && (
          <span className="shuffle-progress-bar" style={{ width: `${progressPct}%` }} />
        )}
      </button>
    </div>
  );
}
