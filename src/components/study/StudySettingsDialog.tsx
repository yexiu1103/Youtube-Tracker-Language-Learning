import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { addDays } from '../../lib/srs';
import { formatShortDate } from '../../lib/videoReview';
import { WEEKDAY_NAMES, trackName, type StudySettings } from '../../lib/studyPlan';
import type { StudyPlan } from '../../hooks/useStudyPlan';
import Modal from '../Modal';
import { useToast } from '../Toast';

interface StudySettingsDialogProps {
  open: boolean;
  plan: StudyPlan;
  today: string;
  onClose: () => void;
}

const inputCls = 'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const labelCls = 'mb-1 block text-xs font-medium text-stone-600';

/** Cài đặt lịch: ngày bắt đầu, thứ nghỉ hằng tuần, tạm nghỉ (lùi toàn bộ lịch), hoàn tác các lần lùi bài. */
export default function StudySettingsDialog({ open, plan, today, onClose }: StudySettingsDialogProps) {
  const toast = useToast();
  const settings = plan.settings!;
  const [startDate, setStartDate] = useState(settings.start_date);
  const [restDay, setRestDay] = useState(settings.rest_weekday);
  const [pauseFrom, setPauseFrom] = useState(today);
  const [pauseTo, setPauseTo] = useState(addDays(today, 7));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStartDate(settings.start_date);
    setRestDay(settings.rest_weekday);
    setPauseFrom(today);
    setPauseTo(addDays(today, 7));
  }, [open, settings.start_date, settings.rest_weekday, today]);

  const save = async (next: StudySettings, message: string) => {
    setBusy(true);
    const ok = await plan.saveSettings(next);
    setBusy(false);
    if (ok) toast.success(message);
    return ok;
  };

  const basicChanged = startDate !== settings.start_date || restDay !== settings.rest_weekday;

  const addPause = async () => {
    if (!pauseFrom || !pauseTo || pauseTo <= pauseFrom) {
      toast.error('Ngày quay lại phải sau ngày bắt đầu nghỉ');
      return;
    }
    const overlap = settings.pauses.some((p) => pauseFrom < p.to && p.from < pauseTo);
    if (overlap) {
      toast.error('Khoảng nghỉ này trùng với một đợt tạm nghỉ khác');
      return;
    }
    const pauses = [...settings.pauses, { from: pauseFrom, to: pauseTo }].sort((a, b) => a.from.localeCompare(b.from));
    await save({ ...settings, pauses }, `Đã tạm nghỉ, quay lại học ngày ${formatShortDate(pauseTo)}. Toàn bộ lịch đã lùi theo.`);
  };

  return (
    <Modal open={open} title="Cài đặt lịch học" onClose={onClose} locked={busy}>
      <div className="space-y-6">
        {plan.language === 'ja' && (
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="study-start">Ngày bắt đầu</label>
              <input id="study-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="study-rest">Ngày nghỉ hằng tuần</label>
              <select id="study-rest" value={restDay} onChange={(e) => setRestDay(Number(e.target.value))} className={inputCls}>
                {WEEKDAY_NAMES.map((n, i) => (
                  <option key={n} value={i}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={!basicChanged || busy || !startDate}
            onClick={() => void save({ ...settings, start_date: startDate, rest_weekday: restDay }, 'Đã lưu cài đặt')}
            className="w-full rounded-xl bg-emerald-600 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Lưu
          </button>
        </section>
        )}

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-stone-800">Tạm nghỉ / lùi toàn bộ lịch</h3>
          <p className="text-xs text-stone-500">
            Các ngày trong khoảng nghỉ không có bài. Mọi bài từ ngày bắt đầu nghỉ trở đi lùi tới ngày quay lại. Có thể chọn ngày bắt đầu nghỉ trong quá khứ để dồn các bài còn nợ.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="pause-from">Nghỉ từ ngày</label>
              <input id="pause-from" type="date" value={pauseFrom} onChange={(e) => setPauseFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls} htmlFor="pause-to">Quay lại học ngày</label>
              <input id="pause-to" type="date" min={pauseFrom ? addDays(pauseFrom, 1) : undefined} value={pauseTo} onChange={(e) => setPauseTo(e.target.value)} className={inputCls} />
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void addPause()}
            className="w-full rounded-xl bg-amber-500 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-40"
          >
            Tạm nghỉ
          </button>

          {settings.pauses.length > 0 && (
            <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
              {settings.pauses.map((p) => (
                <li key={p.from} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex-1 text-stone-700">
                    Nghỉ {formatShortDate(p.from)} → học lại {formatShortDate(p.to)}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void save({ ...settings, pauses: settings.pauses.filter((x) => x !== p) }, 'Đã bỏ đợt tạm nghỉ, lịch trở về như cũ')
                    }
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Bỏ đợt tạm nghỉ"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {settings.shifts.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-stone-800">Các lần đổi ngày bài</h3>
            <ul className="divide-y divide-stone-100 rounded-xl ring-1 ring-stone-200">
              {settings.shifts.map((s) => (
                <li key={`${s.track}:${s.from_unit}:${s.only ? 1 : 0}`} className="flex items-center gap-2 px-3 py-2 text-sm">
                  <span className="flex-1 text-stone-700">
                    {trackName(s.track, plan.schedule)} – {plan.schedule?.trackById.get(s.track)?.units[s.from_unit] ?? `bài ${s.from_unit + 1}`}: {s.days > 0 ? '+' : ''}{s.days} ngày học{s.only ? ' (chỉ bài này)' : ' (cả giáo trình)'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void save({ ...settings, shifts: settings.shifts.filter((x) => x !== s) }, 'Đã hoàn tác lần đổi ngày')}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Hoàn tác lần đổi ngày"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Modal>
  );
}
