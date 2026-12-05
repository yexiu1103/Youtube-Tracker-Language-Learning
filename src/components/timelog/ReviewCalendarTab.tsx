import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CalendarX2, CheckCircle2, ChevronDown, Loader2 } from 'lucide-react';
import { describeError } from '../../lib/supabase';
import { toLocalDateString } from '../../lib/date';
import { addDays } from '../../lib/srs';
import {
  CANCEL_REVIEW_PATCH,
  findAvailableReviewDate,
  formatShortDate,
  updateVideoReview,
  type ReviewVideo,
} from '../../lib/videoReview';
import { useLanguage } from '../../hooks/useLanguage';
import { useReviewSchedule } from '../../hooks/useReviewSchedule';
import { useToast } from '../Toast';
import { LoadingState } from '../States';
import MonthCalendar from './MonthCalendar';

interface MoveNotice {
  title: string;
  targetDate: string;
  finalDate: string;
}

export default function ReviewCalendarTab() {
  const toast = useToast();
  const { language } = useLanguage();
  const review = useReviewSchedule(language);
  const today = toLocalDateString();
  const now = new Date();

  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selected, setSelected] = useState(today);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<MoveNotice | null>(null);
  const [showMastered, setShowMastered] = useState(false);

  const counts = review.countsExcluding();
  const nearestFree = findAvailableReviewDate(addDays(today, 1), counts).finalDate;
  const onSelected = review.scheduled.filter((v) => v.next_review_date === selected);

  const changeMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const handleChangeDate = async (video: ReviewVideo, newDate: string) => {
    if (!newDate) return;
    setNotice(null);
    setBusyId(video.id);
    try {
      const result = findAvailableReviewDate(newDate, review.countsExcluding(video.id));
      await updateVideoReview(video.id, {
        review_enabled: true,
        review_mastered: false,
        review_stage: Math.max(1, video.review_stage),
        next_review_date: result.finalDate,
      });
      review.patchLocal(video.id, { next_review_date: result.finalDate });
      setEditingId(null);
      if (result.wasShifted) setNotice({ title: video.title, targetDate: newDate, finalDate: result.finalDate });
    } catch (err) {
      toast.error(`Không đổi được ngày ôn: ${describeError(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (video: ReviewVideo) => {
    setNotice(null);
    setBusyId(video.id);
    try {
      await updateVideoReview(video.id, CANCEL_REVIEW_PATCH);
      review.patchLocal(video.id, CANCEL_REVIEW_PATCH);
      toast.info('Đã hủy lịch ôn tập');
    } catch (err) {
      toast.error(`Không hủy được lịch ôn: ${describeError(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  if (review.loading) return <LoadingState label="Đang tải lịch ôn tập..." />;

  return (
    <div className="space-y-4">
      <p className="flex items-center gap-1.5 text-sm text-stone-600">
        <CalendarClock className="h-4 w-4 text-sky-600" />
        Ngày trống gần nhất: <span className="font-semibold text-stone-900">{formatShortDate(nearestFree)}</span>
      </p>

      <MonthCalendar
        year={view.year}
        month={view.month}
        today={today}
        selected={selected}
        onSelect={setSelected}
        onPrev={() => changeMonth(-1)}
        onNext={() => changeMonth(1)}
        dayClass={(date) => (counts[date] ? 'bg-sky-50 text-sky-900' : 'bg-stone-50 text-stone-500')}
        dayBadge={(date) =>
          counts[date] ? <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-sky-500" aria-hidden="true" /> : null
        }
        dayLabel={(date) => `Ngày ${Number(date.slice(8))}, ${counts[date] ?? 0} video ôn tập`}
      />

      {notice && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert">
          Ngày {formatShortDate(notice.targetDate)} đã có video ôn tập. “{notice.title}” đã được chuyển sang ngày trống gần
          nhất: {formatShortDate(notice.finalDate)}.
        </div>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
        <h2 className="text-sm font-semibold text-stone-900">Video ôn ngày {formatShortDate(selected)}</h2>
        {onSelected.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Không có video ôn tập trong ngày này.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {onSelected.map((v) => {
              const busy = busyId === v.id;
              return (
                <li key={v.id} className="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200/70">
                  <Link to={`/watch/${v.id}`} className="line-clamp-2 text-sm font-medium leading-snug text-stone-900 hover:underline">
                    {v.title}
                  </Link>
                  <span className="mt-1 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                    Mốc {v.review_stage}/4
                  </span>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {editingId === v.id ? (
                      <input
                        type="date"
                        min={today}
                        defaultValue={v.next_review_date ?? today}
                        autoFocus
                        disabled={busy}
                        onChange={(e) => void handleChangeDate(v, e.target.value)}
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-sky-500"
                        aria-label="Chọn ngày ôn mới"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingId(v.id)}
                        disabled={busy}
                        className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100 disabled:opacity-50"
                      >
                        Đổi ngày
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCancel(v)}
                      disabled={busy}
                      className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CalendarX2 className="h-3.5 w-3.5" />}
                      Hủy lịch
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/70">
        <button
          type="button"
          onClick={() => setShowMastered((s) => !s)}
          aria-expanded={showMastered}
          className="flex w-full items-center justify-between gap-2 p-4 text-left text-sm font-semibold text-stone-900"
        >
          Video đã hoàn thành ôn tập ({review.mastered.length})
          <ChevronDown className={`h-4 w-4 text-stone-400 transition-transform ${showMastered ? 'rotate-180' : ''}`} />
        </button>
        {showMastered && (
          <ul className="divide-y divide-stone-100 border-t border-stone-100 px-4">
            {review.mastered.length === 0 ? (
              <li className="py-4 text-center text-sm text-stone-500">Chưa có video nào hoàn thành 4 mốc.</li>
            ) : (
              review.mastered.map((v) => (
                <li key={v.id}>
                  <Link to={`/watch/${v.id}`} className="flex items-center gap-2 py-2.5 hover:bg-stone-50">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="min-w-0 flex-1 truncate text-sm text-stone-800">{v.title}</span>
                    {v.last_reviewed_at && (
                      <span className="shrink-0 text-xs text-stone-500">
                        {formatShortDate(toLocalDateString(new Date(v.last_reviewed_at)))}
                      </span>
                    )}
                  </Link>
                </li>
              ))
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
