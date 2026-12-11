import { useState } from 'react';
import {
  Calendar,
  CalendarArrowDown,
  CalendarPlus,
  CheckCircle2,
  Circle,
  ExternalLink,
  Lock,
  MessageSquareWarning,
  Trash2,
} from 'lucide-react';
import { formatShortDate } from '../../lib/videoReview';
import type { ScheduledTask, TaskProgress } from '../../lib/studyPlan';

interface StudyTaskCardProps {
  task: ScheduledTask;
  progress: TaskProgress;
  /** Bài trước của cùng giáo trình chưa xong → khóa nút hoàn thành */
  blockedBy: ScheduledTask | null;
  /** Bài sau đã xong → không được bỏ đánh dấu bài này */
  lockedDone: boolean;
  today: string;
  /** Hiện ngày gốc của bài (dùng ở mục "Còn nợ") */
  showDate?: boolean;
  onToggle: () => void;
  onPostpone: (date: string, mode: 'track' | 'only') => Promise<boolean>;
  /** Mở form lưu lỗi sai / từ vựng / ngữ pháp thành thẻ ôn tập trong Ghi chú */
  onSaveCard: () => void;
  /** Lưu ghi chú + link riêng của bài */
  onSaveNote: (note: string, link: string) => Promise<boolean>;
  onOpenReview: () => void;
  /** Bài tự thêm: đổi ngày chỉ dời riêng bài này + cho phép xóa */
  onDelete?: () => void;
}

export default function StudyTaskCard({
  task,
  progress,
  blockedBy,
  lockedDone,
  today,
  showDate = false,
  onToggle,
  onPostpone,
  onSaveNote,
  onOpenReview,
  onSaveCard,
  onDelete,
}: StudyTaskCardProps) {
  const custom = Boolean(onDelete);
  const done = Boolean(progress.completed_at);
  const [panel, setPanel] = useState<'none' | 'postpone' | 'note'>('none');
  const [postponeDate, setPostponeDate] = useState('');
  const [mode, setMode] = useState<'track' | 'only'>('track');
  const [note, setNote] = useState(progress.note ?? '');
  const [link, setLink] = useState(progress.link ?? '');
  const href = progress.link ?? task.track.link;
  const [saving, setSaving] = useState(false);

  const hasReview = progress.review_enabled && !progress.review_mastered && progress.next_review_date;
  const ReviewIcon = progress.review_mastered ? CheckCircle2 : hasReview ? Calendar : CalendarPlus;

  const togglePanel = (p: 'postpone' | 'note') => {
    setPanel((cur) => (cur === p ? 'none' : p));
    if (p === 'note') {
      setNote(progress.note ?? '');
      setLink(progress.link ?? '');
    }
    if (p === 'postpone') setPostponeDate('');
  };

  const submitPostpone = async () => {
    if (!postponeDate) return;
    setSaving(true);
    const ok = await onPostpone(postponeDate, mode);
    setSaving(false);
    if (ok) setPanel('none');
  };

  const submitNote = async () => {
    setSaving(true);
    const ok = await onSaveNote(note.trim(), link.trim());
    setSaving(false);
    if (ok) setPanel('none');
  };

  const iconBtn = 'rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800';

  return (
    <li className={`rounded-xl bg-white p-3 shadow-sm ring-1 ${done ? 'ring-emerald-200' : 'ring-stone-200/70'}`}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={done ? 'Bỏ đánh dấu' : blockedBy ? 'Hãy hoàn thành bài trước' : 'Hoàn thành'}
          className={`mt-0.5 shrink-0 rounded-full ${done && lockedDone ? 'cursor-default' : ''}`}
        >
          {done ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
          ) : blockedBy ? (
            <Lock className="h-6 w-6 p-0.5 text-stone-400" />
          ) : (
            <Circle className="h-6 w-6 text-stone-300 hover:text-emerald-500" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            {task.track.name}
            {showDate && <span className="ml-1.5 font-medium normal-case text-rose-600">· từ {formatShortDate(task.date)}</span>}
          </p>
          <p className={`text-sm font-medium ${done ? 'text-stone-400 line-through' : 'text-stone-800'}`}>{task.label}</p>
          {blockedBy && !done && (
            <p className="mt-0.5 text-xs text-amber-700">Due: {blockedBy.label}</p>
          )}
          {progress.note && panel !== 'note' && (
            <p className="mt-1 whitespace-pre-wrap rounded-lg bg-rose-50 px-2 py-1 text-xs text-rose-800">{progress.note}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center">
          {href && (
            <a href={href} target="_blank" rel="noreferrer" className={iconBtn} aria-label="Link" title="Mở bài học">
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          {!done && (
            <button type="button" onClick={() => togglePanel('postpone')} className={iconBtn} aria-label="Đổi ngày" title="Đổi ngày">
              <CalendarArrowDown className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => togglePanel('note')}
            className={`${iconBtn} ${progress.note ? 'text-rose-600' : ''}`}
            aria-label="Ghi chú"
            title="Ghi chú"
          >
            <MessageSquareWarning className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenReview}
            className={`${iconBtn} flex flex-col items-center ${progress.review_mastered ? 'text-emerald-600' : hasReview ? 'text-sky-600' : ''}`}
            aria-label="Đánh dấu"
            title="Ôn lại"
          >
            <ReviewIcon className="h-4 w-4" />
          </button>
          {onDelete && (
            <button type="button" onClick={onDelete} className={`${iconBtn} hover:text-rose-600`} aria-label="Xóa bài học" title="Xóa bài học">
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {hasReview && (
        <p className="ml-9 mt-1 text-xs text-sky-700">
          Ôn lại mốc {progress.review_stage}/4 · {formatShortDate(progress.next_review_date as string)}
        </p>
      )}

      {panel === 'postpone' && (
        <div className="ml-9 mt-2 flex flex-wrap items-center gap-2">
          <label className="text-xs text-stone-600" htmlFor={`pp-${task.key}`}>
            Chuyển sang
          </label>
          <input
            id={`pp-${task.key}`}
            type="date"
            min={today}
            value={postponeDate}
            onChange={(e) => setPostponeDate(e.target.value)}
            className="rounded-lg border border-stone-300 px-2 py-1 text-sm"
          />
          <button
            type="button"
            disabled={!postponeDate || saving}
            onClick={() => void submitPostpone()}
            className="rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            Đổi ngày
          </button>
          {!custom && (
          <>
          <div className="flex w-full flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700">
            <label className="inline-flex items-center gap-1.5">
              <input type="radio" name={`mode-${task.key}`} checked={mode === 'track'} onChange={() => setMode('track')} />
              Cả giáo trình thay đổi
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="radio" name={`mode-${task.key}`} checked={mode === 'only'} onChange={() => setMode('only')} />
              Chỉ riêng bài này
            </label>
          </div>
          <p className="w-full text-[11px] text-stone-500">
            {mode === 'track'
              ? `Các bài sau của ${task.track.name} thay đổi.`
              : 'Các bài khác giữ nguyên thời gian.'}
          </p>
          </>
          )}
        </div>
      )}

      {panel === 'note' && (
        <div className="ml-9 mt-2 space-y-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Ghi chú"
            className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
          />
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder={task.track.link ? 'Link riêng của bài (để trống = link giáo trình)' : 'Link bài'}
            aria-label="Link bài"
            inputMode="url"
            className="w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={onSaveCard}
              className="mr-auto rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              ★ Lưu
            </button>
            <button type="button" onClick={() => setPanel('none')} className="rounded-lg px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-100">
              Hủy
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitNote()}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Lưu
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
