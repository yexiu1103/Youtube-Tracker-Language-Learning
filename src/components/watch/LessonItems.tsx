import { Loader2, Star } from 'lucide-react';
import type { CardType, LessonGrammar, LessonVocab } from '../../types';
import type { NewCardInput } from '../../lib/cardsApi';
import type { SavedCardsApi } from '../../hooks/useSavedCards';
import { useLanguage } from '../../hooks/useLanguage';

// ---------- Badge loại thẻ ----------
const BADGE: Record<CardType, { label: string; className: string }> = {
  vocab: { label: 'Từ vựng', className: 'bg-stone-100 text-stone-700' },
  phrase: { label: 'Cụm từ', className: 'bg-sky-100 text-sky-800' },
  verb_prep: { label: 'Động từ', className: 'bg-indigo-100 text-indigo-800' },
  modalpartikel: { label: 'Modalpartikel', className: 'bg-amber-400 text-amber-950 font-bold' },
  grammar: { label: 'Ngữ pháp', className: 'bg-emerald-100 text-emerald-800' },
  syntax: { label: 'Cú pháp', className: 'bg-violet-100 text-violet-800' },
  sentence: { label: 'Câu', className: 'bg-rose-100 text-rose-800' },
};

export function TypeBadge({ type }: { type: CardType }) {
  const { config } = useLanguage();
  const b = BADGE[type] ?? BADGE.vocab;
  // 'modalpartikel' hiển thị theo ngôn ngữ: Đức "Modalpartikel", Nhật "Trợ từ"
  const label = type === 'modalpartikel' ? config.particleLabel : b.label;
  return (
    <span className={`inline-block shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${b.className}`}>
      {label}
    </span>
  );
}

// ---------- Nghĩa Anh / Việt: tiếng Anh ưu tiên (trên, to, đậm), tiếng Việt phụ (dưới, nhỏ, nhạt) ----------
const MEANING_SIZE = {
  sm: { en: 'text-sm font-medium', vi: 'text-xs' },
  md: { en: 'text-base font-medium', vi: 'text-sm' },
  lg: { en: 'text-lg font-semibold', vi: 'text-sm' },
} as const;

export function Meanings({
  en,
  vi,
  size = 'md',
  className = '',
}: {
  en?: string | null;
  vi?: string | null;
  size?: keyof typeof MEANING_SIZE;
  className?: string;
}) {
  const enText = en?.trim();
  const viText = vi?.trim();
  if (!enText && !viText) return null;
  const s = MEANING_SIZE[size];
  return (
    <div className={`leading-snug ${className}`}>
      {enText && <p className={`${s.en} text-stone-900`}>{enText}</p>}
      {/* Không có tiếng Anh (vd. prompt tiếng Nhật để en rỗng) → tiếng Việt thành dòng chính */}
      {viText && (
        <p className={enText ? `${s.vi} mt-0.5 text-stone-500` : `${s.en} text-stone-900`}>{viText}</p>
      )}
    </div>
  );
}

// ---------- Câu có tô sáng target ----------
export function HighlightedSentence({ text, target, className = '' }: { text: string; target?: string; className?: string }) {
  const t = target?.trim();
  let idx = t ? text.indexOf(t) : -1;
  if (t && idx === -1) idx = text.toLowerCase().indexOf(t.toLowerCase());
  if (!t || idx === -1) return <p className={className}>{text}</p>;
  return (
    <p className={className}>
      {text.slice(0, idx)}
      <mark className="rounded bg-amber-200/70 px-0.5 text-inherit">{text.slice(idx, idx + t.length)}</mark>
      {text.slice(idx + t.length)}
    </p>
  );
}

// ---------- Câu có tô nhiều chữ cần học (dùng trong Transcript khi mở rộng) ----------
export interface SentenceMark {
  target: string;
  kind: 'vocab' | 'modalpartikel' | 'grammar';
}

