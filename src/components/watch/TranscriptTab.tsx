import { useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LessonGrammar, LessonSentence, LessonVocab } from '../../types';
import { grammarToCard, sentenceToCard, vocabToCard } from '../../lib/cardsApi';
import type { SavedCardsApi } from '../../hooks/useSavedCards';
import { CompactGrammar, CompactVocab, MarkedSentence, SaveButton, type SentenceMark } from './LessonItems';

interface TranscriptTabProps {
  videoId: string;
  sentences: LessonSentence[];
  vocabBySentence: Map<number, LessonVocab[]>;
  grammarBySentence: Map<number, LessonGrammar[]>;
  highlighted: number | null;
  onHighlight: (index: number | null) => void;
  cards: SavedCardsApi;
}

export default function TranscriptTab({
  videoId,
  sentences,
  vocabBySentence,
  grammarBySentence,
  highlighted,
  onHighlight,
  cards,
}: TranscriptTabProps) {
  // Chỉ mở 1 câu mỗi lúc: mở câu mới thì câu đang mở tự đóng lại
  const [expanded, setExpanded] = useState<number | null>(null);
  const rowRefs = useRef(new Map<number, HTMLLIElement>());

  const toggleExpand = (index: number) => {
    const opening = expanded !== index;
    setExpanded(opening ? index : null);
    // Mở ra thì cuộn câu lên đầu khung để thấy ngay từ vựng & ngữ pháp bên dưới
    if (opening) {
      requestAnimationFrame(() =>
        rowRefs.current.get(index)?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      );
    }
  };

  return (
    <ol className="divide-y divide-stone-100">
      {sentences.map((s) => {
        const vocab = vocabBySentence.get(s.index) ?? [];
        const grammar = grammarBySentence.get(s.index) ?? [];
        const isOpen = expanded === s.index;
        const isHighlighted = highlighted === s.index;
        const mpCount = grammar.filter((g) => g.category === 'modalpartikel').length;
        const marks: SentenceMark[] = isOpen
          ? [
              ...vocab.map((v) => ({ target: v.target_in_sentence, kind: 'vocab' as const })),
              ...grammar.map((g) => ({
                target: g.target_in_sentence,
                kind: g.category === 'modalpartikel' ? ('modalpartikel' as const) : ('grammar' as const),
              })),
            ]
          : [];

        return (
          <li
            key={s.index}
            ref={(el) => {
              if (el) rowRefs.current.set(s.index, el);
              else rowRefs.current.delete(s.index);
            }}
            data-sentence={s.index}
            className={`scroll-mt-1 ${isHighlighted ? 'bg-amber-50' : isOpen ? 'bg-stone-50/60' : ''}`}
          >
            <div className="flex items-start">
              <button
                type="button"
                onClick={() => onHighlight(isHighlighted ? null : s.index)}
                className={`flex min-w-0 flex-1 gap-3 py-3 pl-4 text-left ${
                  isHighlighted ? 'border-l-4 border-amber-400 pl-3' : ''
                }`}
                aria-label={`Đánh dấu câu ${s.index + 1}`}
              >
                <span className="w-6 shrink-0 pt-0.5 text-right text-[11px] tabular-nums text-stone-400">
                  {s.index + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] leading-relaxed text-stone-900">
                    {isOpen ? <MarkedSentence text={s.de} marks={marks} /> : s.de}
                  </span>
                  {isOpen && (s.en?.trim() || s.vi?.trim()) && (
                    <span className="mt-1 block leading-snug">
                      {s.en?.trim() && <span className="block text-sm font-medium text-stone-800">{s.en}</span>}
                      {s.vi?.trim() && (
                        <span
                          className={
                            s.en?.trim()
                              ? 'mt-0.5 block text-xs text-stone-500'
                              : 'block text-sm font-medium text-stone-800'
                          }
                        >
                          {s.vi}
                        </span>
                      )}
                    </span>
                  )}
                </span>
              </button>

              <div className="pt-0.5">
                <SaveButton cards={cards} input={sentenceToCard(videoId, s)} variant="icon" />
              </div>

              <button
                type="button"
                onClick={() => toggleExpand(s.index)}
                aria-expanded={isOpen}
                aria-label={isOpen ? 'Thu gọn' : 'Xem dịch, từ vựng và ngữ pháp của câu'}
                className="flex shrink-0 flex-col items-center gap-0.5 py-3 pl-1 pr-3 text-stone-400 hover:text-stone-700"
              >
                <ChevronDown className={`h-5 w-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                {(vocab.length > 0 || grammar.length > 0) && (
                  <span className={`text-[10px] tabular-nums ${mpCount > 0 ? 'font-semibold text-amber-600' : ''}`}>
                    {vocab.length + grammar.length}
                  </span>
                )}
              </button>
            </div>

            {isOpen && (
              <div className="space-y-1.5 pb-3 pl-[3.25rem] pr-3">
                {vocab.length === 0 && grammar.length === 0 ? (
                  <p className="text-xs text-stone-400">Câu này không có từ vựng hay ngữ pháp được đánh dấu.</p>
                ) : (
                  <>
                    {vocab.map((v, i) => (
                      <CompactVocab
                        key={`v-${v.term}-${i}`}
                        item={v}
                        input={vocabToCard(videoId, v, s.de)}
                        cards={cards}
                      />
                    ))}
                    {grammar.map((g, i) => (
                      <CompactGrammar
                        key={`g-${g.point}-${i}`}
                        item={g}
                        input={grammarToCard(videoId, g, s.de)}
                        cards={cards}
                      />
                    ))}
                  </>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
