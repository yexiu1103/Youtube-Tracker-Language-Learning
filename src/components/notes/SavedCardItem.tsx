import { Trash2 } from 'lucide-react';
import type { CardWithVideo } from '../../lib/cardsApi';
import { HighlightedSentence, Meanings, TypeBadge } from '../watch/LessonItems';

interface SavedCardItemProps {
  card: CardWithVideo;
  onDelete: (card: CardWithVideo) => void;
}

function formatReview(date: string): string {
  // "2026-12-08" -> "08/12" (giống cách ghi ngày ở phòng Luyện tập)
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

export default function SavedCardItem({ card, onDelete }: SavedCardItemProps) {
  const isMP = card.card_type === 'modalpartikel';
  return (
    <li
      className={`rounded-xl p-3 ring-1 ${isMP ? 'border-l-4 border-amber-400 bg-amber-50/70 ring-amber-200' : 'bg-white ring-stone-200/80'}`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-stone-900">{card.term}</span>
            <TypeBadge type={card.card_type} />
          </div>
          <Meanings en={card.meaning_en} vi={card.meaning_vi} size="md" className="mt-1" />
          {card.explanation_vi && <p className="mt-1 text-sm leading-relaxed text-stone-800">{card.explanation_vi}</p>}
        </div>
        <button
          type="button"
          onClick={() => onDelete(card)}
          className="shrink-0 rounded-full p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
          aria-label={`Xóa thẻ ${card.term}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {card.nuance && (
        <p className={`mt-2 rounded-lg px-2 py-1.5 text-xs ${isMP ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700'}`}>
          <span className="font-semibold">Sắc thái: </span>
          {card.nuance}
        </p>
      )}
      {card.note && <p className="mt-2 text-xs italic text-stone-600">{card.note}</p>}
      {card.context_sentence && card.context_sentence !== card.term && (
        <HighlightedSentence
          text={card.context_sentence}
          target={card.target_in_sentence ?? undefined}
          className="mt-2 border-l-2 border-stone-200 pl-2 text-xs leading-relaxed text-stone-600"
        />
      )}
      <p className="mt-2 text-[11px] text-stone-400">
        Thẻ {card.box_level}/5 · ôn lại {formatReview(card.next_review_date)}
        {card.wrong_count > 0 && ` · sai ${card.wrong_count} lần`}
      </p>
    </li>
  );
}