const MARK_CLASS: Record<SentenceMark['kind'], string> = {
  vocab: 'rounded-sm bg-emerald-100 text-emerald-950 underline decoration-emerald-500 decoration-2 underline-offset-2',
  modalpartikel: 'rounded-sm bg-amber-300 px-0.5 font-semibold text-amber-950',
  grammar: 'rounded-sm bg-violet-100 text-violet-950 underline decoration-violet-400 decoration-dotted decoration-2 underline-offset-2',
};

/** Tô màu lần xuất hiện đầu tiên của mỗi target trong câu (bỏ qua chỗ chồng lấn). */
export function MarkedSentence({ text, marks }: { text: string; marks: SentenceMark[] }) {
  const ranges: { start: number; end: number; kind: SentenceMark['kind'] }[] = [];
  const lower = text.toLowerCase();
  // Ưu tiên Modalpartikel, rồi từ vựng, rồi ngữ pháp; target dài trước để không bị cắt vụn
  const order = { modalpartikel: 0, vocab: 1, grammar: 2 } as const;
  const sorted = [...marks]
    .filter((m) => m.target.trim())
    .sort((a, b) => order[a.kind] - order[b.kind] || b.target.length - a.target.length);
  for (const m of sorted) {
    const t = m.target.trim();
    let from = 0;
    while (from < text.length) {
      let idx = text.indexOf(t, from);
      if (idx === -1) idx = lower.indexOf(t.toLowerCase(), from);
      if (idx === -1) break;
      const end = idx + t.length;
      if (!ranges.some((r) => idx < r.end && end > r.start)) {
        ranges.push({ start: idx, end, kind: m.kind });
        break;
      }
      from = idx + 1;
    }
  }
  ranges.sort((a, b) => a.start - b.start);

  const parts: JSX.Element[] = [];
  let cursor = 0;
  ranges.forEach((r, i) => {
    if (r.start > cursor) parts.push(<span key={`t${i}`}>{text.slice(cursor, r.start)}</span>);
    parts.push(
      <mark key={`m${i}`} className={MARK_CLASS[r.kind]}>
        {text.slice(r.start, r.end)}
      </mark>,
    );
    cursor = r.end;
  });
  if (cursor < text.length) parts.push(<span key="rest">{text.slice(cursor)}</span>);
  return <>{parts}</>;
}

// ---------- Nút ★ Lưu ----------
interface SaveButtonProps {
  cards: SavedCardsApi;
  input: NewCardInput;
  /** 'icon' = chỉ ngôi sao (dùng trên dòng Transcript) */
  variant?: 'pill' | 'icon';
  label?: string;
}

