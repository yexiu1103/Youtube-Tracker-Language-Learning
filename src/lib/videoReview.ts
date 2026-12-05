// ============================================================================
// Lịch ôn tập Video (Video Spaced Repetition) — 4 mốc tuyến tính 1 → 2 → 3 → 4 → Hoàn thành.
// Mọi phép tính ngày dùng múi giờ local, dạng YYYY-MM-DD.
// Lịch tách riêng theo ngôn ngữ (Đức / Nhật), giống Thư viện và Timelog.
// ============================================================================
import { supabase } from './supabase';
import { addDays } from './srs';
import { toLocalDateString } from './date';
import type { Language } from './languages';
import type { Video } from '../types';

export const REVIEW_STAGES = [1, 2, 3, 4] as const;

/** Số ngày từ hôm nay tới lần ôn của từng mốc */
export const STAGE_INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 4, 3: 14, 4: 30 };

/** Trần số video ôn tập mỗi ngày */
export const MAX_REVIEWS_PER_DAY = 1;

/** Số giây cần nghe trong ngày để xong 1 phiên ôn: 50% thời lượng, tối thiểu 10 giây, tối đa 5 phút. */
export function getRequiredReviewSeconds(durationSec: number): number {
  if (durationSec > 0) return Math.max(10, Math.min(300, Math.floor(durationSec * 0.5)));
  return 300;
}

export interface AvailableDate {
  finalDate: string;
  wasShifted: boolean;
  shiftDays: number;
}

/**
 * Ngày trống gần nhất (trần 1 video/ngày) tính từ targetDate.
 * scheduledCounts: số video đang có lịch theo từng ngày, đã loại trừ video đang cập nhật.
 */
export function findAvailableReviewDate(targetDate: string, scheduledCounts: Record<string, number>): AvailableDate {
  if ((scheduledCounts[targetDate] ?? 0) < MAX_REVIEWS_PER_DAY) {
    return { finalDate: targetDate, wasShifted: false, shiftDays: 0 };
  }
  let shiftDays = 1;
  // Giới hạn an toàn: không thể kín hết 10 năm
  while (shiftDays < 3650) {
    const candidate = addDays(targetDate, shiftDays);
    if ((scheduledCounts[candidate] ?? 0) < MAX_REVIEWS_PER_DAY) {
      return { finalDate: candidate, wasShifted: true, shiftDays };
    }
    shiftDays++;
  }
  return { finalDate: addDays(targetDate, shiftDays), wasShifted: true, shiftDays };
}

/** Video đang có lịch ôn (chưa hoàn thành) */
export function isScheduled(v: Pick<Video, 'review_enabled' | 'review_mastered' | 'next_review_date'>): boolean {
  return v.review_enabled && !v.review_mastered && v.next_review_date !== null;
}

/** Video đến hạn ôn hôm nay (kể cả trễ) */
export function isDueOn(
  v: Pick<Video, 'review_enabled' | 'review_mastered' | 'next_review_date'>,
  today: string,
): boolean {
  return isScheduled(v) && (v.next_review_date as string) <= today;
}

/** Đếm số video có lịch theo ngày, loại trừ 1 video (video đang cập nhật). */
export function countScheduledByDate(videos: ReviewVideo[], excludeId?: string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const v of videos) {
    if (v.id === excludeId || !isScheduled(v)) continue;
    const d = v.next_review_date as string;
    counts[d] = (counts[d] ?? 0) + 1;
  }
  return counts;
}

/** "2026-12-08" → "08/12" */
export function formatShortDate(date: string): string {
  const [, m, d] = date.split('-');
  return `${d}/${m}`;
}

// ============================================================================
// Supabase
// ============================================================================

export type ReviewVideo = Pick<
  Video,
  | 'id'
  | 'title'
  | 'youtube_video_id'
  | 'thumbnail_url'
  | 'duration_sec'
  | 'review_enabled'
  | 'review_mastered'
  | 'review_stage'
  | 'next_review_date'
  | 'last_reviewed_at'
>;

