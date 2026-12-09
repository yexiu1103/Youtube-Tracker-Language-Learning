import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, GraduationCap, NotebookPen, PlayCircle } from 'lucide-react';
import type { CardWithVideo } from '../../lib/cardsApi';
import { fallbackThumbnail } from '../../lib/youtubeApi';
import { EmptyState } from '../States';
import FilterChips from '../watch/FilterChips';
import SavedCardItem from './SavedCardItem';

/** Nhóm ảo cho thẻ lưu từ Lịch học (không gắn video) */
export const STUDY_GROUP_ID = '__study__';

/** Mã nhóm của thẻ: id video, hoặc STUDY_GROUP_ID nếu thẻ lưu từ Lịch học */
export function groupIdOf(c: { video_id: string | null }): string {
  return c.video_id ?? STUDY_GROUP_ID;
}

export interface VideoCardGroup {
  videoId: string;
  title: string;
  youtubeVideoId: string | null;
  thumbnailUrl: string | null;
  cards: CardWithVideo[];
}

const VOCAB_TYPES = new Set(['vocab', 'phrase', 'verb_prep']);

type CardKind = 'vocab' | 'grammar' | 'sentence';

function kindOf(c: CardWithVideo): CardKind {
  if (c.card_type === 'sentence') return 'sentence';
  return VOCAB_TYPES.has(c.card_type) ? 'vocab' : 'grammar';
}

function countKinds(cards: CardWithVideo[]): Record<CardKind, number> {
  const counts = { vocab: 0, grammar: 0, sentence: 0 };
  for (const c of cards) counts[kindOf(c)]++;
  return counts;
}

/** "3 từ vựng · 2 ngữ pháp · 1 câu" (bỏ phần bằng 0, trừ khi tất cả đều 0) */
function summary(counts: Record<CardKind, number>): string {
  const parts = [
    counts.vocab ? `${counts.vocab} từ vựng` : '',
    counts.grammar ? `${counts.grammar} ngữ pháp` : '',
    counts.sentence ? `${counts.sentence} câu` : '',
  ].filter(Boolean);
  return parts.join(' · ') || '0 thẻ';
}

/** Gom thẻ theo video, video có thẻ mới nhất lên đầu. */
export function groupCardsByVideo(cards: CardWithVideo[]): VideoCardGroup[] {
  const map = new Map<string, VideoCardGroup>();
  for (const c of cards) {
    const id = groupIdOf(c);
    let g = map.get(id);
    if (!g) {
      g = {
        videoId: id,
        title: c.video_id ? c.video?.title ?? 'Video đã bị xóa' : 'Lịch học (lỗi sai & ghi chú)',
        youtubeVideoId: c.video?.youtube_video_id ?? null,
        thumbnailUrl: c.video?.thumbnail_url ?? null,
        cards: [],
      };
      map.set(id, g);
    }
    g.cards.push(c);
  }
  const latest = (g: VideoCardGroup) => g.cards.reduce((m, c) => (c.created_at > m ? c.created_at : m), '');
  return [...map.values()].sort((a, b) => latest(b).localeCompare(latest(a)));
}

interface NoteLibraryProps {
  groups: VideoCardGroup[];
  onDelete: (card: CardWithVideo) => void;
}

type Filter = 'all' | CardKind;

export default function NoteLibrary({ groups, onDelete }: NoteLibraryProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const selected = useMemo(() => groups.find((g) => g.videoId === selectedId) ?? null, [groups, selectedId]);

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={NotebookPen}
        title="Ghi chú đang trống"
        description="Vào Trang học tập của video và bấm ★ Lưu ở từ vựng hoặc ngữ pháp để thêm thẻ."
        action={
          <Link to="/" className="inline-block rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
            Mở Thư viện
          </Link>
        }
      />
    );
  }

  // ---------- Chi tiết 1 video ----------
  if (selected) {
    const counts = countKinds(selected.cards);
    const items = filter === 'all' ? selected.cards : selected.cards.filter((c) => kindOf(c) === filter);

    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setFilter('all');
          }}
          className="-ml-2 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
        >
          <ChevronLeft className="h-4 w-4" />
          Tất cả video
        </button>

        <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
          <p className="line-clamp-2 font-semibold leading-snug text-stone-900">{selected.title}</p>
          <p className="mt-1 text-xs text-stone-500">{summary(counts)}</p>
          {selected.videoId !== STUDY_GROUP_ID && (
          <Link
            to={`/watch/${selected.videoId}`}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <PlayCircle className="h-4 w-4" />
            Xem lại video
          </Link>
          )}
        </div>

        <FilterChips<Filter>
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `Tất cả (${selected.cards.length})` },
            { value: 'vocab', label: `Từ vựng (${counts.vocab})` },
            { value: 'grammar', label: `Ngữ pháp (${counts.grammar})` },
            { value: 'sentence', label: `Câu (${counts.sentence})` },
          ]}
        />

        <ul className="space-y-2">
          {items.map((c) => (
            <SavedCardItem key={c.id} card={c} onDelete={onDelete} />
          ))}
        </ul>
      </div>
    );
  }

  // ---------- Danh sách video ----------
  return (
    <ul className="space-y-2">
      {groups.map((g) => {
        return (
          <li key={g.videoId}>
            <button
              type="button"
              onClick={() => setSelectedId(g.videoId)}
              className="flex w-full items-center gap-3 rounded-xl bg-white p-2 text-left shadow-sm ring-1 ring-stone-200/70 hover:bg-stone-50"
            >
              <div className="aspect-video w-24 shrink-0 overflow-hidden rounded-lg bg-stone-200 sm:w-28">
                {g.videoId === STUDY_GROUP_ID && (
                  <div className="flex h-full w-full items-center justify-center bg-emerald-50">
                    <GraduationCap className="h-7 w-7 text-emerald-600" />
                  </div>
                )}
                {(g.thumbnailUrl || g.youtubeVideoId) && (
                  <img
                    src={g.thumbnailUrl || fallbackThumbnail(g.youtubeVideoId!)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-800">{g.title}</p>
                <p className="mt-1 text-xs text-stone-500">{summary(countKinds(g.cards))}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-300" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
