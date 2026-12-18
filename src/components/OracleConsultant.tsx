import { Fragment, useState } from 'react';
import {
  drawCards,
  filterDeck,
  peekBottomCard,
  performPhysicalShuffle,
  type DrawnCard,
  type PhysicalCard,
} from '../engine/physicalDeck';
import { vibrateDraw, vibrateTap } from '../utils/haptics';
import {
  checkOracleHealth,
  DEFAULT_ORACLE_API_URL,
  formatOracleConsultationText,
  mapOracleSpreadToLayout,
  normalizeApiBaseUrl,
  requestInterpretation,
  requestSpreadPlan,
  type OracleSpreadPlan,
} from '../utils/oracleClient';
import { playCardSound } from '../utils/sound';
import { CardImage } from './CardImage';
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

  const isConnected = apiUrl.length > 0;

  const handleConnectWorker = async (e: React.FormEvent) => {
    e.preventDefault();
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
  ) => {
    setPhase('interpreting');
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);

    try {
      const interp = await requestInterpretation(apiUrl, {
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
      });

      setReadingText(interp.reading);
      setProviderUsed(interp.provider ?? chosenPlan.provider ?? null);
      setPhase('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao consultar o Cartomante.');
      setPhase('error');
    }
  };

  const handleConsult = async () => {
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
    setPhase('planning');
    setPlan(null);
    setDrawnCards([]);
    setBottomCard(null);
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);

    try {
      const chosenPlan = await requestSpreadPlan(apiUrl, {
        question: trimmed,
        allowReversals,
      });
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

      await runInterpretation(trimmed, chosenPlan, drawn, peekedBottom);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao consultar o Cartomante.');
      setPhase('error');
    }
  };

  const handleReinterpretSameCards = async () => {
    const trimmed = question.trim();
    if (!plan || drawnCards.length === 0 || !trimmed) return;
    vibrateTap();
    await runInterpretation(trimmed, plan, drawnCards, bottomCard);
  };

  const handleCopyConsultation = async () => {
    if (!plan || !readingText) return;
    const formatted = formatOracleConsultationText({
      question,
      plan,
      drawnCards,
      bottomCard,
      reading: readingText,
    });
    try {
      await navigator.clipboard.writeText(formatted);
      onNotify('Consulta completa copiada');
    } catch {
      onNotify('Não foi possível copiar automaticamente');
    }
  };

  const handleReset = () => {
    vibrateTap();
    setPhase('idle');
    setPlan(null);
    setDrawnCards([]);
    setBottomCard(null);
    setReadingText('');
    setProviderUsed(null);
    setErrorMsg(null);
  };

  if (!isConnected) {
    return (
      <section className="panel" aria-label="Configurar Cartomante IA">
        <div className="section-header">
          <span className="section-label">Cartomante IA · Proxy Gratuito</span>
        </div>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
          O modo <strong>Cartomante IA</strong> analisa sua pergunta, decide quantas cartas tirar,
          sorteia do maço físico real e interpreta a tiragem usando um{' '}
          <strong>Cloudflare Worker gratuito</strong> (com chave gratuita do Google Gemini ou Groq).
        </p>
        <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
          Cole abaixo a URL do seu Worker após publicar a pasta <code>worker/</code> (ou defina a
          variável <code>VITE_ORACLE_API_URL</code> no GitHub para conectar automaticamente para todos).
        </p>

        <form onSubmit={handleConnectWorker} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="url"
            className="search-input"
            placeholder="https://freetarot-oracle-api.seu-subdominio.workers.dev"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            required
          />
          <button type="submit" className="action-btn primary" disabled={isTestingConn}>
            {isTestingConn ? 'Verificando conexão…' : 'Conectar Cartomante na Sessão'}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Cartomante IA">
      <div className="panel">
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

        <div className="section-header" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          <span>A IA decide o método e quantas cartas tirar</span>
          <span>{question.length}/600</span>
        </div>

        {phase === 'idle' && (
          <div className="oracle-examples">
            {EXAMPLE_QUESTIONS.map((ex) => (
              <button
                key={ex}
                type="button"
                className="chip-btn oracle-example-chip"
                onClick={() => setQuestion(ex)}
              >
                {ex}
              </button>
            ))}
          </div>
        )}

        <div className="toggle-row">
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
          className="shuffle-btn"
          disabled={phase === 'planning' || phase === 'interpreting'}
          onClick={handleConsult}
        >
          <span className="shuffle-btn-main">
            {phase === 'planning'
              ? 'Analisando pergunta…'
              : phase === 'interpreting'
                ? 'Cartas na mesa · Interpretando…'
                : drawnCards.length > 0
                  ? 'Consultar Novamente'
                  : 'Consultar Cartomante'}
          </span>
          <span className="shuffle-btn-hint">
            {phase === 'planning'
              ? 'O cartomante está escolhendo quantas cartas tirar'
              : phase === 'interpreting'
                ? 'Conectando os arcanos sorteados à sua questão'
                : 'Embaralha o maço físico e interpreta a tiragem'}
          </span>
        </button>
      </div>

      {phase === 'error' && errorMsg && (
        <div className="panel" style={{ borderColor: 'rgba(196, 106, 106, 0.55)', background: 'var(--danger-soft)' }}>
          <strong style={{ color: '#f2c8c8', fontSize: '0.86rem' }}>Não foi possível concluir a consulta</strong>
          <p style={{ margin: 0, fontSize: '0.8rem', color: '#f2c8c8' }}>{errorMsg}</p>
          <div className="table-actions">
            {drawnCards.length > 0 && plan && (
              <button type="button" className="action-btn primary" onClick={handleReinterpretSameCards}>
                Reinterpretar Mesmas Cartas
              </button>
            )}
            <button type="button" className="action-btn" onClick={handleConsult}>
              Tentar Novamente
            </button>
          </div>
        </div>
      )}

      {plan && (
        <div className="oracle-rationale">
          <div className="section-header">
            <span className="section-label" style={{ color: 'var(--gold)' }}>
              {plan.spreadName} · {plan.cardCount} {plan.cardCount === 1 ? 'carta' : 'cartas'}
            </span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
              {plan.deckRecommendation === 'major' ? 'Só Arcanos Maiores' : 'Baralho Completo (78)'}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
            {plan.rationale}
          </p>
        </div>
      )}

      {drawnCards.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SpreadLayoutGrid
            layoutType={mapOracleSpreadToLayout(plan?.spreadId ?? 'free')}
            drawnCards={drawnCards}
            onCardClick={onCardClick}
          />

          {bottomCard && (
            <button
              type="button"
              className="bottom-card-banner"
              style={{ textAlign: 'left', width: '100%' }}
              onClick={() => onCardClick(bottomCard)}
            >
              <CardImage
                src={bottomCard.card.image}
                alt={bottomCard.card.name}
                className={`bottom-card-thumb${bottomCard.isReversed ? ' reversed' : ''}`}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="section-label" style={{ color: 'var(--gold)' }}>
                  Fundo do Maço (Energia de Base)
                </span>
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: '1.06rem', fontWeight: 600 }}>
                  {bottomCard.card.name}
                  {bottomCard.isReversed ? ' (Invertida)' : ''}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  Toque em qualquer carta para abrir a ficha técnica
                </span>
              </div>
            </button>
          )}
        </div>
      )}

      {phase === 'interpreting' && (
        <div className="panel oracle-loading">
          <span className="section-label" style={{ color: 'var(--gold)' }}>
            Leitura em andamento…
          </span>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            O cartomante está analisando a combinação das {drawnCards.length} cartas para responder à sua pergunta.
          </p>
        </div>
      )}

      {phase === 'done' && readingText && (
        <article className="panel oracle-reading-card" aria-label="Interpretação do Cartomante">
          <div className="section-header">
            <h3 className="table-title" style={{ fontSize: '1.3rem' }}>
              Interpretação do Cartomante
            </h3>
            {providerUsed && (
              <span className="meta-tag" style={{ fontSize: '0.68rem' }}>
                {providerUsed}
              </span>
            )}
          </div>

          <div className="oracle-reading-body">{renderReadingBlocks(readingText)}</div>

          <div className="table-actions">
            <button type="button" className="action-btn" onClick={handleCopyConsultation}>
              Copiar Consulta
            </button>
            <button type="button" className="action-btn primary" onClick={handleReset}>
              Nova Pergunta
            </button>
            <button
              type="button"
              className="action-btn full-span"
              onClick={handleReinterpretSameCards}
              title="Reinicia apenas a interpretação da IA mantendo exatamente as mesmas cartas na mesa"
            >
              Reinterpretar Mesmas Cartas
            </button>
          </div>
        </article>
      )}
    </section>
  );
}
