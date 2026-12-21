import { type MouseEvent, useMemo, useRef, useState } from 'react';
import { AlignIcon, CutIcon, DeckIcon, SoundOffIcon, SoundOnIcon } from './components/Icons';
import { CardDetailModal } from './components/CardDetailModal';
import { ExportModal } from './components/ExportModal';
import { OracleConsultant } from './components/OracleConsultant';
import { SetupPanel } from './components/SetupPanel';
import { ShuffleButton } from './components/ShuffleButton';
import { SignificatorModal } from './components/SignificatorModal';
import { SpreadTable } from './components/SpreadTable';
import { ThreePileCutModal } from './components/ThreePileCutModal';
import { CLASSIC_SPREADS, SPREAD_BY_ID, type SpreadLayoutType } from './data/spreads';
import { SUIT_LABELS, type TarotCardData } from './data/tarotDeck';
import {
  createAlignedDeck,
  drawCards,
  drawClarifier,
  filterDeck,
  peekBottomCard,
  performPhysicalShuffle,
  straightenDeck,
  threePileCut,
  type DeckCompositionFilter,
  type DrawnCard,
  type PhysicalCard,
  type PileOrder,
} from './engine/physicalDeck';
import { vibrateTap } from './utils/haptics';
import { playCardSound } from './utils/sound';