export function SaveButton({ cards, input, variant = 'pill', label = 'Lưu' }: SaveButtonProps) {
  const saved = cards.isSaved(input);
  const busy = cards.isBusy(input);

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          void cards.toggle(input);
        }}
        disabled={busy}
        aria-pressed={saved}
        aria-label={saved ? 'Bỏ lưu câu này' : 'Lưu câu này vào ôn tập'}
        title={saved ? 'Bấm để bỏ lưu câu' : 'Lưu câu vào ôn tập'}
        className={`flex shrink-0 items-center justify-center rounded-full p-2.5 transition-colors disabled:opacity-60 ${
          saved ? 'text-amber-500 hover:bg-amber-50' : 'text-stone-300 hover:bg-stone-100 hover:text-stone-500'
        }`}
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Star className={`h-4 w-4 ${saved ? 'fill-amber-400' : ''}`} />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void cards.toggle(input);
      }}
      disabled={busy}
      aria-pressed={saved}
      title={saved ? 'Bấm để bỏ lưu' : 'Lưu vào Ghi chú'}
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60 ${
        saved
          ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
          : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'
      }`}
    >
      {busy ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Star className={`h-3.5 w-3.5 ${saved ? 'fill-amber-500 text-amber-500' : ''}`} />
      )}
      {saved ? 'Đã lưu' : label}
    </button>
  );
}

// ---------- Dòng gọn cho phần xổ xuống trong Transcript ----------
export function CompactVocab({ item, input, cards }: { item: LessonVocab; input: NewCardInput; cards: SavedCardsApi }) {
  return (
    <div className="flex items-start gap-2 rounded-lg bg-emerald-50/60 px-2.5 py-2 ring-1 ring-emerald-100">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-stone-900">{item.term}</span>
          <TypeBadge type={item.type} />
        </div>
        <Meanings en={item.meaning_en} vi={item.meaning_vi} size="sm" className="mt-0.5" />
        {item.note && <p className="mt-0.5 text-[11px] italic leading-snug text-stone-500">{item.note}</p>}
      </div>
      <SaveButton cards={cards} input={input} />
    </div>
  );
}

export function CompactGrammar({ item, input, cards }: { item: LessonGrammar; input: NewCardInput; cards: SavedCardsApi }) {
  const isMP = item.category === 'modalpartikel';
  return (
    <div
      className={`flex items-start gap-2 rounded-lg px-2.5 py-2 ring-1 ${
        isMP ? 'border-l-4 border-amber-400 bg-amber-50 ring-amber-200' : 'bg-violet-50/60 ring-violet-100'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-stone-900">{item.point}</span>
          <TypeBadge type={item.category} />
        </div>
        {item.explanation_vi && <p className="mt-0.5 text-xs leading-snug text-stone-700">{item.explanation_vi}</p>}
        {item.nuance && (
          <p className={`mt-1 text-[11px] leading-snug ${isMP ? 'text-amber-900' : 'text-stone-500'}`}>
            <span className="font-semibold">Sắc thái: </span>
            {item.nuance}
          </p>
        )}
      </div>
      <SaveButton cards={cards} input={input} />
    </div>
  );
}

// ---------- Mục từ vựng ----------
interface VocabItemProps {
  item: LessonVocab;
  context: string;
  input: NewCardInput;
  cards: SavedCardsApi;
  showContext?: boolean;
}

export function VocabItem({ item, context, input, cards, showContext = false }: VocabItemProps) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200/80">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-stone-900">{item.term}</span>
            <TypeBadge type={item.type} />
            {item.manual && <span className="text-[10px] text-stone-400">(thủ công)</span>}
          </div>
          <Meanings en={item.meaning_en} vi={item.meaning_vi} size="md" className="mt-1" />
        </div>
        <SaveButton cards={cards} input={input} />
      </div>
      {item.note && <p className="mt-2 text-xs italic text-stone-600">{item.note}</p>}
      {showContext && context && (
        <HighlightedSentence
          text={context}
          target={item.target_in_sentence}
          className="mt-2 border-l-2 border-stone-200 pl-2 text-xs leading-relaxed text-stone-600"
        />
      )}
    </div>
  );
}

// ---------- Mục ngữ pháp / Modalpartikel ----------
interface GrammarItemProps {
  item: LessonGrammar;
  context: string;
  input: NewCardInput;
  cards: SavedCardsApi;
  showContext?: boolean;
}

export function GrammarItem({ item, context, input, cards, showContext = false }: GrammarItemProps) {
  const isMP = item.category === 'modalpartikel';
  return (
    <div
      className={`rounded-xl p-3 ring-1 ${
        isMP ? 'border-l-4 border-amber-400 bg-amber-50/70 ring-amber-200' : 'bg-white ring-stone-200/80'
      }`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-stone-900">{item.point}</span>
            <TypeBadge type={item.category} />
          </div>
          {item.explanation_vi && <p className="mt-1 text-sm leading-relaxed text-stone-800">{item.explanation_vi}</p>}
        </div>
        <SaveButton cards={cards} input={input} />
      </div>
      {item.nuance && (
        <p className={`mt-2 rounded-lg px-2 py-1.5 text-xs ${isMP ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-700'}`}>
          <span className="font-semibold">Sắc thái: </span>
          {item.nuance}
        </p>
      )}
      {showContext && context && (
        <HighlightedSentence
          text={context}
          target={item.target_in_sentence}
          className="mt-2 border-l-2 border-stone-200 pl-2 text-xs leading-relaxed text-stone-600"
        />
      )}
    </div>
  );
}
