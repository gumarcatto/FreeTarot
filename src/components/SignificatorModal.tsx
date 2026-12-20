import { useMemo, useState } from 'react';
import { TAROT_DECK, type TarotCardData } from '../data/tarotDeck';
import { useModalBehavior } from '../hooks/useModalBehavior';
import { CardImage } from './CardImage';

interface SignificatorModalProps {
  selectedId: number | null;
  onSelect: (card: TarotCardData | null) => void;
  onClose: () => void;
}

export function SignificatorModal({ selectedId, onSelect, onClose }: SignificatorModalProps) {
  useModalBehavior(onClose);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'all' | 'major' | 'court'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TAROT_DECK.filter((c) => {
      if (group === 'major' && c.arcana !== 'major') return false;
      if (group === 'court' && c.rank !== 'court') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.englishName.toLowerCase().includes(q) ||
        c.numeral.toLowerCase().includes(q)
      );
    });
  }, [query, group]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Escolher Significador"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h3 className="modal-title">Escolher Significador</h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              A carta selecionada fica fora do maço embaralhado
            </span>
          </div>
          <button type="button" className="modal-close" onClick={onClose}>
            Fechar
          </button>
        </div>

        <input
          type="search"
          className="search-input"
          placeholder="Buscar por nome (ex: Rainha de Copas, O Mago...)"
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
            onClick={() => setGroup('major')}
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

        {selectedId !== null && (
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
                className={`picker-item${selectedId === card.id ? ' active' : ''}`}
                onClick={() => {
                  onSelect(card);
                  onClose();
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
