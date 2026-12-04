import type { ReactNode } from 'react';
import { CircleAlert, Loader2, type LucideIcon } from 'lucide-react';

export function LoadingState({ label = 'Đang tải...' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-stone-500">
      <Loader2 className="h-6 w-6 animate-spin" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-stone-400" />
      <p className="mt-3 font-medium text-stone-700">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-stone-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
      <CircleAlert className="h-7 w-7 text-rose-500" />
      <p className="mt-2 text-sm text-rose-800">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-xl bg-white px-4 py-2 text-sm font-medium text-rose-700 shadow-sm ring-1 ring-rose-200 hover:bg-rose-100"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}

/** Hướng dẫn khi chưa điền biến môi trường Supabase. */
export function ConfigWarning() {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="font-semibold">Chưa cấu hình Supabase</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>
          Sao chép <code className="rounded bg-amber-100 px-1">.env.example</code> thành{' '}
          <code className="rounded bg-amber-100 px-1">.env.local</code> và điền URL, ANON KEY, YouTube API key.
        </li>
        <li>
          Chạy file <code className="rounded bg-amber-100 px-1">supabase/schema.sql</code> trong Supabase SQL Editor.
        </li>
        <li>Khởi động lại dev server.</li>
      </ol>
    </div>
  );
}