export type ReviewPatch = Pick<Video, 'review_enabled' | 'review_mastered' | 'review_stage' | 'next_review_date'> & {
  last_reviewed_at?: string | null;
};

const REVIEW_COLUMNS =
  'id, title, youtube_video_id, thumbnail_url, duration_sec, review_enabled, review_mastered, review_stage, next_review_date, last_reviewed_at';

/** Mọi video đang có lịch ôn hoặc đã hoàn thành ôn tập của 1 ngôn ngữ. */
export async function fetchReviewVideos(language: Language): Promise<ReviewVideo[]> {
  const { data, error } = await supabase
    .from('videos')
    .select(REVIEW_COLUMNS)
    .eq('language', language)
    .or('review_enabled.eq.true,review_mastered.eq.true')
    .order('next_review_date', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as ReviewVideo[];
}

export async function updateVideoReview(id: string, patch: ReviewPatch): Promise<void> {
  const { error } = await supabase.from('videos').update(patch).eq('id', id);
  if (error) throw error;
}

/** Bản ghi "hủy lịch" (nút 0) */
export const CANCEL_REVIEW_PATCH: ReviewPatch = {
  review_enabled: false,
  review_mastered: false,
  review_stage: 0,
  next_review_date: null,
};

/** Đặt / đổi lịch sang mốc stage (1..4): ngày đích = hôm nay + khoảng cách của mốc, dời nếu đã kín. */
export function planStage(
  stage: number,
  today: string,
  counts: Record<string, number>,
): { patch: ReviewPatch; targetDate: string; result: AvailableDate } {
  const targetDate = addDays(today, STAGE_INTERVAL_DAYS[stage]);
  const result = findAvailableReviewDate(targetDate, counts);
  return {
    targetDate,
    result,
    patch: { review_enabled: true, review_mastered: false, review_stage: stage, next_review_date: result.finalDate },
  };
}

/** Ôn xong mốc hiện tại: lên mốc kế tiếp, hoặc hoàn thành sau mốc 4. */
export function planNextAfterReview(
  currentStage: number,
  today: string,
  counts: Record<string, number>,
): { patch: ReviewPatch; mastered: boolean; nextStage: number | null; result: AvailableDate | null } {
  const stage = Math.min(4, Math.max(1, currentStage));
  const now = new Date().toISOString();
  if (stage >= 4) {
    return {
      mastered: true,
      nextStage: null,
      result: null,
      patch: {
        review_enabled: false,
        review_mastered: true,
        review_stage: 4,
        next_review_date: null,
        last_reviewed_at: now,
      },
    };
  }
  const next = stage + 1;
  const { patch, result } = planStage(next, today, counts);
  return { mastered: false, nextStage: next, result, patch: { ...patch, last_reviewed_at: now } };
}

// ============================================================================
// Tự động dồn video ôn bị trễ về hôm nay (chạy 1 lần mỗi ngôn ngữ mỗi lần mở app)
// ============================================================================

const overdueSync = new Map<Language, Promise<number>>();

/** Dời mọi video có lịch nhưng next_review_date < hôm nay về hôm nay. Trả về số video đã dời. */
export async function syncOverdueReviews(language: Language): Promise<number> {
  const today = toLocalDateString();
  const { data, error } = await supabase
    .from('videos')
    .update({ next_review_date: today })
    .eq('language', language)
    .eq('review_enabled', true)
    .eq('review_mastered', false)
    .lt('next_review_date', today)
    .select('id');
  if (error) throw error;
  return data?.length ?? 0;
}

/**
 * Gọi chung cho mọi trang: chỉ chạy thật 1 lần cho mỗi ngôn ngữ, các lần sau dùng lại kết quả.
 * Lỗi (vd. chưa chạy migration) không chặn trang — trả về 0.
 */
export function ensureOverdueSynced(language: Language): Promise<number> {
  let p = overdueSync.get(language);
  if (!p) {
    p = syncOverdueReviews(language).catch(() => {
      overdueSync.delete(language);
      return 0;
    });
    overdueSync.set(language, p);
  }
  return p;
}
