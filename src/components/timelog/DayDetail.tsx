import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Headphones } from 'lucide-react';
import type { DailyLog } from '../../types';
import { describeError } from '../../lib/supabase';
import { fetchLogsForDate, formatListenTime, sumSeconds, toMinutes } from '../../lib/timelogApi';
import { progressPercent } from '../../lib/format';
import { useLanguage } from '../../hooks/useLanguage';
import ProgressBar from '../ProgressBar';
import { ErrorState, LoadingState } from '../States';

interface DayDetailProps {
  date: string;
  goalMinutes: number;
  /** Đổi giá trị này để buộc tải lại (vd. sau khi đổi tháng) */
  refreshKey?: number;
}

function formatDayTitle(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export default function DayDetail({ date, goalMinutes, refreshKey = 0 }: DayDetailProps) {
  const { language } = useLanguage();
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchLogsForDate(date, language)
      .then((l) => !cancelled && setLogs(l.filter((x) => x.seconds_watched > 0)))
      .catch((err) => !cancelled && setError(describeError(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [date, refreshKey, language]);

  const total = sumSeconds(logs);
  const percent = progressPercent(toMinutes(total), goalMinutes);

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
      <h2 className="text-sm font-semibold capitalize text-stone-900">{formatDayTitle(date)}</h2>

      {loading ? (
        <LoadingState label="Đang tải nhật ký..." />
      ) : error ? (
        <div className="mt-3">
          <ErrorState message={error} />
        </div>
      ) : (
        <>
          <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">
            {formatListenTime(total)}
            <span className="ml-2 text-sm font-normal text-stone-500">/ mục tiêu {goalMinutes} phút</span>
          </p>
          <ProgressBar percent={percent} showLabel className="mt-2" />

          {logs.length === 0 ? (
            <div className="mt-4 flex flex-col items-center py-6 text-center text-stone-500">
              <Headphones className="h-7 w-7 text-stone-300" />
              <p className="mt-2 text-sm">Không nghe video nào trong ngày này.</p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-stone-100">
              {logs.map((log) => {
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
        </>
      )}
    </section>
  );
}
