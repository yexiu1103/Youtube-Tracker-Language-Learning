import { useCallback, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import { toLocalDateString } from '../lib/date';
import type { Language } from '../lib/languages';
import {
  countScheduledByDate,
  ensureOverdueSynced,
  fetchReviewVideos,
  isDueOn,
  isScheduled,
  type ReviewVideo,
} from '../lib/videoReview';

export interface ReviewSchedule {
  loading: boolean;
  /** Mọi video có lịch ôn hoặc đã hoàn thành ôn */
  videos: ReviewVideo[];
  /** Video đang có lịch (chưa hoàn thành), sắp theo ngày ôn tăng dần */
  scheduled: ReviewVideo[];
  /** Video cần ôn hôm nay (kể cả trễ) */
  dueToday: ReviewVideo[];
  /** Video đã hoàn thành 4 mốc, mới nhất trước */
  mastered: ReviewVideo[];
  /** Khóa bài mới: còn ít nhất 1 video cần ôn hôm nay */
  isLocked: boolean;
  isDueId: (id: string) => boolean;
  countsExcluding: (id?: string) => Record<string, number>;
  reload: () => Promise<void>;
  /** Cập nhật cục bộ 1 video sau khi lưu (không cần tải lại) */
  patchLocal: (id: string, patch: Partial<ReviewVideo>, base?: ReviewVideo) => void;
}

/** Lịch ôn tập video của 1 ngôn ngữ. Tự dồn video trễ về hôm nay trước khi tải. */
export function useReviewSchedule(language: Language): ReviewSchedule {
  const [videos, setVideos] = useState<ReviewVideo[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const today = toLocalDateString();

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    try {
      await ensureOverdueSynced(language);
      setVideos(await fetchReviewVideos(language));
    } catch {
      // Chưa chạy migration 004 hoặc lỗi mạng: coi như chưa có lịch ôn, không chặn học
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const patchLocal = useCallback((id: string, patch: Partial<ReviewVideo>, base?: ReviewVideo) => {
    setVideos((prev) => {
      const exists = prev.some((v) => v.id === id);
      if (exists) return prev.map((v) => (v.id === id ? { ...v, ...patch } : v));
      return base ? [...prev, { ...base, ...patch }] : prev;
    });
  }, []);

  return useMemo(() => {
    const scheduled = videos
      .filter(isScheduled)
      .sort((a, b) => (a.next_review_date as string).localeCompare(b.next_review_date as string));
    const dueToday = scheduled.filter((v) => isDueOn(v, today));
    const mastered = videos
      .filter((v) => v.review_mastered)
      .sort((a, b) => (b.last_reviewed_at ?? '').localeCompare(a.last_reviewed_at ?? ''));
    const dueIds = new Set(dueToday.map((v) => v.id));
    return {
      loading,
      videos,
      scheduled,
      dueToday,
      mastered,
      isLocked: dueToday.length > 0,
      isDueId: (id: string) => dueIds.has(id),
      countsExcluding: (id?: string) => countScheduledByDate(videos, id),
      reload,
      patchLocal,
    };
  }, [videos, loading, today, reload, patchLocal]);
}
