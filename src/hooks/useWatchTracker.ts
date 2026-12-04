import { useCallback, useEffect, useRef, useState } from 'react';
import type { Video } from '../types';
import { PlayerState, type YTPlayer } from '../lib/youtubePlayer';
import { persistWatchProgress, type ProgressPatch } from '../lib/trackingApi';
import { toLocalDateString } from '../lib/date';

const HEARTBEAT_MS = 15_000;
/**
 * Khoảng thời gian (giây) giữa 2 lần cộng dồn mà ta tin tuyệt đối vào đồng hồ thực.
 * Nếu lâu hơn (vd. điện thoại khóa màn hình làm JS bị treo), chỉ cộng tối đa bằng
 * quãng video thực sự đã chạy để không đếm khống thời gian ngủ của máy.
 */
const MAX_TRUSTED_GAP_SEC = 20;

export interface WatchTracker {
  isPlaying: boolean;
  /** Số giây đã nghe thực tế trong phiên này */
  sessionSec: number;
  lastSavedAt: Date | null;
  saveError: string | null;
  registerPlayer: (player: YTPlayer) => void;
  handleStateChange: (state: number, player: YTPlayer) => void;
}

function safeCall<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

/**
 * Đếm thời gian xem thực tế (wall-clock) — chỉ khi player đang PLAYING.
 * - Heartbeat 15 giây lưu lên Supabase (videos + daily_logs theo ngày local).
 * - Lưu ngay khi PAUSED / ENDED.
 * - visibilitychange (ẩn tab, khóa màn hình), pagehide, beforeunload và khi rời trang:
 *   đẩy ngay số giây lẻ còn lại với fetch keepalive.
 */
export function useWatchTracker(video: Video | null, onPersisted?: (patch: ProgressPatch) => void): WatchTracker {
  const videoRef = useRef(video);
  const onPersistedRef = useRef(onPersisted);
  useEffect(() => {
    videoRef.current = video;
    onPersistedRef.current = onPersisted;
  });

  const playerRef = useRef<YTPlayer | null>(null);
  const playingSinceRef = useRef<number | null>(null);
  const lastMediaTimeRef = useRef(0);
  const pendingRef = useRef(0); // giây (số thực) chưa lưu
  const dailyRetryRef = useRef(0); // giây daily_logs lưu thất bại, gửi lại lần sau
  const watchedRef = useRef(0);
  const lastSavedPosRef = useRef(0);
  const sessionRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [sessionSec, setSessionSec] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Khởi tạo lại khi đổi video
  const videoId = video?.id ?? null;
  useEffect(() => {
    const v = videoRef.current;
    watchedRef.current = v?.watched_sec ?? 0;
    lastSavedPosRef.current = v?.last_position_sec ?? 0;
    lastMediaTimeRef.current = v?.last_position_sec ?? 0;
    pendingRef.current = 0;
    dailyRetryRef.current = 0;
    sessionRef.current = 0;
    playingSinceRef.current = null;
    setIsPlaying(false);
    setSessionSec(0);
    setLastSavedAt(null);
    setSaveError(null);
  }, [videoId]);

  /** Cộng phần thời gian PLAYING từ lần trước tới giờ vào pending. */
  const accumulate = useCallback(() => {
    const since = playingSinceRef.current;
    if (since === null) return;
    const now = performance.now();
    let delta = (now - since) / 1000;

    const player = playerRef.current;
    const media = (player && safeCall(() => player.getCurrentTime())) ?? lastMediaTimeRef.current;
    if (delta > MAX_TRUSTED_GAP_SEC) {
      const rate = (player && safeCall(() => player.getPlaybackRate())) || 1;
      const mediaDelta = Math.max(0, (media - lastMediaTimeRef.current) / rate);
      delta = Math.min(delta, mediaDelta);
    }
    delta = Math.max(0, delta);

    pendingRef.current += delta;
    sessionRef.current += delta;
    playingSinceRef.current = now;
    lastMediaTimeRef.current = media;
  }, []);

  const flush = useCallback(
    (keepalive = false) => {
      const v = videoRef.current;
      if (!v) return;
      accumulate();

      const whole = Math.floor(pendingRef.current);
      pendingRef.current -= whole;

      const player = playerRef.current;
      const current = player ? safeCall(() => player.getCurrentTime()) : null;
      const position = Math.floor(
        typeof current === 'number' && Number.isFinite(current) ? current : lastMediaTimeRef.current,
      );

      const dailySeconds = whole + dailyRetryRef.current;
      if (dailySeconds === 0 && position === lastSavedPosRef.current) return;

      const watched =
        v.duration_sec > 0 ? Math.min(v.duration_sec, watchedRef.current + whole) : watchedRef.current + whole;
      watchedRef.current = watched;
      lastSavedPosRef.current = position;
      dailyRetryRef.current = 0;

      const patch: ProgressPatch = {
        watched_sec: watched,
        last_position_sec: position,
        last_watched_at: new Date().toISOString(),
      };

      if (!keepalive) setSessionSec(Math.floor(sessionRef.current));

      void persistWatchProgress({
        videoId: v.id,
        videoTitle: v.title,
        patch,
        dailySeconds,
        logDate: toLocalDateString(),
        language: v.language ?? 'de',
        keepalive,
      }).then((result) => {
        if (!result.dailyOk) dailyRetryRef.current += dailySeconds;
        if (keepalive) return;
        setSaveError(result.error);
        if (result.videoOk) {
          setLastSavedAt(new Date());
          onPersistedRef.current?.(patch);
        }
      });
    },
    [accumulate],
  );

  const registerPlayer = useCallback((player: YTPlayer) => {
    playerRef.current = player;
  }, []);

  const handleStateChange = useCallback(
    (state: number, player: YTPlayer) => {
      playerRef.current = player;
      if (state === PlayerState.PLAYING) {
        if (playingSinceRef.current === null) {
          playingSinceRef.current = performance.now();
          lastMediaTimeRef.current = safeCall(() => player.getCurrentTime()) ?? lastMediaTimeRef.current;
        }
        setIsPlaying(true);
        return;
      }
      // PAUSED, BUFFERING, ENDED, CUED... → dừng đếm
      accumulate();
      playingSinceRef.current = null;
      setIsPlaying(false);
      setSessionSec(Math.floor(sessionRef.current));
      if (state === PlayerState.PAUSED || state === PlayerState.ENDED) flush();
    },
    [accumulate, flush],
  );

  // Heartbeat 15 giây
  useEffect(() => {
    const id = window.setInterval(() => {
      if (playingSinceRef.current !== null) flush();
    }, HEARTBEAT_MS);
    return () => window.clearInterval(id);
  }, [flush]);

  // Đồng hồ hiển thị mỗi giây khi đang phát
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const since = playingSinceRef.current;
      const live = since === null ? 0 : Math.min((performance.now() - since) / 1000, MAX_TRUSTED_GAP_SEC);
      setSessionSec(Math.floor(sessionRef.current + live));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Ẩn tab / khóa màn hình / đóng trang / rời trang
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush(true);
    };
    const onLeave = () => flush(true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('beforeunload', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('beforeunload', onLeave);
      flush(true);
    };
  }, [flush]);

  return { isPlaying, sessionSec, lastSavedAt, saveError, registerPlayer, handleStateChange };
}
