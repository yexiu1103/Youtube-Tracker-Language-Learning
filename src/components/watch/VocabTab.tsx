import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import type { LessonSentence, LessonVocab, VocabType } from '../../types';
import { vocabToCard } from '../../lib/cardsApi';
import type { SavedCardsApi } from '../../hooks/useSavedCards';
import { VocabItem } from './LessonItems';
import ManualVocabForm from './ManualVocabForm';
import FilterChips from './FilterChips';

interface VocabTabProps {
  videoId: string;
  vocabulary: LessonVocab[];
  sentences: LessonSentence[];
  contextFor: (v: LessonVocab) => string;
  cards: SavedCardsApi;
  onAddManual: (item: LessonVocab) => Promise<boolean>;
}

type Filter = 'all' | VocabType;

export default function VocabTab({ videoId, vocabulary, sentences, contextFor, cards, onAddManual }: VocabTabProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [showForm, setShowForm] = useState(false);

  const counts = useMemo(() => {
    const c = { all: vocabulary.length, vocab: 0, phrase: 0, verb_prep: 0 };
    for (const v of vocabulary) c[v.type]++;
    return c;
  }, [vocabulary]);

  const items = filter === 'all' ? vocabulary : vocabulary.filter((v) => v.type === filter);

  return (
    <div className="space-y-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <FilterChips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Tất cả (${counts.all})` },
            { value: 'vocab', label: `Từ vựng (${counts.vocab})` },
            { value: 'phrase', label: `Cụm từ (${counts.phrase})` },
            { value: 'verb_prep', label: `Động từ (${counts.verb_prep})` },
          ]}
        />
        {!showForm && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm từ
          </button>
        )}
      </div>

      {showForm && <ManualVocabForm sentences={sentences} onSubmit={onAddManual} onCancel={() => setShowForm(false)} />}

      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500">Chưa có từ vựng nào trong mục này.</p>
      ) : (
        <div className="space-y-2">
          {items.map((v, i) => {
            const context = contextFor(v);
            return (
              <VocabItem
                key={`${v.sentence_index}-${v.term}-${i}`}
                item={v}
                context={context}
                input={vocabToCard(videoId, v, context)}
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
