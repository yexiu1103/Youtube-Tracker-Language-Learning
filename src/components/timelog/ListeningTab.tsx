import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, ChevronRight, Loader2, Pencil, Target, X } from 'lucide-react';
import type { DailyLog } from '../../types';
import { describeError, isSupabaseConfigured } from '../../lib/supabase';
import { fetchLogsBetween, fetchLogsForDate, formatListenTime, sumSeconds, toMinutes } from '../../lib/timelogApi';
import { DEFAULT_DAILY_GOAL, MAX_DAILY_GOAL, fetchGoalsBetween, saveGoalForDate } from '../../lib/goalsApi';
import { toLocalDateString } from '../../lib/date';
import { progressPercent } from '../../lib/format';
import { useLanguage } from '../../hooks/useLanguage';
import { useReviewSchedule } from '../../hooks/useReviewSchedule';
import { useToast } from '../Toast';
import MonthCalendar, { GoalLegend, levelClassByPercent } from './MonthCalendar';
import DayDetail from './DayDetail';

function formatDayTitle(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function ListeningTab() {
  const toast = useToast();
  const { language } = useLanguage();
  const review = useReviewSchedule(language);
  const today = toLocalDateString();
  const now = new Date();

  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [monthLogs, setMonthLogs] = useState<DailyLog[]>([]);
  const [monthLoading, setMonthLoading] = useState(false);
  const [selected, setSelected] = useState(today);
  const [goals, setGoals] = useState<Map<string, number>>(new Map());

  const [dayLogs, setDayLogs] = useState<DailyLog[]>([]);
  const [dayLoading, setDayLoading] = useState(true);
  const [dayError, setDayError] = useState<string | null>(null);
  const [todaySec, setTodaySec] = useState(0);

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const monthFrom = toLocalDateString(new Date(view.year, view.month, 1));
  const monthTo = toLocalDateString(new Date(view.year, view.month + 1, 0));

  // ---------- Log của tháng đang xem ----------
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    setMonthLoading(true);
    fetchLogsBetween(monthFrom, monthTo, language)
      .then((logs) => !cancelled && setMonthLogs(logs))
      .catch((err) => !cancelled && toast.error(`Không tải được lịch tháng: ${describeError(err)}`))
      .finally(() => !cancelled && setMonthLoading(false));
    return () => {
      cancelled = true;
    };
  }, [monthFrom, monthTo, toast, language]);

  // ---------- Mục tiêu riêng từng ngày (tháng đang xem + hôm nay + ngày đang chọn) ----------
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const dates = [monthFrom, monthTo, today, selected].sort();
    fetchGoalsBetween(dates[0], dates[dates.length - 1], language)
      .then((map) => !cancelled && setGoals(map))
      .catch((err) => !cancelled && toast.error(`Không tải được mục tiêu: ${describeError(err)}`));
    return () => {
      cancelled = true;
    };
  }, [monthFrom, monthTo, today, selected, language, toast]);

  // ---------- Log ngày đang chọn + phút hôm nay ----------
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    setDayLoading(true);
    setDayError(null);
    fetchLogsForDate(selected, language)
      .then((logs) => {
        if (cancelled) return;
        setDayLogs(logs);
        if (selected === today) setTodaySec(sumSeconds(logs));
      })
      .catch((err) => !cancelled && setDayError(describeError(err)))
      .finally(() => !cancelled && setDayLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selected, today, language]);

  const goalFor = (date: string) => goals.get(date) ?? DEFAULT_DAILY_GOAL;

  const secondsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of monthLogs) map.set(l.log_date, (map.get(l.log_date) ?? 0) + l.seconds_watched);
    return map;
  }, [monthLogs]);

  const pendingReviews = review.dueToday;
  const todayGoal = goalFor(today);
  const todayMinutes = toMinutes(todaySec);

  /** % hoàn thành của 1 ngày. Hôm nay chỉ được 100% khi đã ôn xong mọi video đến hạn. */
  const percentFor = (date: string, minutes: number): number => {
    const pct = (minutes / goalFor(date)) * 100;
    if (date === today && pct >= 100 && pendingReviews.length > 0) return 99;
    return pct;
  };
  const minutesOf = (date: string) =>
    date === today ? Math.max(todayMinutes, toMinutes(secondsByDate.get(date) ?? 0)) : toMinutes(secondsByDate.get(date) ?? 0);

  const monthSummary = useMemo(() => {
    let totalMinutes = 0;
    let hitDays = 0;
    let activeDays = 0;
    for (const [date, sec] of secondsByDate) {
      const minutes = toMinutes(sec);
      totalMinutes += minutes;
      if (minutes >= 1) activeDays++;
      if (percentFor(date, minutes) >= 100) hitDays++;
    }
    return { totalMinutes, hitDays, activeDays };
  }, [secondsByDate, goals, pendingReviews.length]); // percentFor chỉ phụ thuộc goals + pendingReviews

  const changeMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  // ---------- Sửa mục tiêu của ngày đang chọn ----------
  const selectedGoal = goalFor(selected);
  const selectedMinutes = selected === today ? todayMinutes : toMinutes(sumSeconds(dayLogs));
  const selectedPercent = progressPercent(selectedMinutes, selectedGoal);
  const selectedDone = percentFor(selected, selectedMinutes) >= 100;

  useEffect(() => setEditingGoal(false), [selected]);

  const startEditGoal = () => {
    setGoalInput(String(selectedGoal));
    setEditingGoal(true);
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    const minutes = Math.round(Number(goalInput));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > MAX_DAILY_GOAL) {
      toast.error(`Mục tiêu phải từ 1 đến ${MAX_DAILY_GOAL} phút.`);
      return;
    }
    setSavingGoal(true);
    try {
      const saved = await saveGoalForDate(selected, minutes, language);
      setGoals((prev) => new Map(prev).set(selected, saved));
      setEditingGoal(false);
    } catch (err) {
      toast.error(`Không lưu được mục tiêu: ${describeError(err)}`);
    } finally {
      setSavingGoal(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* ===== Ngày đang chọn ===== */}
      <section className="rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-4 text-white shadow-md">
        <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">
          {selected === today ? 'Hôm nay' : 'Ngày đã chọn'}
        </p>
        <p className="text-sm capitalize text-emerald-50">{formatDayTitle(selected)}</p>

        <p className="mt-3 text-4xl font-bold tabular-nums">
          {selectedMinutes}
          <span className="ml-1 text-lg font-medium text-emerald-100">/ {selectedGoal} phút</span>
        </p>

        <div className="mt-3 flex items-center gap-2">
          <div
            className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={selectedPercent}
            aria-label={`Hoàn thành ${selectedPercent}% mục tiêu`}
          >
            <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${selectedPercent}%` }} />
          </div>
          <span className="w-10 text-right text-sm font-semibold tabular-nums">{selectedPercent}%</span>
        </div>
        {selectedDone && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
            <CheckCircle2 className="h-4 w-4" /> Hoàn thành mục tiêu
          </p>
        )}

        {editingGoal ? (
          <form onSubmit={handleSaveGoal} className="mt-4 flex items-center gap-2">
            <label htmlFor="goal-input" className="sr-only">
              Mục tiêu phút của ngày này
            </label>
            <input
              id="goal-input"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_DAILY_GOAL}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              autoFocus
              disabled={savingGoal}
              className="w-24 rounded-xl border-0 bg-white px-3 py-2 text-base font-semibold text-stone-900 outline-none ring-2 ring-white/50 focus:ring-white"
            />
            <span className="text-sm text-emerald-100">phút</span>
            <button
              type="submit"
              disabled={savingGoal}
              className="ml-auto inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-60"
            >
              {savingGoal ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Lưu
            </button>
            <button
              type="button"
              onClick={() => setEditingGoal(false)}
              disabled={savingGoal}
              className="rounded-xl p-2 text-emerald-100 hover:bg-white/10"
              aria-label="Hủy"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={startEditGoal}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2 text-sm font-medium hover:bg-white/25"
          >
            <Target className="h-4 w-4" />
            Mục tiêu: {selectedGoal} phút
            <Pencil className="ml-1 h-3.5 w-3.5 opacity-70" />
          </button>
        )}
      </section>

      {/* ===== Lịch tháng ===== */}
      <MonthCalendar
        year={view.year}
        month={view.month}
        today={today}
        selected={selected}
        loading={monthLoading}
        onSelect={setSelected}
        onPrev={() => changeMonth(-1)}
        onNext={() => changeMonth(1)}
        dayClass={(date) => (date > today ? 'bg-stone-50 text-stone-300' : levelClassByPercent(percentFor(date, minutesOf(date))))}
        dayBadge={(date) => {
          const m = minutesOf(date);
          return m > 0 ? <span className="text-[9px] font-normal leading-none opacity-80">{m}′</span> : null;
        }}
        dayLabel={(date) => `Ngày ${Number(date.slice(8))}, ${minutesOf(date)} phút`}
        legend={<GoalLegend />}
      />

      {todayMinutes >= todayGoal && pendingReviews.length > 0 && (
        <section className="rounded-2xl bg-white p-4 ring-1 ring-stone-200/70">
          <p className="text-sm font-medium text-stone-800">
            Đã đủ phút nghe, còn {pendingReviews.length} video ôn tập chưa hoàn thành
          </p>
          <ul className="mt-2 divide-y divide-stone-100">
            {pendingReviews.map((v) => (
              <li key={v.id}>
                <Link to={`/watch/${v.id}`} className="flex items-center gap-3 py-2.5 hover:bg-stone-50">
                  <span className="min-w-0 flex-1 truncate text-sm text-stone-800">{v.title}</span>
                  <span className="shrink-0 text-xs text-stone-500">Mốc {v.review_stage}/4</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-300" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200/70">
          <p className="text-lg font-bold tabular-nums text-stone-900">{formatListenTime(monthSummary.totalMinutes * 60)}</p>
          <p className="text-[11px] text-stone-500">tháng {view.month + 1}</p>
        </div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200/70">
          <p className="text-lg font-bold tabular-nums text-stone-900">{monthSummary.activeDays}</p>
          <p className="text-[11px] text-stone-500">ngày có nghe</p>
        </div>
        <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200/70">
          <p className="text-lg font-bold tabular-nums text-emerald-700">{monthSummary.hitDays}</p>
          <p className="text-[11px] text-stone-500">ngày đạt mục tiêu</p>
        </div>
      </div>

      <DayDetail logs={dayLogs} loading={dayLoading} error={dayError} />
    </div>
  );
}
