import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Coffee, PauseCircle, Plus, RotateCcw } from 'lucide-react';
import { addDays } from '../../lib/srs';
import { formatShortDate } from '../../lib/videoReview';
import {
  CUSTOM_PREFIX,
  groupOfTrack,
  CUSTOM_TRACK_PREFIX,
  isCustomKey,
  isRestDay,
  type CustomTrack,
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
import ConfirmDialog from '../ConfirmDialog';
import MultiDatePickerDialog from './MultiDatePickerDialog';
import StudyTrackDialog from './StudyTrackDialog';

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
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLink, setNewLink] = useState('');
  const [newDates, setNewDates] = useState<string[]>([date]);
  const [newTrack, setNewTrack] = useState('');
  const [trackDialogOpen, setTrackDialogOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [deleting, setDeleting] = useState<ScheduledTask | null>(null);

  const isToday = date === today;
  const day = schedule.dayOfDate(date);
  const pause = pauseOn(settings, date);
  const rest = isRestDay(settings, date);
  const beforeStart = date < settings.start_date;
  const hasPreset = schedule.tracks.some((t) => !t.custom);

  const tasks = schedule.byDate.get(date) ?? [];
  const overdue = isToday ? schedule.tasks.filter((t) => t.date < today && !plan.isDone(t.key)) : [];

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

  // Giáo trình để gắn bài mới, xếp theo nhóm như trang Giáo trình
  const trackOptions = (() => {
    const ungrouped: typeof schedule.tracks = [];
    const byGroup = new Map<string, typeof schedule.tracks>();
    for (const t of schedule.tracks) {
      if (t.units.length === 0) continue;
      const g = groupOfTrack(settings, t);
      if (!g) ungrouped.push(t);
      else byGroup.set(g, [...(byGroup.get(g) ?? []), t]);
    }
    return { ungrouped, groups: [...byGroup.entries()] };
  })();

  // Tạo giáo trình mới ngay trong form thêm bài, rồi chọn luôn giáo trình đó
  const createTrack = async (ct: CustomTrack) => {
    const ok = await plan.saveSettings({ ...settings, custom_tracks: [...settings.custom_tracks, ct] });
    if (ok) {
      setNewTrack(CUSTOM_TRACK_PREFIX + ct.id);
      toast.success(`Đã thêm giáo trình ${ct.name}`);
    }
    return ok;
  };

  const customId = (task: ScheduledTask) => task.key.slice(CUSTOM_PREFIX.length);

  const openAdd = () => {
    setNewDates([date]);
    setAdding((v) => !v);
  };

  const addCustom = async () => {
    const title = newTitle.trim();
    if (!title || newDates.length === 0) return;
    const raw = newLink.trim();
    const link = raw ? (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`) : null;
    setSavingNew(true);
    const stamp = Date.now().toString(36);
    const added = newDates.map((d, i) => ({
      id: `${stamp}${i}${Math.random().toString(36).slice(2, 6)}`,
      date: d,
      title,
      link,
      track_id: newTrack || null,
    }));
    const ok = await plan.saveSettings({ ...settings, custom_tasks: [...settings.custom_tasks, ...added] });
    setSavingNew(false);
    if (ok) {
      setNewTitle('');
      setNewLink('');
      setNewTrack('');
      setAdding(false);
      toast.success(
        newDates.length === 1 ? `Đã thêm bài học vào ${formatShortDate(newDates[0])}` : `Đã thêm bài học vào ${newDates.length} ngày`,
      );
    }
  };

  const moveCustom = async (task: ScheduledTask, target: string) => {
    if (target === task.date) {
      toast.error('Bài này đã ở ngày đó rồi, hãy chọn ngày khác');
      return false;
    }
    const id = customId(task);
    const ok = await plan.saveSettings({
      ...settings,
      custom_tasks: settings.custom_tasks.map((c) => (c.id === id ? { ...c, date: target } : c)),
    });
    if (ok) toast.success(`Đã chuyển ${task.label} sang ${formatShortDate(target)}`);
    return ok;
  };

  const removeCustom = async () => {
    if (!deleting) return;
    const id = customId(deleting);
    const ok = await plan.saveSettings({ ...settings, custom_tasks: settings.custom_tasks.filter((c) => c.id !== id) });
    if (ok) {
      toast.success('Đã xóa bài học');
      setDeleting(null);
    }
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
    const custom = isCustomKey(task.key);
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
        onPostpone={(d, m) => (custom ? moveCustom(task, d) : postpone(task, d, m))}
        onSaveCard={() => setCardTask(task)}
        onSaveNote={(n, l) => plan.updateTask(task.key, { note: n || null, link: l ? (/^https?:\/\//i.test(l) ? l : `https://${l}`) : null })}
        onOpenReview={() => setReviewKey(task.key)}
        onDelete={custom ? () => setDeleting(task) : undefined}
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
            {pause
              ? 'Tạm nghỉ'
              : day !== null || tasks.length > 0
                ? `${doneCount}/${tasks.length} bài`
                : rest
                  ? 'Ngày nghỉ'
                  : !hasPreset
                    ? 'Không có bài'
                    : beforeStart
                      ? 'Chưa bắt đầu'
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

      {overdue.length > 0 && (
        <section>
          <h2 className={`${sectionTitle} text-rose-600`}>Chưa hoàn thành ({overdue.length})</h2>
          <ul className="space-y-2">{overdue.map((t) => card(t, true))}</ul>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className={`${sectionTitle} mb-0`}>Bài học{tasks.length > 0 && ` (${tasks.length})`}</h2>
          <button
            type="button"
            onClick={openAdd}
            aria-expanded={adding}
            aria-label="Thêm bài học"
            title="Thêm bài học"
            className={`rounded-full p-1.5 ${adding ? 'bg-emerald-600 text-white' : 'text-emerald-700 hover:bg-emerald-50'}`}
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
        {adding && (
          <form
            className="mb-2 space-y-2 rounded-xl bg-white p-3 shadow-sm ring-1 ring-emerald-200"
            onSubmit={(e) => {
              e.preventDefault();
              void addCustom();
            }}
          >
            <input
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Tên bài học"
              aria-label="Tên bài học"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <select
              value={newTrack}
              onChange={(e) => {
                if (e.target.value === '__new__') setTrackDialogOpen(true);
                else setNewTrack(e.target.value);
              }}
              aria-label="Giáo trình"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="">Không thuộc giáo trình nào</option>
              <option value="__new__">+ Giáo trình mới…</option>
              {trackOptions.ungrouped.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
              {trackOptions.groups.map(([g, list]) => (
                <optgroup key={g} label={g}>
                  {list.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <input
              value={newLink}
              onChange={(e) => setNewLink(e.target.value)}
              placeholder={newTrack && schedule.trackById.get(newTrack)?.link ? 'Link (để trống = link giáo trình)' : 'Link (không bắt buộc)'}
              aria-label="Link"
              inputMode="url"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="flex w-full items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-left text-sm hover:border-emerald-400"
            >
              <CalendarDays className="h-4 w-4 shrink-0 text-emerald-700" />
              <span className="shrink-0 text-xs text-stone-600">Ngày học</span>
              <span className="min-w-0 flex-1 truncate font-medium text-stone-800">
                {newDates.length === 0 ? 'Chọn ngày' : newDates.map(formatShortDate).join(', ')}
              </span>
              {newDates.length > 1 && <span className="shrink-0 text-xs text-stone-500">{newDates.length} ngày</span>}
            </button>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdding(false)} className="rounded-lg px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100">
                Hủy
              </button>
              <button
                type="submit"
                disabled={!newTitle.trim() || newDates.length === 0 || savingNew}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                Thêm
              </button>
            </div>
          </form>
        )}
        {tasks.length > 0 && <ul className="space-y-2">{tasks.map((t) => card(t))}</ul>}
      </section>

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
                {(p.link ?? task.track.link) && (
                  <a href={(p.link ?? task.track.link) as string} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100">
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


      <StudyTrackDialog
        open={trackDialogOpen}
        settings={settings}
        today={today}
        editing={null}
        groups={trackOptions.groups.map(([g]) => g)}
        onSave={createTrack}
        onClose={() => setTrackDialogOpen(false)}
      />

      <MultiDatePickerDialog
        open={pickerOpen}
        settings={settings}
        today={today}
        value={newDates}
        onChange={setNewDates}
        onClose={() => setPickerOpen(false)}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Xóa bài học"
        message={deleting ? `Xóa "${deleting.label}" khỏi lịch học?` : ''}
        onConfirm={() => void removeCustom()}
        onClose={() => setDeleting(null)}
      />

      <StudyCardDialog language={plan.language} task={cardTask} note={cardTask ? plan.get(cardTask.key).note : null} onClose={() => setCardTask(null)} />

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
