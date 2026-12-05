import { supabase } from './supabase';
import type { DailyLog } from '../types';
import type { Language } from './languages';

/** Log nghe của 1 ngôn ngữ trong khoảng ngày [from, to] (YYYY-MM-DD, tính cả 2 đầu). */
export async function fetchLogsBetween(from: string, to: string, language: Language): Promise<DailyLog[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('language', language)
    .gte('log_date', from)
    .lte('log_date', to)
    .order('log_date', { ascending: true });
  if (error) throw error;
  return (data ?? []) as DailyLog[];
}

export async function fetchLogsForDate(date: string, language: Language): Promise<DailyLog[]> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('language', language)
    .eq('log_date', date)
    .order('seconds_watched', { ascending: false });
  if (error) throw error;
  return (data ?? []) as DailyLog[];
}

export function sumSeconds(logs: DailyLog[]): number {
  return logs.reduce((s, l) => s + (l.seconds_watched || 0), 0);
}

/**
 * Số phút trọn vẹn đã nghe. DB vẫn lưu theo giây để cộng dồn không bị mất phần lẻ,
 * nhưng mọi chỗ hiển thị và tính tiến độ đều dùng phút.
 */
export function toMinutes(totalSeconds: number): number {
  return Math.floor(Math.max(0, totalSeconds) / 60);
}

/** 754 -> "12 phút", 4000 -> "1 giờ 6 phút", 45 -> "< 1 phút" */
export function formatListenTime(totalSeconds: number): string {
  const minutes = toMinutes(totalSeconds);
  if (minutes === 0) return totalSeconds > 0 ? '< 1 phút' : '0 phút';
  if (minutes < 60) return `${minutes} phút`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} giờ ${m} phút` : `${h} giờ`;
}

/** Số giây đã nghe 1 video trong 1 ngày (0 nếu chưa có). Dùng cho tiến độ phiên ôn tập. */
export async function fetchVideoSecondsOnDate(videoId: string, date: string): Promise<number> {
  const { data, error } = await supabase
    .from('daily_logs')
    .select('seconds_watched')
    .eq('video_id', videoId)
    .eq('log_date', date)
    .maybeSingle();
  if (error) throw error;
  return (data as { seconds_watched: number } | null)?.seconds_watched ?? 0;
}
