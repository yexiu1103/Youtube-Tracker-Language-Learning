import { Link } from 'react-router-dom';
import { ChevronRight, Headphones } from 'lucide-react';
import type { DailyLog } from '../../types';
import { formatListenTime } from '../../lib/timelogApi';
import { ErrorState, LoadingState } from '../States';

interface DayDetailProps {
  logs: DailyLog[];
  loading: boolean;
  error: string | null;
}

/** Danh sách video đã nghe trong ngày đang chọn. */
export default function DayDetail({ logs, loading, error }: DayDetailProps) {
  const items = logs.filter((x) => x.seconds_watched > 0);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
      <h2 className="text-sm font-semibold text-stone-900">Video đã nghe</h2>
      {loading ? (
        <LoadingState label="Đang tải nhật ký..." />
      ) : error ? (
        <div className="mt-3">
          <ErrorState message={error} />
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center py-6 text-center text-stone-500">
          <Headphones className="h-7 w-7 text-stone-300" />
          <p className="mt-2 text-sm">Không nghe video nào trong ngày này.</p>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-stone-100">
          {items.map((log) => {
            const body = (
              <>
                <span className="min-w-0 flex-1 truncate text-sm text-stone-800">{log.video_title}</span>
                <span className="shrink-0 text-sm font-semibold tabular-nums text-emerald-700">
                  {formatListenTime(log.seconds_watched)}
                </span>
              </>
            );
            return (
              <li key={log.id}>
                {log.video_id ? (
                  <Link to={`/watch/${log.video_id}`} className="flex items-center gap-3 py-2.5 hover:bg-stone-50">
                    {body}
                    <ChevronRight className="h-4 w-4 shrink-0 text-stone-300" />
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 py-2.5" title="Video đã bị xóa khỏi thư viện">
                    {body}
                    <span className="w-4 shrink-0" />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
