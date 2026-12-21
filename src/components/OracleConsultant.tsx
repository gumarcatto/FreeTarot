import { Fragment, useEffect, useRef, useState } from 'react';
import {
  drawCards,
  filterDeck,
  peekBottomCard,
  performPhysicalShuffle,
  type DrawnCard,
  type PhysicalCard,
} from '../engine/physicalDeck';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { vibrateDraw, vibrateTap } from '../utils/haptics';
import {
  checkOracleHealth,
  DEFAULT_ORACLE_API_URL,
  formatOracleConsultationText,
  isAbortError,
  mapOracleSpreadToLayout,
  normalizeApiBaseUrl,
  requestInterpretation,
  requestSpreadPlan,
  type OracleSpreadPlan,
} from '../utils/oracleClient';
import { playCardSound } from '../utils/sound';
import { CardImage } from './CardImage';
import { ExportModal } from './ExportModal';
import { ExportIcon, RefreshIcon, SparkIcon } from './Icons';
import { SpreadBalanceSummary } from './SpreadBalanceSummary';
import { SpreadLayoutGrid } from './SpreadLayoutGrid';

interface OracleConsultantProps {
  physicalStack: PhysicalCard[];
  allowReversals: boolean;
  onAllowReversalsChange: (val: boolean) => void;
  soundEnabled: boolean;
  onUpdateStack: (nextStack: PhysicalCard[], cyclesAdded: number) => void;
  onCardClick: (item: DrawnCard) => void;
  onNotify: (msg: string) => void;
}

type OraclePhase = 'idle' | 'planning' | 'interpreting' | 'done' | 'error';

const EXAMPLE_QUESTIONS = [
  'Como está a energia do meu momento profissional e o que devo priorizar agora?',
  'O que preciso enxergar com clareza neste relacionamento antes de tomar uma decisão?',
  'Qual conselho prático o Tarot traz para a minha semana?',
];

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