export function App() {
  // Physical 78-card stack kept strictly in RAM (zero storage persistence)
  const [physicalStack, setPhysicalStack] = useState<PhysicalCard[]>(() => createAlignedDeck());
  const [shuffleCount, setShuffleCount] = useState(0);

  // Setup & Preferences (ephemeral)
  const [appSection, setAppSection] = useState<'table-mode' | 'oracle-mode'>('oracle-mode');
  const [oracleHomeKey, setOracleHomeKey] = useState(0);
  const [mode, setMode] = useState<'free' | 'classic'>('free');
  const [freeCount, setFreeCount] = useState<number>(3);
  const [classicSpreadId, setClassicSpreadId] = useState<SpreadLayoutType>('three-cards');
  const [filter, setFilter] = useState<DeckCompositionFilter>({ arcana: 'all', suit: 'all' });
  const [allowReversals, setAllowReversals] = useState<boolean>(true);
  const [autoReveal, setAutoReveal] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [significator, setSignificator] = useState<TarotCardData | null>(null);

  // Active Spread Table State (ephemeral)
  const [view, setView] = useState<'setup' | 'table'>('setup');
  const [drawnCards, setDrawnCards] = useState<DrawnCard[]>([]);
  const [clarifiers, setClarifiers] = useState<DrawnCard[]>([]);
  const [remainingStack, setRemainingStack] = useState<PhysicalCard[]>([]);
  const [bottomCard, setBottomCard] = useState<DrawnCard | null>(null);
  const [activeSpreadTitle, setActiveSpreadTitle] = useState<string>('Tiragem Livre');
  const [activeLayout, setActiveLayout] = useState<SpreadLayoutType>('grid');
  const [drawBatchId, setDrawBatchId] = useState<number>(0);

  // Modals & Toast
  const [detailCard, setDetailCard] = useState<DrawnCard | null>(null);
  const [showSignificatorModal, setShowSignificatorModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [showThreePileCutModal, setShowThreePileCutModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Keep a mutable ref to stack during rapid hold-to-shuffle intervals
  const liveStackRef = useRef<PhysicalCard[]>(physicalStack);
  liveStackRef.current = physicalStack;

  const notify = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2400);
  };

  const eligibleCards = useMemo(
    () => filterDeck(physicalStack, filter, significator?.id ?? null),
    [physicalStack, filter, significator],
  );

  const reversedInStackCount = useMemo(
    () => physicalStack.filter((c) => c.isReversed).length,
    [physicalStack],
  );

  const requestedCount = useMemo(() => {
    if (mode === 'free') {
      return Math.min(freeCount, Math.max(1, eligibleCards.length));
    }
    const preset = SPREAD_BY_ID.get(classicSpreadId) ?? CLASSIC_SPREADS[0];
    return preset.cardCount;
  }, [mode, freeCount, classicSpreadId, eligibleCards.length]);

  const deckModeLabel = useMemo(() => {
    const base =
      filter.arcana === 'all'
        ? 'Completo (78)'
        : filter.arcana === 'major'
          ? 'Apenas Maiores (22)'
          : filter.arcana === 'court'
            ? 'Cartas da Corte'
            : filter.arcana === 'pips'
              ? 'Numeradas'
              : 'Menores (56)';
    const suitPart = filter.suit !== 'all' ? ` · ${SUIT_LABELS[filter.suit]}` : '';
    const revPart = allowReversals ? ' · Com Invertidas' : ' · Só em Pé';
    return `${base}${suitPart}${revPart}`;
  }, [filter, allowReversals]);

  const executeDrawFromStack = (stackToDrawFrom: PhysicalCard[]) => {
    const activeEligible = filterDeck(stackToDrawFrom, filter, significator?.id ?? null);
    const preset = mode === 'classic' ? SPREAD_BY_ID.get(classicSpreadId) : undefined;
    const countToDraw = preset
      ? preset.cardCount
      : Math.min(freeCount, Math.max(1, activeEligible.length));

    if (activeEligible.length < countToDraw) {
      notify(
        `Maço filtrado tem ${activeEligible.length} cartas; o método pede ${countToDraw}.`,
      );
      return;
    }

    const result = drawCards(activeEligible, countToDraw, {
      allowReversals,
      autoReveal,
      labels: preset?.positions.map((p) => ({
        label: p.label,
        hint: p.hint,
        rotated90: p.rotated90,
      })),
    });

    setDrawnCards(result.drawn);
    setDrawBatchId((id) => id + 1);
    setRemainingStack(result.remainingStack);
    setClarifiers([]);
    setBottomCard(null);
    setActiveSpreadTitle(
      preset ? preset.name : `Tiragem Livre (${countToDraw} ${countToDraw === 1 ? 'carta' : 'cartas'})`,
    );
    setActiveLayout(preset ? preset.id : 'grid');
    setView('table');
  };

  const handleQuickDraw = () => {
    const nextStack = performPhysicalShuffle(liveStackRef.current, {
      allowReversals,
      cycles: 3,
    });
    liveStackRef.current = nextStack;
    setPhysicalStack(nextStack);
    setShuffleCount((n) => n + 1);
    executeDrawFromStack(nextStack);
  };

  const handleHoldCycle = (entropySample: number) => {
    const nextStack = performPhysicalShuffle(liveStackRef.current, {
      allowReversals,
      cycles: 1,
      entropySeed: entropySample,
    });
    liveStackRef.current = nextStack;
    setPhysicalStack(nextStack);
    setShuffleCount((n) => n + 1);
  };

  const handleHoldComplete = (finalEntropy: number) => {
    const finalStack = performPhysicalShuffle(liveStackRef.current, {
      allowReversals,
      cycles: 1,
      entropySeed: finalEntropy,
    });
    liveStackRef.current = finalStack;
    setPhysicalStack(finalStack);
    setShuffleCount((n) => n + 1);
    executeDrawFromStack(finalStack);
  };

  const handleStraightenDeck = () => {
    vibrateTap();
    const upright = straightenDeck(physicalStack);
    liveStackRef.current = upright;
    setPhysicalStack(upright);
    notify('Baralho alinhado: todas as 78 cartas em pé');
  };

  const handleApplyThreePileCut = (order: PileOrder) => {
    const nextStack = threePileCut(liveStackRef.current, order, allowReversals, performance.now());
    liveStackRef.current = nextStack;
    setPhysicalStack(nextStack);
    setShuffleCount((n) => n + 1);
    setShowThreePileCutModal(false);
    notify(`Corte em 3 montes aplicado (${order.join(' → ')})`);
  };

  const handleCutAndDrawNow = (order: PileOrder) => {
    const nextStack = threePileCut(liveStackRef.current, order, allowReversals, performance.now());
    liveStackRef.current = nextStack;
    setPhysicalStack(nextStack);
    setShuffleCount((n) => n + 1);
    setShowThreePileCutModal(false);
    executeDrawFromStack(nextStack);
  };

  const handleCardClick = (item: DrawnCard, source: 'main' | 'clarifier' | 'bottom') => {
    vibrateTap();
    if (!item.isRevealed) {
      playCardSound(soundEnabled, 'flip');
      if (source === 'main') {
        setDrawnCards((prev) =>
          prev.map((c) => (c.card.id === item.card.id ? { ...c, isRevealed: true } : c)),
        );
      } else if (source === 'clarifier') {
        setClarifiers((prev) =>
          prev.map((c) => (c.card.id === item.card.id ? { ...c, isRevealed: true } : c)),
        );
      }
      return;
    }
    setDetailCard(item);
  };

  const handleRevealAll = () => {
    vibrateTap();
    playCardSound(soundEnabled, 'flip');
    setDrawnCards((prev) => prev.map((c) => ({ ...c, isRevealed: true })));
    setClarifiers((prev) => prev.map((c) => ({ ...c, isRevealed: true })));
  };

  const handleDrawClarifier = () => {
    if (remainingStack.length === 0) return;
    vibrateTap();
    playCardSound(soundEnabled, 'flip');
    const { clarifier, remainingStack: nextRem } = drawClarifier(remainingStack, clarifiers.length, {
      allowReversals,
      autoReveal,
    });
    if (clarifier) {
      setClarifiers((prev) => [...prev, clarifier]);
      setRemainingStack(nextRem);
    }
  };

  const handlePeekBottom = () => {
    if (bottomCard || remainingStack.length === 0) return;
    vibrateTap();
    playCardSound(soundEnabled, 'flip');
    const peeked = peekBottomCard(remainingStack, { allowReversals });
    if (peeked) {
      setBottomCard(peeked);
    }
  };

  const handleGoHome = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    vibrateTap();
    setDetailCard(null);
    setShowSignificatorModal(false);
    setShowCatalogModal(false);
    setShowThreePileCutModal(false);
    setShowExportModal(false);
    setView('setup');
    if (appSection === 'oracle-mode') {
      setOracleHomeKey((k) => k + 1);
    } else {
      setAppSection('oracle-mode');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const canDrawCurrentConfig = eligibleCards.length >= requestedCount;
  const ctaCountLabel =
    mode === 'classic'
      ? (SPREAD_BY_ID.get(classicSpreadId)?.shortName ?? `${requestedCount} cartas`)
      : `${requestedCount} ${requestedCount === 1 ? 'carta' : 'cartas'}`;

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="topbar">
          <a
            href="./"
            className="brand brand-link"
            aria-label="FreeTarot — Voltar para a página inicial"
            title="Voltar para a página inicial"
            onClick={handleGoHome}
          >
            <h1 className="brand-title">FreeTarot</h1>
            <span className="brand-sub">
              Rider-Waite-Smith
              <span className="brand-sub-mode">
                {' '}· {appSection === 'oracle-mode' ? 'Cartomante IA' : 'Mesa Profissional'}
              </span>
            </span>
          </a>

          <nav className="mode-switcher" aria-label="Modo de uso">
            <button
              type="button"
              className={`mode-tab${appSection === 'oracle-mode' ? ' active' : ''}`}
              aria-current={appSection === 'oracle-mode' ? 'page' : undefined}
              onClick={() => {
                vibrateTap();
                setAppSection('oracle-mode');
              }}
            >
              Cartomante IA
            </button>
            <button
              type="button"
              className={`mode-tab${appSection === 'table-mode' ? ' active' : ''}`}
              aria-current={appSection === 'table-mode' ? 'page' : undefined}
              onClick={() => {
                vibrateTap();
                setAppSection('table-mode');
              }}
            >
              Mesa Profissional
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className={`icon-pill${showCatalogModal ? ' active' : ''}`}
              onClick={() => {
                vibrateTap();
                setShowCatalogModal(true);
              }}
            >
              <DeckIcon />
              <span>Baralho</span>
            </button>
            <button
              type="button"
              className={`icon-pill${soundEnabled ? ' active' : ''}`}
              onClick={() => {
                vibrateTap();
                setSoundEnabled((s) => !s);
              }}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? <SoundOnIcon /> : <SoundOffIcon />}
              <span>{soundEnabled ? 'Som: On' : 'Som: Off'}</span>
            </button>
          </div>
        </header>

        {/* Quiet Deck Physical State Strip (Table & Oracle views) */}
        {(appSection === 'oracle-mode' || view === 'table') && (
          <div className="deck-status-strip">
            <div className="deck-status-info">
              <span className="deck-dot" aria-hidden="true" />
              <span>
                Maço vivo: <strong>{shuffleCount}</strong> {shuffleCount === 1 ? 'corte' : 'cortes'} ·{' '}
                {allowReversals
                  ? `${reversedInStackCount}/78 invertidas na pilha`
                  : 'Invertidas desativadas'}
              </span>
            </div>
            {reversedInStackCount > 0 && (
              <button type="button" className="text-link-btn with-icon" onClick={handleStraightenDeck}>
                <AlignIcon width={14} height={14} />
                <span>Alinhar em Pé</span>
              </button>
            )}
          </div>
        )}

        {appSection === 'oracle-mode' ? (
          <OracleConsultant
            key={oracleHomeKey}
            physicalStack={physicalStack}
            allowReversals={allowReversals}
            onAllowReversalsChange={setAllowReversals}
            soundEnabled={soundEnabled}
            onUpdateStack={(nextStack, cyclesAdded) => {
              liveStackRef.current = nextStack;
              setPhysicalStack(nextStack);
              setShuffleCount((n) => n + cyclesAdded);
            }}
            onCardClick={(item) => {
              vibrateTap();
              setDetailCard(item);
            }}
            onNotify={notify}
          />
        ) : view === 'setup' ? (
          <div className="setup-studio-grid">
            <div className="setup-config-col">
              <SetupPanel
                mode={mode}
                onModeChange={setMode}
                freeCount={freeCount}
                onFreeCountChange={setFreeCount}
                classicSpreadId={classicSpreadId}
                onClassicSpreadChange={setClassicSpreadId}
                filter={filter}
                onFilterChange={setFilter}
                allowReversals={allowReversals}
                onAllowReversalsChange={setAllowReversals}
                autoReveal={autoReveal}
                onAutoRevealChange={setAutoReveal}
                significator={significator}
                onOpenSignificatorPicker={() => setShowSignificatorModal(true)}
                onClearSignificator={() => setSignificator(null)}
                eligibleCount={eligibleCards.length}
              />
            </div>

            <aside className="setup-ritual-col" aria-label="Ritual do maço">
              <div className="ritual-status">
                <div className="deck-status-info">
                  <span className="deck-dot" aria-hidden="true" />
                  <span>
                    Maço vivo: <strong>{shuffleCount}</strong>{' '}
                    {shuffleCount === 1 ? 'corte' : 'cortes'} ·{' '}
                    {allowReversals
                      ? `${reversedInStackCount}/78 invertidas na pilha`
                      : 'Invertidas desativadas'}
                  </span>
                </div>
                {reversedInStackCount > 0 && (
                  <button
                    type="button"
                    className="text-link-btn with-icon"
                    onClick={handleStraightenDeck}
                  >
                    <AlignIcon width={14} height={14} />
                    <span>Alinhar em Pé</span>
                  </button>
                )}
              </div>

              {!canDrawCurrentConfig && (
                <div className="notice-danger" role="alert">
                  O filtro atual possui {eligibleCards.length} cartas, mas o método escolhido pede{' '}
                  {requestedCount}. Ajuste o filtro ou escolha outro método.
                </div>
              )}

              <ShuffleButton
                disabled={!canDrawCurrentConfig}
                soundEnabled={soundEnabled}
                cardCountLabel={ctaCountLabel}
                showDeckPreview
                onQuickDraw={handleQuickDraw}
                onHoldCycle={handleHoldCycle}
                onHoldComplete={handleHoldComplete}
              />

              <button
                type="button"
                className="action-btn cut-trigger-btn with-icon"
                onClick={() => {
                  vibrateTap();
                  setShowThreePileCutModal(true);
                }}
              >
                <CutIcon width={15} height={15} />
                <span>Cortar em 3 Montes</span>
              </button>
            </aside>
          </div>
        ) : (
          <SpreadTable
            drawBatchId={drawBatchId}
            spreadTitle={activeSpreadTitle}
            layoutType={activeLayout}
            drawnCards={drawnCards}
            clarifiers={clarifiers}
            bottomCard={bottomCard}
            significator={significator}
            remainingCount={remainingStack.length}
            onCardClick={handleCardClick}
            onRevealAll={handleRevealAll}
            onDrawClarifier={handleDrawClarifier}
            onPeekBottom={handlePeekBottom}
            onOpenExport={() => setShowExportModal(true)}
            onResetToSetup={() => setView('setup')}
            onQuickRedraw={handleQuickDraw}
          />
        )}
      </div>

      {showSignificatorModal && (
        <SignificatorModal
          mode="significator"
          selectedId={significator?.id ?? null}
          onSelect={(card) => setSignificator(card)}
          onClose={() => setShowSignificatorModal(false)}
        />
      )}

      {showCatalogModal && (
        <SignificatorModal
          mode="catalog"
          selectedId={null}
          onSelect={(card) => {
            if (!card) return;
            vibrateTap();
            setDetailCard({
              card,
              isReversed: false,
              isRevealed: true,
              positionIndex: -3,
              positionLabel: 'Catálogo RWS',
              positionHint: undefined,
            });
          }}
          onClose={() => setShowCatalogModal(false)}
        />
      )}

      {showThreePileCutModal && (
        <ThreePileCutModal
          allowReversals={allowReversals}
          cardCount={physicalStack.length}
          canDrawNow={canDrawCurrentConfig}
          onApply={handleApplyThreePileCut}
          onCutAndDraw={handleCutAndDrawNow}
          onClose={() => setShowThreePileCutModal(false)}
        />
      )}

      {showExportModal && (
        <ExportModal
          payload={{
            spreadTitle: activeSpreadTitle,
            deckModeLabel,
            significator,
            drawnCards,
            clarifiers,
            bottomCard,
          }}
          onNotify={notify}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Keep CardDetailModal last so it always stacks above Catalog / other modals */}
      {detailCard && (
        <CardDetailModal item={detailCard} onClose={() => setDetailCard(null)} />
      )}

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
