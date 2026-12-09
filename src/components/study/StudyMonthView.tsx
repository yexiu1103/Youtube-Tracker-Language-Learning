import { useState } from 'react';
import { isRestDay, pauseOn } from '../../lib/studyPlan';
import type { StudyPlan } from '../../hooks/useStudyPlan';
import type { ReviewSchedule } from '../../hooks/useReviewSchedule';
import MonthCalendar from '../timelog/MonthCalendar';

interface StudyMonthViewProps {
  plan: StudyPlan;
  videoReview: ReviewSchedule;
  selected: string;
  today: string;
  onSelect: (date: string) => void;
}

/** Lịch tháng: tô màu theo số bài đã xong, chấm xanh = ôn lại bài, chấm cam = video ôn, chấm lục = mốc hoàn thành. */
export default function StudyMonthView({ plan, videoReview, selected, today, onSelect }: StudyMonthViewProps) {
  const settings = plan.settings!;
  const schedule = plan.schedule!;
  const [y, m] = selected.split('-').map(Number);
  const [view, setView] = useState({ year: y, month: m - 1 });

  const reviewDates = new Set<string>();
  for (const p of plan.progress.values()) {
    if (p.review_enabled && !p.review_mastered && p.next_review_date) reviewDates.add(p.next_review_date);
  }
  const videoDates = new Set(videoReview.scheduled.map((v) => v.next_review_date as string));
  const milestoneDates = new Set(plan.milestones.map((x) => x.date));

  const dayClass = (date: string) => {
    if (pauseOn(settings, date)) return 'bg-amber-50 text-amber-700';
    if (isRestDay(settings, date)) return 'bg-stone-100 text-stone-400';
    const tasks = schedule.byDate.get(date);
    if (!tasks) return 'bg-white text-stone-400';
    const done = tasks.filter((t) => plan.isDone(t.key)).length;
    if (done === tasks.length) return 'bg-emerald-600 text-white';
    if (done > 0) return 'bg-emerald-200 text-emerald-900';
    if (date < today) return 'bg-rose-100 text-rose-800';
    return 'bg-white text-stone-800 ring-1 ring-stone-200';
  };

  const dayBadge = (date: string) => {
    const dots = [
      reviewDates.has(date) && 'bg-sky-500',
      videoDates.has(date) && 'bg-amber-500',
      milestoneDates.has(date) && 'bg-emerald-800',
    ].filter(Boolean) as string[];
    if (dots.length === 0) return null;
    return (
      <span className="absolute bottom-1 flex gap-0.5">
        {dots.map((c) => (
          <span key={c} className={`h-1.5 w-1.5 rounded-full ${c}`} />
        ))}
      </span>
    );
  };

  const dayLabel = (date: string) => {
    const d = schedule.dayOfDate(date);
    return d ? `Ngày ${Number(date.slice(8))}, ngày học ${d}` : `Ngày ${Number(date.slice(8))}, nghỉ`;
  };

  const shift = (delta: number) =>
    setView(({ year, month }) => {
      const dt = new Date(year, month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });

  const swatch = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1">
      <span className={`h-3 w-3 rounded ${cls}`} /> {label}
    </span>
  );
  const dot = (cls: string, label: string) => (
    <span className="inline-flex items-center gap-1">
      <span className={`h-2 w-2 rounded-full ${cls}`} /> {label}
    </span>
  );

  return (
    <MonthCalendar
      year={view.year}
      month={view.month}
      today={today}
      selected={selected}
      onSelect={onSelect}
      onPrev={() => shift(-1)}
      onNext={() => shift(1)}
      dayClass={dayClass}
      dayBadge={dayBadge}
      dayLabel={dayLabel}
      legend={
        <>
          {swatch('bg-emerald-600', 'Xong hết')}
          {swatch('bg-rose-100', 'Chưa học')}
          {swatch('bg-stone-100', 'Ngày nghỉ')}
          {swatch('bg-amber-50 ring-1 ring-amber-200', 'Tạm nghỉ')}
          {dot('bg-sky-500', 'Ôn lại bài')}
          {dot('bg-amber-500', 'Video ôn tập')}
          {dot('bg-emerald-800', 'Mốc hoàn thành')}
        </>
      }
    />
  );
}
