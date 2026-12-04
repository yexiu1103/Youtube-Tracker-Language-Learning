import { useMemo, useState } from 'react';
import type { GrammarCategory, LessonGrammar } from '../../types';
import { grammarToCard } from '../../lib/cardsApi';
import type { SavedCardsApi } from '../../hooks/useSavedCards';
import { useLanguage } from '../../hooks/useLanguage';
import { GrammarItem } from './LessonItems';
import FilterChips from './FilterChips';

interface GrammarTabProps {
  videoId: string;
  grammar: LessonGrammar[];
  contextFor: (g: LessonGrammar) => string;
  cards: SavedCardsApi;
}

type Filter = 'all' | GrammarCategory;

export default function GrammarTab({ videoId, grammar, contextFor, cards }: GrammarTabProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const { config } = useLanguage();

  const counts = useMemo(() => {
    const c = { all: grammar.length, modalpartikel: 0, grammar: 0, syntax: 0 };
    for (const g of grammar) c[g.category]++;
    return c;
  }, [grammar]);

  const items = filter === 'all' ? grammar : grammar.filter((g) => g.category === filter);

  return (
    <div className="space-y-3 p-4">
      <FilterChips<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `Tất cả (${counts.all})` },
          { value: 'modalpartikel', label: `${config.particleLabel} (${counts.modalpartikel})`, accent: true },
          { value: 'grammar', label: `Ngữ pháp (${counts.grammar})` },
          { value: 'syntax', label: `Cú pháp (${counts.syntax})` },
        ]}
      />

      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500">Chưa có mục nào trong phần này.</p>
      ) : (
        <div className="space-y-2">
          {items.map((g, i) => {
            const context = contextFor(g);
            return (
              <GrammarItem
                key={`${g.sentence_index}-${g.point}-${i}`}
                item={g}
                context={context}
                input={grammarToCard(videoId, g, context)}
                cards={cards}
                showContext
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
