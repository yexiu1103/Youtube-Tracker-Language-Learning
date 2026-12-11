import { useEffect, useMemo, useState } from 'react';
import { formatShortDate } from '../../lib/videoReview';
import {
  WEEKDAY_NAMES,
  customTrackToStudyTrack,
  customTrackUnits,
  effectiveDay,
  isTrackStudyDate,
  type CustomTrack,
  type StudySettings,
} from '../../lib/studyPlan';
import { addDays } from '../../lib/srs';
import Modal from '../Modal';
import GroupSelect from './GroupSelect';

interface StudyTrackDialogProps {
  open: boolean;
  settings: StudySettings;
  today: string;
  /** null = thêm mới */
  editing: CustomTrack | null;
  /** Tên các nhóm đang có (gợi ý) */
  groups: string[];
  onSave: (track: CustomTrack) => Promise<boolean>;
  onClose: () => void;
}

const inputCls = 'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const labelCls = 'mb-1 block text-xs font-medium text-stone-600';
/** Thứ 2 → Chủ nhật */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Thêm / sửa giáo trình: tên, link, bài bắt đầu – kết thúc, số ngày cho 1 bài, ngày bắt đầu, ngày nghỉ. */
export default function StudyTrackDialog({ open, settings, today, editing, groups, onSave, onClose }: StudyTrackDialogProps) {
  const [name, setName] = useState('');
  const [link, setLink] = useState('');
  const [group, setGroup] = useState('');
  const [startUnit, setStartUnit] = useState('1');
  const [endUnit, setEndUnit] = useState('10');
  const [perUnit, setPerUnit] = useState('1');
  const [startDate, setStartDate] = useState(today);
  const [rest, setRest] = useState<number[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setLink(editing?.link ?? '');
    setGroup(editing?.group ?? '');
    setStartUnit(String(editing?.start_unit ?? 1));
    setEndUnit(String(editing?.end_unit ?? 10));
    setPerUnit(String(editing?.days_per_unit ?? 1));
    setStartDate(editing?.start_date ?? today);
    setRest(editing?.rest_weekdays ?? (settings.rest_weekday >= 0 ? [settings.rest_weekday] : []));
    // chỉ điền lại lúc mở
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const s = Number(startUnit);
  const e = Number(endUnit);
  const per = Number(perUnit);
  const error = !name.trim()
    ? 'Hãy nhập tên giáo trình'
    : !Number.isInteger(s) || s < 0
      ? 'Bài bắt đầu phải là số nguyên'
      : !Number.isInteger(e) || e < s
        ? 'Bài kết thúc phải lớn hơn hoặc bằng bài bắt đầu'
        : e - s > 999
          ? 'Tối đa 1000 bài'
          : !Number.isInteger(per) || per < 1 || per > 30
            ? 'Số ngày cho 1 bài từ 1 đến 30'
            : !startDate
              ? 'Hãy chọn ngày bắt đầu'
              : rest.length >= 7
                ? 'Phải có ít nhất 1 ngày học trong tuần'
                : null;

  const draft: CustomTrack | null = error
    ? null
    : {
        id: editing?.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        link: link.trim() ? (/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`) : null,
        start_unit: s,
        end_unit: e,
        days_per_unit: per,
        start_date: startDate,
        rest_weekdays: [...rest].sort(),
        group: group.trim() || null,
      };

  // Xem trước: số buổi + ngày xong dự kiến (tính cả các lần đổi ngày đã có)
  const preview = useMemo(() => {
    if (!draft) return null;
    const track = customTrackToStudyTrack(draft);
    const sessions = customTrackUnits(draft).length;
    const lastDay = Math.max(...track.units.map((_, u) => effectiveDay(settings, track, u)));
    let d = draft.start_date;
    let count = 0;
    for (let guard = 0; guard < 20000; guard++) {
      if (isTrackStudyDate(settings, track, d) && ++count === lastDay) break;
      d = addDays(d, 1);
    }
    const first = per === 1 ? `Bài ${s}` : `Bài ${s} · 1/${per}`;
    return { sessions, end: d, first };
  }, [draft?.start_unit, draft?.end_unit, draft?.days_per_unit, draft?.start_date, draft?.rest_weekdays.join(), settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleRest = (wd: number) => setRest((cur) => (cur.includes(wd) ? cur.filter((x) => x !== wd) : [...cur, wd]));

  const submit = async () => {
    if (!draft) return;
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal open={open} title={editing ? 'Sửa giáo trình' : 'Thêm giáo trình'} onClose={onClose} locked={saving}>
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          void submit();
        }}
      >
        <div>
          <label className={labelCls} htmlFor="tr-name">Tên giáo trình</label>
          <input id="tr-name" value={name} onChange={(ev) => setName(ev.target.value)} className={inputCls} autoFocus={!editing} />
        </div>
        <div>
          <label className={labelCls} htmlFor="tr-group">Nhóm</label>
          {open && <GroupSelect key={editing?.id ?? 'new'} id="tr-group" value={group} onChange={setGroup} groups={groups} />}
        </div>
        <div>
          <label className={labelCls} htmlFor="tr-link">Link (không bắt buộc)</label>
          <input id="tr-link" value={link} onChange={(ev) => setLink(ev.target.value)} inputMode="url" className={inputCls} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls} htmlFor="tr-start">Bài bắt đầu</label>
            <input id="tr-start" type="number" inputMode="numeric" min={0} value={startUnit} onChange={(ev) => setStartUnit(ev.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="tr-end">Bài kết thúc</label>
            <input id="tr-end" type="number" inputMode="numeric" min={0} value={endUnit} onChange={(ev) => setEndUnit(ev.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="tr-per">Ngày / 1 bài</label>
            <input id="tr-per" type="number" inputMode="numeric" min={1} max={30} value={perUnit} onChange={(ev) => setPerUnit(ev.target.value)} className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls} htmlFor="tr-date">Ngày bắt đầu</label>
          <input id="tr-date" type="date" value={startDate} onChange={(ev) => setStartDate(ev.target.value)} className={inputCls} />
        </div>
        <div>
          <p className={labelCls}>Ngày nghỉ</p>
          <div className="grid grid-cols-7 gap-1">
            {WEEK_ORDER.map((wd) => (
              <button
                key={wd}
                type="button"
                onClick={() => toggleRest(wd)}
                aria-pressed={rest.includes(wd)}
                title={WEEKDAY_NAMES[wd]}
                className={`rounded-lg py-1.5 text-xs font-semibold ring-1 ${
                  rest.includes(wd) ? 'bg-stone-700 text-white ring-stone-700' : 'bg-white text-stone-600 ring-stone-200 hover:bg-stone-50'
                }`}
              >
                {SHORT[wd]}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>
        ) : (
          preview && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
              {preview.sessions} buổi học, bắt đầu "{preview.first}" ngày {formatShortDate(draft!.start_date)}, xong dự kiến{' '}
              <b>{formatShortDate(preview.end)}</b>
            </p>
          )
        )}
        {editing && (
          <p className="text-[11px] text-stone-500">Đổi bài hoặc số ngày / 1 bài sẽ đánh số lại các buổi; tiến độ giữ theo thứ tự buổi.</p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-stone-600 hover:bg-stone-100">
            Hủy
          </button>
          <button type="submit" disabled={!draft || saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {editing ? 'Lưu' : 'Thêm'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
