import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Loader2, Pencil, Target, X } from 'lucide-react';
import type { DailyLog } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { fetchDailyGoal, saveDailyGoal, DEFAULT_GOAL_MINUTES } from '../lib/settingsApi';
import { useLanguage } from '../hooks/useLanguage';
import { fetchLogsBetween, fetchLogsForDate, formatListenTime, sumSeconds, toMinutes } from '../lib/timelogApi';
import { toLocalDateString } from '../lib/date';
import { progressPercent } from '../lib/format';
import { useToast } from '../components/Toast';
import { ConfigWarning, ErrorState, LoadingState } from '../components/States';
import MonthCalendar from '../components/timelog/MonthCalendar';
import DayDetail from '../components/timelog/DayDetail';

const MAX_GOAL = 600;

export default function TimelogPage() {
  const toast = useToast();
  const { language } = useLanguage();
  const today = toLocalDateString();
  const now = new Date();

  const [goal, setGoal] = useState(DEFAULT_GOAL_MINUTES);
  const [todaySec, setTodaySec] = useState(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);

  const [view, setView] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [monthLogs, setMonthLogs] = useState<DailyLog[]>([]);
  const [monthLoading, setMonthLoading] = useState(false);
  const [selected, setSelected] = useState(today);

  // ---------- Tải mục tiêu + phút hôm nay ----------
  const loadHeader = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      const [dailyGoal, logs] = await Promise.all([fetchDailyGoal(language), fetchLogsForDate(today, language)]);
      setGoal(dailyGoal);
      setTodaySec(sumSeconds(logs));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [today, language]);

  useEffect(() => {
    void loadHeader();
  }, [loadHeader]);

  // ---------- Tải log của tháng đang xem ----------
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const from = toLocalDateString(new Date(view.year, view.month, 1));
    const to = toLocalDateString(new Date(view.year, view.month + 1, 0));
    setMonthLoading(true);
    fetchLogsBetween(from, to, language)
      .then((logs) => !cancelled && setMonthLogs(logs))
      .catch((err) => !cancelled && toast.error(`Không tải được lịch tháng: ${describeError(err)}`))
      .finally(() => !cancelled && setMonthLoading(false));
    return () => {
      cancelled = true;
    };
  }, [view, toast, language]);

  const secondsByDate = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of monthLogs) map.set(l.log_date, (map.get(l.log_date) ?? 0) + l.seconds_watched);
    return map;
  }, [monthLogs]);

  // Tổng kết tháng tính theo phút trọn vẹn của từng ngày (khớp với số hiện trên ô lịch)
  const monthSummary = useMemo(() => {
    let totalMinutes = 0;
    let hitDays = 0;
    let activeDays = 0;
    for (const sec of secondsByDate.values()) {
      const minutes = toMinutes(sec);
      totalMinutes += minutes;
      if (minutes >= 1) activeDays++;
      if (minutes >= goal) hitDays++;
    }
    return { totalMinutes, hitDays, activeDays };
  }, [secondsByDate, goal]);

  const changeMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  // ---------- Sửa mục tiêu ----------
  const startEditGoal = () => {
    setGoalInput(String(goal));
    setEditingGoal(true);
  };

  const handleSaveGoal = async (e: FormEvent) => {
    e.preventDefault();
    const minutes = Math.round(Number(goalInput));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > MAX_GOAL) {
      toast.error(`Mục tiêu phải từ 1 đến ${MAX_GOAL} phút.`);
      return;
    }
    setSavingGoal(true);
    try {
      setGoal(await saveDailyGoal(minutes, language));
      setEditingGoal(false);
    } catch (err) {
      toast.error(`Không lưu được mục tiêu: ${describeError(err)}`);
    } finally {
      setSavingGoal(false);
    }
  };

  const todayMinutes = toMinutes(todaySec);
  const todayPercent = progressPercent(todayMinutes, goal);
  const todayTitle = now.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

  return (
    <div className="px-4 pt-6">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Timelog</h1>
      </header>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : loading ? (
        <LoadingState label="Đang tải nhật ký nghe..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadHeader()} />
      ) : (
        <div className="space-y-4">
          {/* ===== Hôm nay ===== */}
          <section className="rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-4 text-white shadow-md">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">Hôm nay</p>
            <p className="text-sm capitalize text-emerald-50">{todayTitle}</p>

            <p className="mt-3 text-4xl font-bold tabular-nums">
              {todayMinutes}
              <span className="ml-1 text-lg font-medium text-emerald-100">/ {goal} phút</span>
            </p>

            <div className="mt-3 flex items-center gap-2">
              <div
                className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/20"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={todayPercent}
                aria-label={`Hoàn thành ${todayPercent}% mục tiêu hôm nay`}
              >
                <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${todayPercent}%` }} />
              </div>
              <span className="w-10 text-right text-sm font-semibold tabular-nums">{todayPercent}%</span>
            </div>

            {editingGoal ? (
              <form onSubmit={handleSaveGoal} className="mt-4 flex items-center gap-2">
                <label htmlFor="goal-input" className="sr-only">
                  Mục tiêu phút mỗi ngày
                </label>
                <input
                  id="goal-input"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_GOAL}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  autoFocus
                  disabled={savingGoal}
                  className="w-24 rounded-xl border-0 bg-white px-3 py-2 text-base font-semibold text-stone-900 outline-none ring-2 ring-white/50 focus:ring-white"
                />
                <span className="text-sm text-emerald-100">phút/ngày</span>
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
                Mục tiêu: {goal} phút/ngày
                <Pencil className="ml-1 h-3.5 w-3.5 opacity-70" />
              </button>
            )}
          </section>

          {/* ===== Lịch tháng ===== */}
          <MonthCalendar
            year={view.year}
            month={view.month}
            secondsByDate={secondsByDate}
            goalMinutes={goal}
            today={today}
            selected={selected}
            loading={monthLoading}
            onSelect={setSelected}
            onPrev={() => changeMonth(-1)}
            onNext={() => changeMonth(1)}
          />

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

          {/* ===== Chi tiết ngày ===== */}
          <DayDetail date={selected} goalMinutes={goal} />
        </div>
      )}
    </div>
  );
}
