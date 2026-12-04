import { useEffect, useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import type { CardWithVideo } from '../../lib/cardsApi';
import { splitCloze } from '../../lib/srs';
import { Meanings } from '../watch/LessonItems';

interface FlashcardProps {
  card: CardWithVideo;
  flipped: boolean;
  onFlip: () => void;
}

const CLOZE_TYPES = new Set(['modalpartikel', 'phrase']);

/** Thẻ có hiển thị dạng Cloze Test không (modalpartikel / phrase có target khớp câu gốc). */
export function getCloze(card: CardWithVideo) {
  if (!CLOZE_TYPES.has(card.card_type)) return null;
  return splitCloze(card.context_sentence, card.target_in_sentence);
}

export default function Flashcard({ card, flipped, onFlip }: FlashcardProps) {
  const [hint, setHint] = useState(false);
  useEffect(() => setHint(false), [card.id]);

  const cloze = getCloze(card);
  const isSentence = card.card_type === 'sentence';
  const hasContext = Boolean(card.context_sentence && card.context_sentence !== card.term);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onFlip}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onFlip();
      }}
      aria-label={flipped ? 'Mặt sau thẻ. Bấm để lật lại' : 'Mặt trước thẻ. Bấm để lật'}
      className={`relative flex min-h-[18rem] cursor-pointer select-none flex-col rounded-3xl p-5 shadow-md ring-1 transition-colors sm:p-7 ${
        flipped ? 'bg-white ring-emerald-200' : 'bg-stone-900 text-white ring-stone-800'
      }`}
    >
      {!flipped ? (
        // ================= MẶT TRƯỚC =================
        <div className="flex flex-1 flex-col justify-center py-6 text-center">
          {cloze ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-300">Điền vào chỗ trống</p>
              <p className="mt-4 text-xl leading-relaxed sm:text-2xl">
                {cloze.before}
                <span className="mx-1 whitespace-nowrap rounded-md bg-amber-400/20 px-2 font-semibold text-amber-300">
                  [ ___ ]
                </span>
                {cloze.after}
              </p>
              {(card.nuance || card.meaning_vi) && (
                <p className="mx-auto mt-5 max-w-md rounded-xl bg-white/10 px-3 py-2 text-sm text-stone-200">
                  <span className="font-semibold text-stone-100">Gợi ý: </span>
                  {card.nuance || card.meaning_vi}
                </p>
              )}
            </>
          ) : (
            <>
              <p
                className={
                  isSentence
                    ? 'text-xl font-semibold leading-relaxed sm:text-2xl'
                    : 'text-3xl font-bold leading-tight sm:text-4xl'
                }
              >
                {card.term}
              </p>
              {hasContext &&
                (hint ? (
                  <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-stone-300">{card.context_sentence}</p>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHint(true);
                    }}
                    className="mx-auto mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-stone-200 hover:bg-white/20"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    Gợi ý: hiện câu gốc
                  </button>
                ))}
            </>
          )}
        </div>
      ) : (
        // ================= MẶT SAU =================
        <div className="flex flex-1 flex-col gap-3 py-4 text-stone-800">
          {cloze ? (
            <>
              <p className="text-lg leading-relaxed sm:text-xl">
                {cloze.before}
                <mark className="rounded bg-emerald-200 px-1 font-semibold text-emerald-950">{cloze.answer}</mark>
                {cloze.after}
              </p>
              <p className="text-sm font-semibold text-stone-900">{card.term}</p>
            </>
          ) : (
            <p className={isSentence ? 'text-lg font-semibold leading-relaxed text-stone-900' : 'text-2xl font-bold text-stone-900'}>
              {card.term}
            </p>
          )}

          <Meanings en={card.meaning_en} vi={card.meaning_vi} size="lg" />
          {card.explanation_vi && <p className="text-sm leading-relaxed">{card.explanation_vi}</p>}
          {card.nuance && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <span className="font-semibold">Sắc thái: </span>
              {card.nuance}
            </p>
          )}
          {card.note && <p className="text-sm italic text-stone-600">{card.note}</p>}
          {!cloze && hasContext && (
            <p className="border-l-2 border-emerald-300 pl-3 text-sm leading-relaxed text-stone-600">
              {card.context_sentence}
            </p>
          )}
          <p className="mt-auto inline-flex items-center gap-1 pt-2 text-[11px] text-stone-400">
            <RotateCcw className="h-3 w-3" /> Chạm để xem lại mặt trước
          </p>
        </div>
      )}
    </div>
  );
}
