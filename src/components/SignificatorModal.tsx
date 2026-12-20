import { useMemo, useState } from 'react';
import { SUIT_LABELS, TAROT_DECK, type SuitType, type TarotCardData } from '../data/tarotDeck';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { CardImage } from './CardImage';

interface SignificatorModalProps {
  mode?: 'significator' | 'catalog';
  selectedId: number | null;
  onSelect: (card: TarotCardData | null) => void;
  onClose: () => void;
}

const SUIT_FILTERS: readonly ('all' | Exclude<SuitType, 'none'>)[] = [
  'all',
  'wands',
  'cups',
  'swords',
  'pentacles',
];

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function SignificatorModal({
  mode = 'significator',
  selectedId,
  onSelect,
  onClose,
}: SignificatorModalProps) {
  useModalBehavior(onClose);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | 'major' | 'court'>('all');
  const [suit, setSuit] = useState<'all' | Exclude<SuitType, 'none'>>('all');

  const isCatalog = mode === 'catalog';
  const title = isCatalog ? 'Baralho RWS (78 Cartas)' : 'Escolher Significador';
  const subtitle = isCatalog
    ? 'Consulta rápida sem alterar a mesa'
    : 'A carta selecionada fica fora do maço embaralhado';

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query.trim());
    return TAROT_DECK.filter((c) => {
      if (group === 'major' && c.arcana !== 'major') return false;
      if (group === 'court' && c.rank !== 'court') return false;
      if (suit !== 'all' && c.suit !== suit) return false;
      if (!q) return true;
      return (
        normalizeSearchText(c.name).includes(q) ||
        normalizeSearchText(c.englishName).includes(q) ||
        normalizeSearchText(c.numeral).includes(q) ||
        c.keywordsUpright.some((kw) => normalizeSearchText(kw).includes(q)) ||
        c.keywordsReversed.some((kw) => normalizeSearchText(kw).includes(q))
      );
    });
  }, [query, group, suit]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">{title}</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              {subtitle}
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            Fechar
          </button>
        </div>

        <input
          type="search"
          className="search-input"
          aria-label="Buscar carta por nome, número ou palavra-chave"
          placeholder="Buscar por nome, número ou palavra-chave…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="segmented segmented-3">
          <button
            type="button"
            className={`seg-btn${group === 'all' ? ' active' : ''}`}
            onClick={() => setGroup('all')}
          >
            Todas (78)
          </button>
          <button
            type="button"
            className={`seg-btn${group === 'major' ? ' active' : ''}`}
            onClick={() => {
              setGroup('major');
              setSuit('all');
            }}
          >
            Maiores (22)
          </button>
          <button
            type="button"
            className={`seg-btn${group === 'court' ? ' active' : ''}`}
            onClick={() => setGroup('court')}
          >
            Corte (16)
          </button>
        </div>

        <div className="catalog-suit-row" role="group" aria-label="Filtrar por naipe">
          {SUIT_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              className={`chip-btn${suit === s ? ' active' : ''}`}
              onClick={() => {
                setSuit(s);
                if (s !== 'all' && group === 'major') {
                  setGroup('all');
                }
              }}
            >
              {s === 'all' ? 'Todos' : SUIT_LABELS[s]}
            </button>
          ))}
        </div>

        {!isCatalog && selectedId !== null && (
          <button
            type="button"
            className="action-btn"
            onClick={() => {
              onSelect(null);
              onClose();
            }}
          >
            Remover Significador Atual
          </button>
        )}

        <div className="deck-picker-grid">
          {filtered.length === 0 ? (
            <p
              style={{
                gridColumn: '1 / -1',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                fontSize: '0.84rem',
                padding: '20px 8px',
              }}
            >
              Nenhuma carta encontrada para &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((card) => (
              <button
                key={card.id}
                type="button"
                className={`picker-item${!isCatalog && selectedId === card.id ? ' active' : ''}`}
                onClick={() => {
                  onSelect(card);
                  if (!isCatalog) {
                    onClose();
                  }
                }}
              >
                <CardImage src={card.image} alt={card.name} loading="lazy" />
                <span>{card.name}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
