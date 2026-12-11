import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, CalendarDays, CalendarRange, GraduationCap, Settings2 } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { toLocalDateString } from '../lib/date';
import { WEEKDAY_NAMES, defaultStudySettings } from '../lib/studyPlan';
import { useLanguage } from '../hooks/useLanguage';
import { useStudyPlan } from '../hooks/useStudyPlan';
import { useReviewSchedule } from '../hooks/useReviewSchedule';
import { useToast } from '../components/Toast';
import { ConfigWarning, ErrorState, LoadingState } from '../components/States';
import StudyDayView from '../components/study/StudyDayView';
import StudyMonthView from '../components/study/StudyMonthView';
import StudyTracksView from '../components/study/StudyTracksView';
import StudySettingsDialog from '../components/study/StudySettingsDialog';

type SubTab = 'day' | 'month' | 'tracks';

/** Lịch học: tiếng Nhật có sẵn giáo trình N5 → N4, tiếng Đức chỉ có giáo trình tự thêm. Video ôn lấy theo ngôn ngữ đang học. */
export default function StudyPage() {
  const toast = useToast();
  const today = toLocalDateString();
  const { language } = useLanguage();
  const plan = useStudyPlan(language);
  const videoReview = useReviewSchedule(language);
  const [params, setParams] = useSearchParams();
  const tab = (['day', 'month', 'tracks'] as const).find((t) => t === params.get('tab')) ?? 'day';
  const [date, setDate] = useState(today);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Thiết lập lần đầu
  const [startDate, setStartDate] = useState(today);
  const [restDay, setRestDay] = useState(0);
  const [creating, setCreating] = useState(false);

  const setTab = (t: SubTab) => setParams(t === 'day' ? {} : { tab: t }, { replace: true });
  const openDate = (d: string) => {
    setDate(d);
    setTab('day');
  };

  const create = async () => {
    setCreating(true);
    const ok = await plan.saveSettings({ ...defaultStudySettings(startDate, restDay) });
    setCreating(false);
    if (ok) {
      setDate(today);
      toast.success('Đã tạo lịch học');
    }
  };

  const tabBtn = (key: SubTab, label: string, Icon: typeof BookOpen) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
        tab === key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );

  const ready = plan.settings && plan.schedule;

  return (
    <div className="px-4 pt-6">
      <header className="mb-4 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Lịch học</h1>
        {ready && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
            aria-label="Cài đặt lịch học"
            title="Cài đặt lịch"
          >
            <Settings2 className="h-5 w-5" />
          </button>
        )}
      </header>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : plan.loading ? (
        <LoadingState label="Đang tải lịch học..." />
      ) : plan.error ? (
        <ErrorState message={plan.error} onRetry={() => void plan.reload()} />
      ) : !ready ? (
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200/70">
          <div className="flex items-center gap-3">
            <GraduationCap className="h-8 w-8 text-emerald-600" />
            <div>
              <p className="font-semibold text-stone-900">Tạo lịch học</p>
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-3">
            <div>
              <input id="setup-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="setup-rest">Ngày nghỉ hằng tuần</label>
              <select id="setup-rest" value={restDay} onChange={(e) => setRestDay(Number(e.target.value))} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm">
                {WEEKDAY_NAMES.map((n, i) => (
                  <option key={n} value={i}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={creating || !startDate}
            onClick={() => void create()}
            className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            Tạo lịch
          </button>
        </section>
      ) : (
        <>
          <div role="tablist" className="mb-4 flex gap-1 rounded-xl bg-stone-200/70 p-1">
            {tabBtn('day', 'Theo ngày', CalendarDays)}
            {tabBtn('month', 'Theo tháng', CalendarRange)}
            {tabBtn('tracks', 'Giáo trình', BookOpen)}
          </div>
          {tab === 'day' && <StudyDayView plan={plan} videoReview={videoReview} date={date} today={today} onChangeDate={setDate} />}
          {tab === 'month' && <StudyMonthView plan={plan} videoReview={videoReview} selected={date} today={today} onSelect={openDate} />}
          {tab === 'tracks' && <StudyTracksView plan={plan} today={today} onOpenDate={openDate} />}
          <StudySettingsDialog open={settingsOpen} plan={plan} today={today} onClose={() => setSettingsOpen(false)} />
        </>
      )}
    </div>
  );
}
