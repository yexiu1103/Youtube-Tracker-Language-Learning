import { useState } from 'react';
import { ChevronLeft, ChevronRight, Coffee, Flag, PauseCircle, RotateCcw } from 'lucide-react';
import { addDays } from '../../lib/srs';
import { formatShortDate } from '../../lib/videoReview';
import {
  isRestDay,
  nextTask,
  pauseOn,
  postponeShifts,
  previousTask,
  reviewDateForStage,
  type ScheduledTask,
} from '../../lib/studyPlan';
import type { StudyPlan } from '../../hooks/useStudyPlan';
import type { ReviewSchedule } from '../../hooks/useReviewSchedule';
import { useToast } from '../Toast';
import ReviewScheduleDialog from '../review/ReviewScheduleDialog';
import StudyTaskCard from './StudyTaskCard';
import StudyCardDialog from './StudyCardDialog';
import StudyVideoReviews from './StudyVideoReviews';

interface StudyDayViewProps {
  plan: StudyPlan;
  videoReview: ReviewSchedule;
  date: string;
  today: string;
  onChangeDate: (date: string) => void;
}

function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function StudyDayView({ plan, videoReview, date, today, onChangeDate }: StudyDayViewProps) {
  const toast = useToast();
  const settings = plan.settings!;
  const schedule = plan.schedule!;
  const [reviewKey, setReviewKey] = useState<string | null>(null);
  const [savingStage, setSavingStage] = useState<number | null>(null);
  const [cardTask, setCardTask] = useState<ScheduledTask | null>(null);

  const isToday = date === today;
  const day = schedule.dayOfDate(date);
  const pause = pauseOn(settings, date);
  const rest = isRestDay(settings, date);
  const beforeStart = date < settings.start_date;

  const tasks = schedule.byDate.get(date) ?? [];
  const overdue = isToday ? schedule.tasks.filter((t) => t.date < today && !plan.isDone(t.key)) : [];
  const milestones = plan.milestones.filter((m) => m.date === date);

  const reviewTasks = [...plan.progress.values()]
    .filter((p) => p.review_enabled && !p.review_mastered && p.next_review_date)
    .filter((p) => (isToday ? (p.next_review_date as string) <= today : p.next_review_date === date))
    .map((p) => ({ p, task: schedule.byKey.get(p.task_key) }))
    .filter((x): x is { p: typeof x.p; task: ScheduledTask } => Boolean(x.task));

  const videos = videoReview.scheduled.filter((v) =>
    isToday ? (v.next_review_date as string) <= today : v.next_review_date === date,
  );

  // ------------------------------------------------------------------ hành động
  const toggle = (task: ScheduledTask) => {
    if (plan.isDone(task.key)) {
      const next = nextTask(schedule, task);
      if (next && plan.isDone(next.key)) {
        toast.info(`Bài sau (${next.label}) đã hoàn thành nên không bỏ đánh dấu bài này được`);
        return;
      }
      void plan.updateTask(task.key, { completed_at: null });
      return;
    }
    const prev = previousTask(schedule, task);
    if (prev && !plan.isDone(prev.key)) {
      toast.error(`Hãy hoàn thành ${prev.track.name} – ${prev.label} (${formatShortDate(prev.date)}) trước`);
      return;
    }
    void plan.updateTask(task.key, { completed_at: new Date().toISOString() });
  };

  const postpone = async (task: ScheduledTask, target: string, mode: 'track' | 'only') => {
    const r = postponeShifts(settings, schedule, task, target, mode);
    if (!r) {
      toast.error('Bài này đã ở ngày đó rồi, hãy chọn ngày khác');
      return false;
    }
    const ok = await plan.saveSettings({ ...settings, shifts: r.shifts });
    if (ok) {
      const scope = mode === 'track' ? ` và các bài sau của ${task.track.name}` : '';
      toast.success(`Đã chuyển ${task.label}${scope} sang ${formatShortDate(r.finalDate)} (${r.days > 0 ? '+' : ''}${r.days} ngày học)`);
    }
    return ok;
  };

  const pickStage = async (stage: number) => {
    if (!reviewKey) return;
    setSavingStage(stage);
    const ok = await plan.updateTask(
      reviewKey,
      stage === 0
        ? { review_enabled: false, review_mastered: false, review_stage: 0, next_review_date: null }
        : { review_enabled: true, review_mastered: false, review_stage: stage, next_review_date: reviewDateForStage(settings, stage, today) },
    );
    setSavingStage(null);
    if (ok) setReviewKey(null);
  };

  const finishReview = async (key: string, stage: number) => {
    if (stage >= 4) {
      const ok = await plan.updateTask(key, { review_enabled: false, review_mastered: true, next_review_date: null });
      if (ok) toast.success('Đã hoàn thành ôn tập');
      return;
    }
    const next = reviewDateForStage(settings, stage + 1, today);
    const ok = await plan.updateTask(key, { review_stage: stage + 1, next_review_date: next });
    if (ok) toast.success(`Đã ôn xong mốc ${stage}. Mốc ${stage + 1}: ${formatShortDate(next)}`);
  };

  const card = (task: ScheduledTask, showDate = false) => {
    const prev = previousTask(schedule, task);
    const next = nextTask(schedule, task);
    return (
      <StudyTaskCard
        key={task.key}
        task={task}
        progress={plan.get(task.key)}
        blockedBy={prev && !plan.isDone(prev.key) ? prev : null}
        lockedDone={Boolean(next && plan.isDone(next.key))}
        today={today}
        showDate={showDate}
        onToggle={() => toggle(task)}
        onPostpone={(d, m) => postpone(task, d, m)}
        onSaveCard={() => setCardTask(task)}
        onSaveNote={(n) => plan.updateTask(task.key, { note: n || null })}
        onOpenReview={() => setReviewKey(task.key)}
      />
    );
  };

  const doneCount = tasks.filter((t) => plan.isDone(t.key)).length;
  const reviewing = reviewKey ? plan.get(reviewKey) : null;
  const sectionTitle = 'mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500';

  return (
    <div className="space-y-5">
      {/* Chọn ngày */}
      <div className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-sm ring-1 ring-stone-200/70">
        <button type="button" onClick={() => onChangeDate(addDays(date, -1))} className="rounded-full p-2 text-stone-600 hover:bg-stone-100" aria-label="Previous">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-sm font-semibold capitalize text-stone-900">{longDate(date)}</p>
          <p className="text-xs text-stone-500">
            {day !== null
              ? `${doneCount}/${tasks.length} bài`
              : beforeStart
                ? 'Chưa bắt đầu'
                : pause
                  ? 'Tạm nghỉ'
                  : rest
                    ? 'Ngày nghỉ hằng tuần'
                    : 'Đã hết lịch'}
          </p>
        </div>
        <button type="button" onClick={() => onChangeDate(addDays(date, 1))} className="rounded-full p-2 text-stone-600 hover:bg-stone-100" aria-label="Next">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      {!isToday && (
        <div className="-mt-3 text-center">
          <button type="button" onClick={() => onChangeDate(today)} className="rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50">
            Today
          </button>
        </div>
      )}

      {pause && (
        <div className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <PauseCircle className="h-6 w-6 shrink-0" />
          <p>
            Đang tạm nghỉ từ {formatShortDate(pause.from)}. Quay lại học ngày <b>{formatShortDate(pause.to)}</b>.
          </p>
        </div>
      )}
      {!pause && rest && (
        <div className="flex items-center gap-3 rounded-2xl bg-stone-100 p-4 text-sm text-stone-700">
          <Coffee className="h-6 w-6 shrink-0" />
          <p>Ngày nghỉ</p>
        </div>
      )}

      {milestones.length > 0 && (
        <div className="space-y-1 rounded-2xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
          {milestones.map((m) => (
            <p key={m.label} className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <Flag className="h-4 w-4 shrink-0" /> {m.label}
            </p>
          ))}
        </div>
      )}

      {overdue.length > 0 && (
        <section>
          <h2 className={`${sectionTitle} text-rose-600`}>Chưa hoàn thành ({overdue.length})</h2>
          <ul className="space-y-2">{overdue.map((t) => card(t, true))}</ul>
        </section>
      )}

      {tasks.length > 0 && (
        <section>
          <h2 className={sectionTitle}>Bài học ({tasks.length})</h2>
          <ul className="space-y-2">{tasks.map((t) => card(t))}</ul>
        </section>
      )}

      {reviewTasks.length > 0 && (
        <section>
          <h2 className={sectionTitle}>Ôn bài ({reviewTasks.length})</h2>
          <ul className="space-y-2">
            {reviewTasks.map(({ p, task }) => (
              <li key={task.key} className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm ring-1 ring-sky-200">
                <RotateCcw className="h-5 w-5 shrink-0 text-sky-600" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{task.track.name}</p>
                  <p className="text-sm font-medium text-stone-800">{task.label}</p>
                  <p className="text-xs text-sky-700">
                    Mốc {p.review_stage}/4
                    {(p.next_review_date as string) < today && ` · chưa hoàn thành ${formatShortDate(p.next_review_date as string)}`}
                  </p>
                  {p.note && <p className="mt-1 whitespace-pre-wrap rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-800">{p.note}</p>}
                </div>
                {task.track.link && (
                  <a href={task.track.link} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100">
                    Mở bài
                  </a>
                )}
                {isToday && (
                  <button
                    type="button"
                    onClick={() => void finishReview(task.key, p.review_stage)}
                    className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    Đã ôn
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <StudyVideoReviews videos={videos} review={videoReview} today={today} />

      {tasks.length === 0 && overdue.length === 0 && reviewTasks.length === 0 && videos.length === 0 && !rest && !pause && (
        <p className="py-6 text-center text-sm text-stone-500">Không có bài nào trong ngày này.</p>
      )}

      <StudyCardDialog task={cardTask} note={cardTask ? plan.get(cardTask.key).note : null} onClose={() => setCardTask(null)} />

      <ReviewScheduleDialog
        open={reviewKey !== null}
        activeStage={reviewing?.review_enabled ? reviewing.review_stage : 0}
        nextReviewDate={reviewing?.review_enabled ? reviewing.next_review_date : null}
        mastered={Boolean(reviewing?.review_mastered)}
        savingStage={savingStage}
        shift={null}
        onPick={(s) => void pickStage(s)}
        onClose={() => setReviewKey(null)}
      />
    </div>
  );
}
