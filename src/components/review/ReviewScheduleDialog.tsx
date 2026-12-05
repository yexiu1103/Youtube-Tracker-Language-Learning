import { useEffect } from 'react';
import { Loader2, X } from 'lucide-react';
import { formatShortDate } from '../../lib/videoReview';

export interface ShiftNotice {
  targetDate: string;
  finalDate: string;
  shiftDays: number;
}

interface ReviewScheduleDialogProps {
  open: boolean;
  /** Mốc đang có lịch (1..4) hoặc 0 nếu chưa có */
  activeStage: number;
  nextReviewDate: string | null;
  mastered: boolean;
  /** Đang lưu nút nào (để hiện vòng quay) */
  savingStage: number | null;
  /** Khung đỏ khi ngày đích đã có video khác */
  shift: ShiftNotice | null;
  onPick: (stage: number) => void;
  onClose: () => void;
}

const BUTTON_STYLE: Record<number, { idle: string; active: string }> = {
  0: {
    idle: 'bg-stone-100 text-stone-600 ring-1 ring-rose-200 hover:bg-rose-50',
    active: 'bg-stone-600 text-white ring-4 ring-rose-200',
  },
  1: { idle: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200 hover:bg-sky-100', active: 'bg-sky-500 text-white ring-4 ring-sky-200' },
  2: { idle: 'bg-sky-100 text-sky-800 ring-1 ring-sky-300 hover:bg-sky-200', active: 'bg-sky-600 text-white ring-4 ring-sky-300' },
  3: { idle: 'bg-blue-100 text-blue-900 ring-1 ring-blue-300 hover:bg-blue-200', active: 'bg-blue-800 text-white ring-4 ring-blue-300' },
  4: {
    idle: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-300 hover:bg-emerald-100',
    active: 'bg-emerald-600 text-white ring-4 ring-emerald-200',
  },
};

/** Hộp thoại 5 nút tròn 0–4 ở giữa màn hình để hủy / đặt mốc ôn tập. */
export default function ReviewScheduleDialog({
  open,
  activeStage,
  nextReviewDate,
  mastered,
  savingStage,
  shift,
  onPick,
  onClose,
}: ReviewScheduleDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const busy = savingStage !== null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-stone-900/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Lịch ôn tập video"
        className="relative w-full max-w-sm rounded-2xl bg-white p-5 pt-10 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-2 rounded-full p-2 text-stone-500 hover:bg-stone-100"
          aria-label="Đóng"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-5 gap-1">
          {[0, 1, 2, 3, 4].map((stage) => {
            const isActive = !mastered && stage >= 1 && stage === activeStage && nextReviewDate !== null;
            const style = BUTTON_STYLE[stage];
            return (
              <div key={stage} className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => onPick(stage)}
                  disabled={busy}
                  aria-pressed={isActive}
                  aria-label={stage === 0 ? 'Hủy lịch ôn tập' : `Mốc ${stage}`}
                  className={`flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold tabular-nums transition disabled:opacity-60 ${
                    isActive ? style.active : style.idle
                  }`}
                >
                  {savingStage === stage ? <Loader2 className="h-5 w-5 animate-spin" /> : stage}
                </button>
                <span className="mt-1 h-5 text-xs font-medium tabular-nums text-stone-600">
                  {isActive && nextReviewDate ? formatShortDate(nextReviewDate) : ''}
                </span>
              </div>
            );
          })}
        </div>

        {mastered && <p className="mt-2 text-center text-sm font-medium text-emerald-700">Đã hoàn thành ôn tập</p>}

        {shift && (
          <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm font-semibold text-rose-700" role="alert">
            <p>
              Ngày {formatShortDate(shift.targetDate)} đã có video ôn tập. Hệ thống đã tự động chuyển sang ngày trống gần
              nhất: {formatShortDate(shift.finalDate)}.
            </p>
            {shift.shiftDays >= 3 && (
              <p className="mt-1.5 text-xs">
                Lịch đang dày (bị đẩy lùi {shift.shiftDays} ngày) — nên giữ tối đa 1–2 video mới/tuần.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