function renderReadingBlocks(reading: string) {
  const lines = reading.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    nodes.push(
      <ul key={`${keyPrefix}-ul`} className="oracle-reading-list">
        {listItems.map((item, i) => (
          <li key={i}>{renderInlineBold(item)}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${index}`);
      return;
    }

    if (line.startsWith('## ') || line.startsWith('### ')) {
      flushList(`h-${index}`);
      const title = line.replace(/^#{2,3}\s+/, '');
      nodes.push(
        <h4 key={`h-${index}`} className="oracle-reading-heading">
          {title}
        </h4>,
      );
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim());
      return;
    }

    flushList(`p-${index}`);
    nodes.push(
      <p key={`p-${index}`} className="oracle-reading-para">
        {renderInlineBold(line)}
      </p>,
    );
  });

  flushList('end');
  return nodes;
}

export function OracleConsultant({
  physicalStack,
  allowReversals,
  onAllowReversalsChange,
  soundEnabled,
  onUpdateStack,
  onCardClick,
  onNotify,
}: OracleConsultantProps) {
  const [apiUrl, setApiUrl] = useState<string>(DEFAULT_ORACLE_API_URL);
  const [urlDraft, setUrlDraft] = useState<string>(DEFAULT_ORACLE_API_URL);
  const [isTestingConn, setIsTestingConn] = useState(false);

  const [question, setQuestion] = useState('');
  const [phase, setPhase] = useState<OraclePhase>('idle');
  const [plan, setPlan] = useState<OracleSpreadPlan | null>(null);
  const [drawnCards, setDrawnCards] = useState<DrawnCard[]>([]);
  const [bottomCard, setBottomCard] = useState<DrawnCard | null>(null);
  const [readingText, setReadingText] = useState('');
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  const abortActiveRequest = () => {
    const active = abortControllerRef.current;
    abortControllerRef.current = null;
    active?.abort();
  };

  const isOnline = useOnlineStatus();
  const isConnected = apiUrl.length > 0;
  const deckModeLabel = plan
    ? `${plan.deckRecommendation === 'major' ? 'Apenas Maiores (22)' : 'Baralho Completo (78)'}${
        allowReversals ? ' · Com Invertidas' : ' · Só em Pé'
      }`
    : '';

  const offlineBanner = !isOnline ? (
    <div className="oracle-offline-banner" role="status" aria-live="polite">
      Sem conexão no momento — o Cartomante IA requer internet. A Mesa Profissional e o Baralho
      (78) continuam 100% offline.
    </div>
  ) : null;

  const handleConnectWorker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      onNotify('Sem conexão — conecte-se à internet para validar o Worker');
      return;
    }
    const cleaned = normalizeApiBaseUrl(urlDraft);
    if (!cleaned) {
      onNotify('Cole a URL do Cloudflare Worker primeiro');
      return;
    }
    setIsTestingConn(true);
    try {
      const health = await checkOracleHealth(cleaned);
      setApiUrl(cleaned);
      const activeProviders = [
        health.providers.gemini ? 'Gemini' : null,
        health.providers.groq ? 'Groq' : null,
      ].filter(Boolean);
      onNotify(
        activeProviders.length > 0
          ? `Cartomante conectado (${activeProviders.join(' + ')})`
          : 'Worker conectado (configure uma chave de IA na Cloudflare)',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Falha ao conectar ao Worker');
    } finally {
      setIsTestingConn(false);
    }
  };

  const runInterpretation = async (
    trimmedQuestion: string,
    chosenPlan: OracleSpreadPlan,
    drawn: DrawnCard[],
    peekedBottom: DrawnCard | null,
    controller: AbortController,
  ) => {
    if (abortControllerRef.current !== controller || controller.signal.aborted) return;

    setPhase('interpreting');
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);
    setShowExportModal(false);

    try {
      const interp = await requestInterpretation(
        apiUrl,
        {
          question: trimmedQuestion,
          spreadName: chosenPlan.spreadName,
          rationale: chosenPlan.rationale,
          cards: drawn.map((d) => ({
            positionLabel: d.positionLabel,
            positionHint: d.positionHint,
            name: d.card.name,
            englishName: d.card.englishName,
            isReversed: d.isReversed,
            element: d.card.element,
            astrology: d.card.astrology,
            keywords: d.isReversed ? d.card.keywordsReversed : d.card.keywordsUpright,
            meaning: d.isReversed ? d.card.meaningReversed : d.card.meaningUpright,
          })),
          bottomCard: peekedBottom
            ? {
                name: peekedBottom.card.name,
                isReversed: peekedBottom.isReversed,
              }
            : null,
        },
        { signal: controller.signal },
      );

      if (abortControllerRef.current !== controller || controller.signal.aborted) return;

      setReadingText(interp.reading);
      setProviderUsed(interp.provider ?? chosenPlan.provider ?? null);
      setPhase('done');
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted || abortControllerRef.current !== controller) {
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao consultar o Cartomante.');
      setPhase('error');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleConsult = async () => {
    if (!isOnline) {
      onNotify('Sem conexão — conecte-se à internet para consultar a IA');
      return;
    }
    const trimmed = question.trim();
    if (trimmed.length < 3) {
      onNotify('Escreva uma pergunta com pelo menos 3 caracteres');
      return;
    }
    if (!isConnected) {
      onNotify('Conecte a URL do Cloudflare Worker primeiro');
      return;
    }

    vibrateTap();
    abortActiveRequest();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setPhase('planning');
    setPlan(null);
    setDrawnCards([]);
    setBottomCard(null);
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);
    setShowExportModal(false);

    try {
      const chosenPlan = await requestSpreadPlan(
        apiUrl,
        {
          question: trimmed,
          allowReversals,
        },
        { signal: controller.signal },
      );

      if (abortControllerRef.current !== controller || controller.signal.aborted) return;

      setPlan(chosenPlan);

      // Shuffle physical stack realistically and draw exact cards required by the AI plan
      const nextStack = performPhysicalShuffle(physicalStack, {
        allowReversals,
        cycles: 3,
        entropySeed: performance.now() + trimmed.length * 37,
      });
      onUpdateStack(nextStack, 3);

      const eligible = filterDeck(nextStack, {
        arcana: chosenPlan.deckRecommendation === 'major' ? 'major' : 'all',
        suit: 'all',
      });

      const { drawn, remainingStack } = drawCards(eligible, chosenPlan.cardCount, {
        allowReversals,
        autoReveal: true,
        labels: chosenPlan.positions,
      });

      const peekedBottom = peekBottomCard(remainingStack, { allowReversals });

      vibrateDraw();
      playCardSound(soundEnabled, 'flip');

      setDrawnCards(drawn);
      setBottomCard(peekedBottom);

      await runInterpretation(trimmed, chosenPlan, drawn, peekedBottom, controller);
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted || abortControllerRef.current !== controller) {
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao consultar o Cartomante.');
      setPhase('error');
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  const handleReinterpretSameCards = async () => {
    if (!isOnline) {
      onNotify('Sem conexão — conecte-se à internet para reinterpretar as cartas');
      return;
    }
    const trimmed = question.trim();
    if (!plan || drawnCards.length === 0 || !trimmed) return;
    vibrateTap();
    abortActiveRequest();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    await runInterpretation(trimmed, plan, drawnCards, bottomCard, controller);
  };

  const handleCancel = () => {
    vibrateTap();
    abortActiveRequest();
    setPhase('idle');
    setErrorMsg(null);
    onNotify('Consulta cancelada');
  };

  const handleReset = () => {
    vibrateTap();
    abortActiveRequest();
    setPhase('idle');
    setPlan(null);
    setDrawnCards([]);
    setBottomCard(null);
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);
    setShowExportModal(false);
  };

  if (!isConnected) {
    return (
      <section className="panel oracle-connect-panel" aria-label="Configurar Cartomante IA">
        {offlineBanner}
        <div className="section-header">
          <span className="section-label">Cartomante IA · Proxy Gratuito</span>
        </div>
        <p className="oracle-intro-lead">
          O modo <strong>Cartomante IA</strong> analisa sua pergunta, decide quantas cartas tirar,
          sorteia do maço físico real e interpreta a tiragem usando um{' '}
          <strong>Cloudflare Worker gratuito</strong> (com chave gratuita do Google Gemini ou Groq).
        </p>
        <p className="oracle-intro-note">
          Cole abaixo a URL do seu Worker após publicar a pasta <code>worker/</code> (ou defina a
          variável <code>VITE_ORACLE_API_URL</code> no GitHub para conectar automaticamente para todos).
        </p>

        <form onSubmit={handleConnectWorker} className="oracle-connect-form">
          <input
            type="url"
            className="search-input"
            placeholder="https://freetarot-oracle-api.seu-subdominio.workers.dev"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            required
          />
          <button type="submit" className="action-btn primary" disabled={isTestingConn || !isOnline}>
            {isTestingConn ? 'Verificando conexão…' : 'Conectar Cartomante na Sessão'}
          </button>
        </form>
      </section>
    );
  }

  const hasCards = drawnCards.length > 0;
  const hasReadingCol = Boolean(
    plan ||
      phase === 'planning' ||
      phase === 'interpreting' ||
      (phase === 'error' && errorMsg) ||
      (phase === 'idle' && hasCards && plan) ||
      (phase === 'done' && readingText),
  );

  return (
    <section
      className={`oracle-stage${hasCards ? ' has-reading' : ''}`}
      aria-label="Cartomante IA"
    >
      <div className="oracle-prompt-col">
        {offlineBanner}
        <div className="panel oracle-prompt-panel">
          <div className="section-header">
            <span className="section-label">Sua Pergunta ao Cartomante</span>
            {!DEFAULT_ORACLE_API_URL && (
              <button
                type="button"
                className="text-link-btn"
                onClick={() => {
                  setApiUrl('');
                  handleReset();
                }}
              >
                Trocar Worker
              </button>
            )}
          </div>

          <textarea
            className="oracle-textarea"
            rows={3}
            maxLength={600}
            placeholder="Escreva sua dúvida com clareza (ex.: como lidar com esta mudança de trabalho nos próximos meses?)"
            value={question}
            disabled={phase === 'planning' || phase === 'interpreting'}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <div className="section-header oracle-textarea-meta">
            <span>A IA decide o método e quantas cartas tirar</span>
            <span>{question.length}/600</span>
          </div>

          {phase === 'idle' && drawnCards.length === 0 && (
            <div className="oracle-examples">
              {EXAMPLE_QUESTIONS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  className="oracle-example-chip"
                  onClick={() => setQuestion(ex)}
                >
                  {ex}
                </button>
              ))}
            </div>
          )}

          <div className="toggle-row oracle-toggle-row">
            <div className="toggle-meta">
              <span className="toggle-title">Permitir Cartas Invertidas</span>
              <span className="toggle-sub">A IA também considera cartas que saírem invertidas</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={allowReversals}
              aria-label="Permitir cartas invertidas na consulta IA"
              className={`switch-pill${allowReversals ? ' on' : ''}`}
              disabled={phase === 'planning' || phase === 'interpreting'}
              onClick={() => onAllowReversalsChange(!allowReversals)}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <button
            type="button"
            className="shuffle-btn oracle-consult-btn"
            disabled={phase === 'planning' || phase === 'interpreting' || !isOnline}
            onClick={handleConsult}
          >
            <span className="shuffle-btn-main with-icon">
              <SparkIcon width={16} height={16} />
              <span>
                {phase === 'planning'
                  ? 'Analisando pergunta…'
                  : phase === 'interpreting'
                    ? 'Cartas na mesa · Interpretando…'
                    : drawnCards.length > 0
                      ? 'Consultar Novamente'
                      : 'Consultar Cartomante'}
              </span>
            </span>
            <span className="shuffle-btn-hint">
              {phase === 'planning'
                ? 'O cartomante está escolhendo quantas cartas tirar'
                : phase === 'interpreting'
                  ? 'Conectando os arcanos sorteados à sua questão'
                  : !isOnline
                    ? 'Conecte-se à internet para consultar a IA'
                    : 'Embaralha o maço físico e interpreta a tiragem'}
            </span>
          </button>
        </div>
      </div>

      {hasCards && (
        <div className="oracle-cards-col">
          <div className="reading-felt-stage">
            <SpreadLayoutGrid
              layoutType={mapOracleSpreadToLayout(plan?.spreadId ?? 'free')}
              drawnCards={drawnCards}
              onCardClick={onCardClick}
            />
          </div>

          {bottomCard && (
            <button
              type="button"
              className="bottom-card-banner"
              onClick={() => onCardClick(bottomCard)}
            >
              <CardImage
                src={bottomCard.card.image}
                alt={bottomCard.card.name}
                className={`bottom-card-thumb${bottomCard.isReversed ? ' reversed' : ''}`}
              />
              <div className="bottom-card-meta">
                <span className="section-label section-label--brass">
                  Fundo do Maço (Energia de Base)
                </span>
                <span className="bottom-card-name">
                  {bottomCard.card.name}
                  {bottomCard.isReversed ? ' (Invertida)' : ''}
                </span>
                <span className="bottom-card-hint">
                  Toque em qualquer carta para abrir a ficha técnica
                </span>
              </div>
            </button>
          )}

          <SpreadBalanceSummary cards={drawnCards} />
        </div>
      )}

      {hasReadingCol && (
        <div className="oracle-reading-col">
          {(phase === 'planning' || phase === 'interpreting') && (
            <div
              className="panel oracle-progress"
              role="status"
              aria-live="polite"
              aria-label="Progresso da consulta"
            >
              <ol className="oracle-stepper">
                <li
                  className={`oracle-step ${phase === 'planning' ? 'active' : 'done'}`}
                  aria-current={phase === 'planning' ? 'step' : undefined}
                >
                  <span className="oracle-step-dot" aria-hidden="true" />
                  <span>1. Plano</span>
                </li>
                <li className={`oracle-step${phase === 'interpreting' ? ' done' : ''}`}>
                  <span className="oracle-step-dot" aria-hidden="true" />
                  <span>2. Sorteio</span>
                </li>
                <li
                  className={`oracle-step${phase === 'interpreting' ? ' active' : ''}`}
                  aria-current={phase === 'interpreting' ? 'step' : undefined}
                >
                  <span className="oracle-step-dot" aria-hidden="true" />
                  <span>3. Leitura</span>
                </li>
              </ol>
              <p className="oracle-progress-desc">
                {phase === 'planning'
                  ? 'Escolhendo o método e a quantidade ideal de cartas para sua pergunta…'
                  : `Interpretando a combinação das ${drawnCards.length} ${drawnCards.length === 1 ? 'carta' : 'cartas'} sorteadas…`}
              </p>
              <button type="button" className="action-btn oracle-cancel-btn" onClick={handleCancel}>
                Cancelar
              </button>
            </div>
          )}

          {phase === 'error' && errorMsg && (
            <div className="panel notice-danger oracle-error-panel" role="alert">
              <strong className="notice-danger-title">Não foi possível concluir a consulta</strong>
              <p className="notice-danger-text">{errorMsg}</p>
              <div className="table-actions">
                {drawnCards.length > 0 && plan && (
                  <button
                    type="button"
                    className="action-btn primary with-icon"
                    disabled={!isOnline}
                    onClick={handleReinterpretSameCards}
                  >
                    <RefreshIcon width={15} height={15} />
                    <span>Reinterpretar Mesmas Cartas</span>
                  </button>
                )}
                <button
                  type="button"
                  className="action-btn"
                  disabled={!isOnline}
                  onClick={handleConsult}
                >
                  Tentar Novamente
                </button>
              </div>
            </div>
          )}

          {plan && (
            <div className="oracle-rationale">
              <div className="section-header">
                <span className="section-label section-label--brass">
                  {plan.spreadName} · {plan.cardCount} {plan.cardCount === 1 ? 'carta' : 'cartas'}
                </span>
                <span className="section-meta">
                  {plan.deckRecommendation === 'major'
                    ? 'Só Arcanos Maiores'
                    : 'Baralho Completo (78)'}
                </span>
              </div>
              <p className="oracle-rationale-text">{plan.rationale}</p>
            </div>
          )}

          {phase === 'idle' && drawnCards.length > 0 && plan && (
            <div className="panel oracle-preserved-panel">
              <p className="oracle-preserved-text">
                As cartas já sorteadas foram preservadas na mesa.
              </p>
              <div className="table-actions">
                <button
                  type="button"
                  className="action-btn primary with-icon"
                  disabled={!isOnline}
                  onClick={handleReinterpretSameCards}
                >
                  <RefreshIcon width={15} height={15} />
                  <span>Reinterpretar Mesmas Cartas</span>
                </button>
                <button type="button" className="action-btn" onClick={handleReset}>
                  Nova Pergunta
                </button>
              </div>
            </div>
          )}

          {phase === 'done' && readingText && (
            <article className="panel oracle-reading-card" aria-label="Interpretação do Cartomante">
              <div className="section-header">
                <h3 className="table-title oracle-reading-title">Interpretação do Cartomante</h3>
                {providerUsed && <span className="oracle-provider-tag">{providerUsed}</span>}
              </div>

              <div className="oracle-reading-body">{renderReadingBlocks(readingText)}</div>

              <div className="table-actions">
                <button
                  type="button"
                  className="action-btn with-icon"
                  onClick={() => setShowExportModal(true)}
                >
                  <ExportIcon width={15} height={15} />
                  <span>Exportar PNG / Texto</span>
                </button>
                <button type="button" className="action-btn primary" onClick={handleReset}>
                  Nova Pergunta
                </button>
                <button
                  type="button"
                  className="action-btn full-span with-icon"
                  disabled={!isOnline}
                  onClick={handleReinterpretSameCards}
                  title="Reinicia apenas a interpretação da IA mantendo exatamente as mesmas cartas na mesa"
                >
                  <RefreshIcon width={15} height={15} />
                  <span>Reinterpretar Mesmas Cartas</span>
                </button>
              </div>
            </article>
          )}
        </div>
      )}

      {showExportModal && plan && readingText && (
        <ExportModal
          payload={{
            question: question.trim(),
            spreadTitle: plan.spreadName,
            deckModeLabel,
            significator: null,
            clarifiers: [],
            drawnCards,
            bottomCard,
            customSummaryText: formatOracleConsultationText({
              question,
              plan,
              drawnCards,
              bottomCard,
              reading: readingText,
            }),
          }}
          onNotify={onNotify}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </section>
  );
}
