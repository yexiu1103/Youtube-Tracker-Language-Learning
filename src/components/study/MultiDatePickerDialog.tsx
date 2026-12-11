import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatShortDate } from '../../lib/videoReview';
import { isRestDay, pauseOn, type StudySettings } from '../../lib/studyPlan';
import Modal from '../Modal';
import MonthCalendar from '../timelog/MonthCalendar';

interface MultiDatePickerDialogProps {
  open: boolean;
  settings: StudySettings;
  today: string;
  /** Các ngày đang chọn (YYYY-MM-DD) */
  value: string[];
  onChange: (dates: string[]) => void;
  onClose: () => void;
}

/** Cửa sổ lịch tháng: chạm để chọn / bỏ chọn nhiều ngày học. */
export default function MultiDatePickerDialog({ open, settings, today, value, onChange, onClose }: MultiDatePickerDialogProps) {
  const [picked, setPicked] = useState<string[]>(value);
  const [view, setView] = useState(() => {
    const [y, m] = (value[0] ?? today).split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  useEffect(() => {
    if (!open) return;
    setPicked(value);
    const [y, m] = (value[0] ?? today).split('-').map(Number);
    setView({ year: y, month: m - 1 });
    // chỉ đồng bộ lúc mở cửa sổ
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (date: string) =>
    setPicked((cur) => (cur.includes(date) ? cur.filter((d) => d !== date) : [...cur, date].sort()));

  const shift = (delta: number) =>
    setView(({ year, month }) => {
      const dt = new Date(year, month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });

  const dayClass = (date: string) => {
    if (picked.includes(date)) return 'bg-emerald-600 text-white';
    if (pauseOn(settings, date) || isRestDay(settings, date)) return 'bg-stone-100 text-stone-400';
    return 'bg-white text-stone-800 ring-1 ring-stone-200';
  };

  return (
    <Modal open={open} title="Chọn ngày học" onClose={onClose}>
      <div className="space-y-4">
        <MonthCalendar
          year={view.year}
          month={view.month}
          today={today}
          selected=""
          onSelect={toggle}
          onPrev={() => shift(-1)}
          onNext={() => shift(1)}
          dayClass={dayClass}
          dayLabel={(d) => `Ngày ${Number(d.slice(8))}${picked.includes(d) ? ', đã chọn' : ''}`}
          legend={
            <>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-emerald-600" /> Đã chọn
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded bg-stone-100" /> Ngày nghỉ
              </span>
            </>
          }
        />

        {picked.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {picked.map((d) => (
              <span key={d} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 py-0.5 pl-2.5 pr-1 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200">
                {formatShortDate(d)}
                <button type="button" onClick={() => toggle(d)} className="rounded-full p-0.5 hover:bg-emerald-100" aria-label={`Bỏ ${formatShortDate(d)}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-center text-xs text-stone-500">Chạm vào ngày trên lịch để chọn</p>
        )}

        <div className="flex justify-end gap-2">
          {picked.length > 0 && (
            <button type="button" onClick={() => setPicked([])} className="mr-auto rounded-lg px-3 py-2 text-sm text-stone-600 hover:bg-stone-100">
              Bỏ chọn hết
            </button>
          )}
          <button
            type="button"
            disabled={picked.length === 0}
            onClick={() => {
              onChange(picked);
              onClose();
            }}
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Xong{picked.length > 0 && ` (${picked.length} ngày)`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
