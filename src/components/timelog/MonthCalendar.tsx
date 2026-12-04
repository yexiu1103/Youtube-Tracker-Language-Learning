import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toLocalDateString } from '../../lib/date';
import { toMinutes } from '../../lib/timelogApi';

interface MonthCalendarProps {
  year: number;
  month: number; // 0..11
  secondsByDate: Map<string, number>;
  goalMinutes: number;
  today: string;
  selected: string;
  loading?: boolean;
  onSelect: (date: string) => void;
  onPrev: () => void;
  onNext: () => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Mức tô màu theo % hoàn thành mục tiêu (tính theo phút): 0%, <50%, 50–99%, >=100% */
export function levelClass(minutes: number, goalMinutes: number): string {
  if (minutes <= 0) return 'bg-stone-100 text-stone-500';
  const pct = goalMinutes > 0 ? (minutes / goalMinutes) * 100 : 100;
  if (pct >= 100) return 'bg-emerald-600 text-white';
  if (pct >= 50) return 'bg-emerald-300 text-emerald-950';
  return 'bg-emerald-100 text-emerald-900';
}

export default function MonthCalendar({
  year,
  month,
  secondsByDate,
  goalMinutes,
  today,
  selected,
  loading = false,
  onSelect,
  onPrev,
  onNext,
}: MonthCalendarProps) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Thứ 2 là cột đầu
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const title = first.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' });

  const cells: (string | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toLocalDateString(new Date(year, month, i + 1))),
  ];

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
          aria-label="Tháng trước"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h2 className={`text-base font-semibold capitalize text-stone-900 ${loading ? 'opacity-50' : ''}`}>{title}</h2>
        <button
          type="button"
          onClick={onNext}
          className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
          aria-label="Tháng sau"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((d) => (
          <div key={d} className="pb-1 text-[11px] font-semibold text-stone-400">
            {d}
          </div>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={`blank-${i}`} />;
          const minutes = toMinutes(secondsByDate.get(date) ?? 0);
          const isToday = date === today;
          const isSelected = date === selected;
          const isFuture = date > today;
          return (
            <button
              key={date}
              type="button"
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              aria-label={`Ngày ${Number(date.slice(8))}, ${minutes} phút`}
              className={`relative flex aspect-square flex-col items-center justify-center rounded-lg text-sm font-medium tabular-nums transition ${
                isFuture ? 'bg-stone-50 text-stone-300' : levelClass(minutes, goalMinutes)
              } ${isSelected ? 'ring-2 ring-stone-900 ring-offset-1' : isToday ? 'ring-2 ring-emerald-500' : ''}`}
            >
              {Number(date.slice(8))}
              {minutes > 0 && <span className="text-[9px] font-normal leading-none opacity-80">{minutes}′</span>}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-stone-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-stone-100 ring-1 ring-stone-200" /> 0%
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-emerald-100" /> &lt;50%
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-emerald-300" /> 50–99%
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-3 w-3 rounded bg-emerald-600" /> ≥100% mục tiêu
        </span>
      </div>
    </section>
  );
}
