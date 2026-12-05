interface ProgressBarProps {
  percent: number;
  showLabel?: boolean;
  className?: string;
  /** 'review' = đang đo tiến độ phiên ôn tập (xanh dương, chạm 100% thì xanh lá) */
  tone?: 'default' | 'review';
  label?: string;
}

export default function ProgressBar({ percent, showLabel = false, className = '', tone = 'default', label }: ProgressBarProps) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const color = value >= 100 ? 'bg-emerald-500' : tone === 'review' ? 'bg-sky-500' : 'bg-emerald-600/80';

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-label={label ?? `Đã xem ${value}%`}
      >
        <div className={`h-full rounded-full transition-[width] ${color}`} style={{ width: `${value}%` }} />
      </div>
      {showLabel && <span className="w-9 shrink-0 text-right text-xs tabular-nums text-stone-500">{value}%</span>}
    </div>
  );
}
