import { useState } from 'react';
import { CLASSIC_SPREADS, type SpreadLayoutType } from '../data/spreads';
import { SUIT_LABELS, type SuitType, type TarotCardData } from '../data/tarotDeck';
import type { DeckArcanaFilter, DeckCompositionFilter } from '../engine/physicalDeck';

interface SetupPanelProps {
  mode: 'free' | 'classic';
  onModeChange: (mode: 'free' | 'classic') => void;
  freeCount: number;
  onFreeCountChange: (count: number) => void;
  classicSpreadId: SpreadLayoutType;
  onClassicSpreadChange: (id: SpreadLayoutType) => void;
  filter: DeckCompositionFilter;
  onFilterChange: (filter: DeckCompositionFilter) => void;
  allowReversals: boolean;
  onAllowReversalsChange: (val: boolean) => void;
  autoReveal: boolean;
  onAutoRevealChange: (val: boolean) => void;
  significator: TarotCardData | null;
  onOpenSignificatorPicker: () => void;
  onClearSignificator: () => void;
  eligibleCount: number;
}

const QUICK_COUNTS = [1, 3, 5, 7, 10];

export function SetupPanel({
  mode,
  onModeChange,
  freeCount,
  onFreeCountChange,
  classicSpreadId,
  onClassicSpreadChange,
  filter,
  onFilterChange,
  allowReversals,
  onAllowReversalsChange,
  autoReveal,
  onAutoRevealChange,
  significator,
  onOpenSignificatorPicker,
  onClearSignificator,
  eligibleCount,
}: SetupPanelProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const maxFreeCount = Math.min(15, Math.max(1, eligibleCount));
  const clampedFreeCount = Math.min(freeCount, maxFreeCount);

  const handleArcanaMode = (arcana: DeckArcanaFilter) => {
    // When switching to Major Arcana, suit filter resets to 'all'
    onFilterChange({
      arcana,
      suit: arcana === 'major' ? 'all' : filter.suit,
    });
  };

  const handleSuitFilter = (suit: 'all' | SuitType) => {
    onFilterChange({
      arcana: suit !== 'all' && filter.arcana === 'major' ? 'minor' : filter.arcana,
      suit,
    });
  };

  return (
    <section className="panel setup-panel" aria-label="Configuração da tiragem">
      {/* Modo de Tiragem: Livre vs Clássicos */}
      <div className="setup-section">
        <div className="section-header">
          <span className="section-label">Formato da Tiragem</span>
          <span className="section-meta">{eligibleCount} cartas disponíveis</span>
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn${mode === 'free' ? ' active' : ''}`}
            onClick={() => onModeChange('free')}
          >
            Quantidade Livre
          </button>
          <button
            type="button"
            className={`seg-btn${mode === 'classic' ? ' active' : ''}`}
            onClick={() => onModeChange('classic')}
          >
            Métodos Clássicos
          </button>
        </div>

        {mode === 'free' ? (
          <div className="setup-stack">
            <div className="count-row">
              {QUICK_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`chip-btn${freeCount === n ? ' active' : ''}`}
                  onClick={() => onFreeCountChange(Math.min(n, Math.max(1, eligibleCount)))}
                >
                  {n} {n === 1 ? 'carta' : 'cartas'}
                </button>
              ))}
            </div>
            <div className="slider-row">
              <input
                type="range"
                aria-label="Quantidade de cartas"
                min={1}
                max={maxFreeCount}
                value={clampedFreeCount}
                onChange={(e) => onFreeCountChange(Number(e.target.value))}
              />
              <span className="count-badge">
                {clampedFreeCount} {clampedFreeCount === 1 ? 'carta' : 'cartas'}
              </span>
            </div>
          </div>
        ) : (
          <div className="spread-grid">
            {CLASSIC_SPREADS.map((spread) => (
              <button
                key={spread.id}
                type="button"
                className={`spread-option${classicSpreadId === spread.id ? ' active' : ''}`}
                onClick={() => onClassicSpreadChange(spread.id)}
              >
                <span className="spread-option-title">{spread.shortName}</span>
                <span className="spread-option-desc">{spread.description}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Composição do Maço */}
      <div className="setup-section">
        <div className="section-header">
          <span className="section-label">Composição do Maço</span>
          <button
            type="button"
            className={`text-link-btn${showAdvanced ? ' active' : ''}`}
            onClick={() => setShowAdvanced((prev) => !prev)}
          >
            {showAdvanced ? 'Ocultar filtros' : 'Naipes / Corte'}
          </button>
        </div>

        <div className="segmented segmented-3">
          <button
            type="button"
            className={`seg-btn${filter.arcana === 'all' && filter.suit === 'all' ? ' active' : ''}`}
            onClick={() => onFilterChange({ arcana: 'all', suit: 'all' })}
          >
            Completo (78)
          </button>
          <button
            type="button"
            className={`seg-btn${filter.arcana === 'major' ? ' active' : ''}`}
            onClick={() => handleArcanaMode('major')}
          >
            Maiores (22)
          </button>
          <button
            type="button"
            className={`seg-btn${filter.arcana === 'minor' && filter.suit === 'all' ? ' active' : ''}`}
            onClick={() => handleArcanaMode('minor')}
          >
            Menores (56)
          </button>
        </div>

        {showAdvanced && (
          <div className="advanced-box">
            <div className="advanced-group">
              <span className="section-label">Subgrupo dos Menores</span>
              <div className="count-row">
                {(
                  [
                    ['all', 'Todos'],
                    ['court', 'Só Corte (16)'],
                    ['pips', 'Só Numeradas (40)'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`chip-btn${filter.arcana === key ? ' active' : ''}`}
                    onClick={() => handleArcanaMode(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="advanced-group">
              <span className="section-label">Filtrar por Naipe</span>
              <div className="count-row">
                {(['all', 'wands', 'cups', 'swords', 'pentacles'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`chip-btn${filter.suit === s ? ' active' : ''}`}
                    onClick={() => handleSuitFilter(s)}
                  >
                    {s === 'all' ? 'Todos' : SUIT_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Regras Físicas & Significador */}
      <div className="setup-section">
        <div className="toggles-list">
          <div className="toggle-row">
            <div className="toggle-meta">
              <span className="toggle-title">Cartas Invertidas (Física Real)</span>
              <span className="toggle-sub">
                Cortes giram fatias do maço em 180° mantendo a pilha viva
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowReversals}
              aria-label="Permitir cartas invertidas"
              className={`switch-pill${allowReversals ? ' on' : ''}`}
              onClick={() => onAllowReversalsChange(!allowReversals)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="toggle-row">
            <div className="toggle-meta">
              <span className="toggle-title">Sair já Abertas na Mesa</span>
              <span className="toggle-sub">
                Desligue para puxar cartas fechadas e revelar uma a uma
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoReveal}
              aria-label="Cartas saírem já abertas"
              className={`switch-pill${autoReveal ? ' on' : ''}`}
              onClick={() => onAutoRevealChange(!autoReveal)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="significator-bar">
            <div className="toggle-meta">
              <span className="toggle-title">Significador</span>
              <span className="toggle-sub">
                {significator
                  ? `${significator.name} separado fora do corte`
                  : 'Opcional — separar 1 carta para o consulente'}
              </span>
            </div>
            <div className="significator-actions">
              {significator && (
                <button type="button" className="text-link-btn" onClick={onClearSignificator}>
                  Limpar
                </button>
              )}
              <button type="button" className="text-link-btn" onClick={onOpenSignificatorPicker}>
                {significator ? 'Trocar' : 'Escolher'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
