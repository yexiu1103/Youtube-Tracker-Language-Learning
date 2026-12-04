import { useCallback, useEffect, useMemo, useState } from 'react';
import { Brain, CircleCheck, Dumbbell, PartyPopper, RotateCcw, Shuffle, X } from 'lucide-react';
import { updateCardSrs, type CardWithVideo } from '../../lib/cardsApi';
import { forgetPatch, isDue, isStruggling, rememberPatch, shuffle, type SrsPatch } from '../../lib/srs';
import { toLocalDateString } from '../../lib/date';
import { describeError } from '../../lib/supabase';
import { useToast } from '../Toast';
import { EmptyState } from '../States';
import Flashcard from './Flashcard';
import type { VideoCardGroup } from './NoteLibrary';

interface PracticeRoomProps {
  cards: CardWithVideo[];
  groups: VideoCardGroup[];
  onCardUpdated: (id: string, patch: SrsPatch) => void;
}

type SourceMode = 'all' | 'single' | 'multi';
type Scope = 'due' | 'all';

interface Session {
  queue: string[];
  total: number;
  remembered: number;
  forgot: number;
}

const radioCls = (active: boolean) =>
  `flex-1 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
    active ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50'
  }`;

export default function PracticeRoom({ cards, groups, onCardUpdated }: PracticeRoomProps) {
  const toast = useToast();
  const today = toLocalDateString();

  // ---------- Thiết lập ----------
  const [source, setSource] = useState<SourceMode>('all');
  const [singleId, setSingleId] = useState<string>(groups[0]?.videoId ?? '');
  const [multiIds, setMultiIds] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<Scope>('due');
  const [shuffleOn, setShuffleOn] = useState(true);

  // ---------- Phiên ôn ----------
  const [session, setSession] = useState<Session | null>(null);
  const [flipped, setFlipped] = useState(false);

  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  useEffect(() => {
    if (!groups.some((g) => g.videoId === singleId)) setSingleId(groups[0]?.videoId ?? '');
  }, [groups, singleId]);

  const pool = useMemo(() => {
    let selected = cards;
    if (source === 'single') selected = cards.filter((c) => c.video_id === singleId);
    else if (source === 'multi') selected = cards.filter((c) => c.video_id !== null && multiIds.has(c.video_id));
    if (scope === 'due') selected = selected.filter((c) => isDue(c, today) || isStruggling(c));
    return selected;
  }, [cards, source, singleId, multiIds, scope, today]);

  const dueTotal = useMemo(() => cards.filter((c) => isDue(c, today) || isStruggling(c)).length, [cards, today]);

  const start = () => {
    if (pool.length === 0) return;
    const ids = pool.map((c) => c.id);
    setSession({ queue: shuffleOn ? shuffle(ids) : ids, total: ids.length, remembered: 0, forgot: 0 });
    setFlipped(false);
  };

  const currentCard = session && session.queue.length > 0 ? cardById.get(session.queue[0]) ?? null : null;

  const answer = useCallback(
    (remembered: boolean) => {
      if (!session || !currentCard) return;
      const patch = remembered ? rememberPatch(currentCard, today) : forgetPatch(currentCard, today);
      onCardUpdated(currentCard.id, patch);
      updateCardSrs(currentCard.id, patch).catch((err) =>
        toast.error(`Không lưu được kết quả ôn "${currentCard.term}": ${describeError(err)}`),
      );
      const [head, ...rest] = session.queue;
      setSession({
        ...session,
        // Quên: đẩy thẻ xuống cuối hàng đợi để lặp lại ngay trong phiên
        queue: remembered ? rest : [...rest, head],
        remembered: session.remembered + (remembered ? 1 : 0),
        forgot: session.forgot + (remembered ? 0 : 1),
      });
      setFlipped(false);
    },
    [session, currentCard, today, onCardUpdated, toast],
  );

  // Phím tắt trên desktop: Space lật thẻ, 1 = Quên, 2 = Đã nhớ
  useEffect(() => {
    if (!session || !currentCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && e.key === '1') answer(false);
      else if (flipped && e.key === '2') answer(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, currentCard, flipped, answer]);

  if (cards.length === 0) {
    return (
      <EmptyState
        icon={Dumbbell}
        title="Chưa có thẻ để luyện"
        description="Lưu từ vựng hoặc ngữ pháp bằng nút ★ trong Trang học tập trước nhé."
      />
    );
  }

  // ================= PHIÊN ÔN =================
  if (session) {
    if (!currentCard) {
      return (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-stone-200/70">
          <PartyPopper className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="mt-3 text-xl font-bold text-stone-900">Hoàn thành</h2>
          <p className="mt-1 text-sm text-stone-500">{session.total} thẻ đã được ôn xong.</p>
          <div className="mx-auto mt-5 grid max-w-xs grid-cols-2 gap-2">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-2xl font-bold text-emerald-700">{session.remembered}</p>
              <p className="text-xs text-emerald-800">lần nhớ</p>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <p className="text-2xl font-bold text-rose-600">{session.forgot}</p>
              <p className="text-xs text-rose-700">lần quên</p>
            </div>
          </div>
          <div className="mt-6 flex gap-2">
            <button
              type="button"
              onClick={() => setSession(null)}
              className="flex-1 rounded-xl border border-stone-200 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              Về thiết lập
            </button>
            <button
              type="button"
              onClick={start}
              disabled={pool.length === 0}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" />
              Ôn tiếp ({pool.length})
            </button>
          </div>
        </div>
      );
    }

    const done = session.total - new Set(session.queue).size;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSession(null)}
            className="rounded-full p-2 text-stone-500 hover:bg-stone-200/60"
            aria-label="Kết thúc phiên ôn"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="flex-1">
            <div className="h-2 overflow-hidden rounded-full bg-stone-200">
              <div
                className="h-full rounded-full bg-emerald-500 transition-[width]"
                style={{ width: `${(done / session.total) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-stone-500">
              Xong {done}/{session.total} · còn {session.queue.length} lượt · nhớ {session.remembered} · quên{' '}
              {session.forgot}
            </p>
          </div>
        </div>

        <Flashcard card={currentCard} flipped={flipped} onFlip={() => setFlipped((f) => !f)} />

        {/* Chạm vào thẻ để lật; lật rồi mới hiện 2 nút trả lời */}
        {flipped && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => answer(false)}
              className="flex flex-col items-center rounded-2xl bg-rose-600 py-3.5 font-semibold text-white shadow-sm hover:bg-rose-700 active:scale-[0.98]"
            >
              <span className="inline-flex items-center gap-1.5">
                <RotateCcw className="h-4 w-4" /> Quên
              </span>
              <span className="text-[11px] font-normal text-rose-100">về thẻ 1 · move to last</span>
            </button>
            <button
              type="button"
              onClick={() => answer(true)}
              className="flex flex-col items-center rounded-2xl bg-emerald-700 py-3.5 font-semibold text-white shadow-sm hover:bg-emerald-800 active:scale-[0.98]"
            >
              <span className="inline-flex items-center gap-1.5">
                <CircleCheck className="h-4 w-4" /> Đã nhớ
              </span>
              <span className="text-[11px] font-normal text-emerald-100">
                {rememberPatch(currentCard, today).next_review_date.split('-').reverse().slice(0, 2).join('/')}
              </span>
            </button>
          </div>
        )}
      </div>
    );
  }

  // ================= THIẾT LẬP =================
  const toggleMulti = (id: string) =>
    setMultiIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
        <p className="flex items-center gap-2 font-semibold">
          <Brain className="h-5 w-5" />
          {dueTotal} thẻ đến hạn / hay quên
        </p>
        <p className="mt-0.5 text-sm text-emerald-800">Trên tổng {cards.length} thẻ đã lưu.</p>
      </div>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-stone-700">Nguồn thẻ</h3>
        <div className="flex gap-2">
          <button type="button" className={radioCls(source === 'all')} onClick={() => setSource('all')}>
            Tất cả video
          </button>
          <button type="button" className={radioCls(source === 'single')} onClick={() => setSource('single')}>
            1 video
          </button>
          <button type="button" className={radioCls(source === 'multi')} onClick={() => setSource('multi')}>
            Nhiều video
          </button>
        </div>

        {source === 'single' && (
          <select
            value={singleId}
            onChange={(e) => setSingleId(e.target.value)}
            className="mt-3 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-base outline-none focus:border-emerald-500 sm:text-sm"
            aria-label="Chọn video"
          >
            {groups.map((g) => (
              <option key={g.videoId} value={g.videoId}>
                {g.title} ({g.cards.length} thẻ)
              </option>
            ))}
          </select>
        )}

        {source === 'multi' && (
          <div className="mt-3 rounded-xl bg-white ring-1 ring-stone-200">
            <div className="flex items-center justify-between border-b border-stone-100 px-3 py-2 text-xs">
              <span className="text-stone-500">Đã chọn {multiIds.size} video</span>
              <button
                type="button"
                onClick={() =>
                  setMultiIds(multiIds.size === groups.length ? new Set() : new Set(groups.map((g) => g.videoId)))
                }
                className="font-medium text-emerald-700"
              >
                {multiIds.size === groups.length ? 'Bỏ chọn hết' : 'Chọn hết'}
              </button>
            </div>
            <ul className="max-h-64 overflow-y-auto">
              {groups.map((g) => (
                <li key={g.videoId}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-stone-50">
                    <input
                      type="checkbox"
                      checked={multiIds.has(g.videoId)}
                      onChange={() => toggleMulti(g.videoId)}
                      className="h-4 w-4 shrink-0 accent-emerald-700"
                    />
                    <span className="min-w-0 flex-1 truncate text-sm text-stone-800">{g.title}</span>
                    <span className="shrink-0 text-xs tabular-nums text-stone-400">{g.cards.length}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-stone-700">Phạm vi ôn</h3>
        <div className="flex gap-2">
          <button type="button" className={radioCls(scope === 'due')} onClick={() => setScope('due')}>
            Chỉ thẻ đến hạn / hay quên
          </button>
          <button type="button" className={radioCls(scope === 'all')} onClick={() => setScope('all')}>
            Tất cả thẻ đã chọn
          </button>
        </div>
        <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={shuffleOn}
            onChange={(e) => setShuffleOn(e.target.checked)}
            className="h-4 w-4 accent-emerald-700"
          />
          <Shuffle className="h-4 w-4 text-stone-400" />
          Xáo trộn thứ tự thẻ
        </label>
      </section>

      <button
        type="button"
        onClick={start}
        disabled={pool.length === 0}
        className="w-full rounded-2xl bg-emerald-700 py-4 text-base font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {pool.length > 0 ? `Bắt đầu ôn ${pool.length} thẻ` : 'Không có thẻ phù hợp bộ lọc'}
      </button>
      {pool.length === 0 && scope === 'due' && (
        <p className="-mt-3 text-center text-xs text-stone-500">
          Không có thẻ đến hạn. Chọn “Tất cả thẻ đã chọn” để ôn thêm.
        </p>
      )}
    </div>
  );
}
