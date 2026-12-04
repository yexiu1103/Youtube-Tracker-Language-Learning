import { describeError, restRequest } from './supabase';
import type { Language } from './languages';

export interface ProgressPatch {
  watched_sec: number;
  last_position_sec: number;
  last_watched_at: string;
}

interface PersistArgs {
  videoId: string;
  videoTitle: string;
  patch: ProgressPatch;
  /** Số giây cộng dồn vào daily_logs (0 = chỉ cập nhật vị trí) */
  dailySeconds: number;
  logDate: string;
  /** Ngôn ngữ của video, để Timelog tách riêng Đức / Nhật */
  language: Language;
  keepalive: boolean;
}

export interface PersistResult {
  videoOk: boolean;
  dailyOk: boolean;
  error: string | null;
}

/**
 * Lưu tiến độ xem: cập nhật bảng videos và upsert cộng dồn daily_logs
 * (qua hàm SQL increment_daily_log). Dùng fetch thô để hỗ trợ keepalive.
 */
export async function persistWatchProgress(args: PersistArgs): Promise<PersistResult> {
  const videoTask = restRequest(`videos?id=eq.${encodeURIComponent(args.videoId)}`, {
    method: 'PATCH',
    body: args.patch,
    keepalive: args.keepalive,
  });

  const dailyTask =
    args.dailySeconds > 0
      ? restRequest('rpc/increment_daily_log', {
          method: 'POST',
          body: {
            p_log_date: args.logDate,
            p_video_id: args.videoId,
            p_video_title: args.videoTitle,
            p_seconds: args.dailySeconds,
            p_language: args.language,
          },
          keepalive: args.keepalive,
        })
      : Promise.resolve();

  const [videoRes, dailyRes] = await Promise.allSettled([videoTask, dailyTask]);
  const failed = [videoRes, dailyRes].find((r): r is PromiseRejectedResult => r.status === 'rejected');

  return {
    videoOk: videoRes.status === 'fulfilled',
    dailyOk: dailyRes.status === 'fulfilled',
    error: failed ? describeError(failed.reason) : null,
  };
}
