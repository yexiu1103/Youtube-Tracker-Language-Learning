import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, FileText } from 'lucide-react';
import type { Playlist, Video } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { fetchAllVideos, fetchPlaylists } from '../lib/libraryApi';
import { fetchLessonVideoIds } from '../lib/lessonApi';
import { useLanguage } from '../hooks/useLanguage';
import { useReviewSchedule } from '../hooks/useReviewSchedule';
import { useLockedNotice } from '../hooks/useLockedNotice';
import { ConfigWarning, EmptyState, ErrorState, LoadingState } from '../components/States';
import VideoRow from '../components/library/VideoRow';

/** Trang đầy đủ "Video có bài học": mọi video đã nhập transcript, xem gần nhất lên đầu. */
export default function LessonVideosPage() {
  const { language } = useLanguage();
  const review = useReviewSchedule(language);
  const onLockedClick = useLockedNotice();

  const [videos, setVideos] = useState<Video[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [lessonIds, setLessonIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      const [v, p, ids] = await Promise.all([fetchAllVideos(language), fetchPlaylists(language), fetchLessonVideoIds()]);
      setVideos(v);
      setPlaylists(p);
      setLessonIds(ids);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void load();
  }, [load]);

  const playlistTitleById = useMemo(() => new Map(playlists.map((p) => [p.id, p.title])), [playlists]);
  const lessonVideos = useMemo(
    () =>
      videos
        .filter((v) => lessonIds.has(v.id))
        .sort((a, b) => (b.last_watched_at ?? '').localeCompare(a.last_watched_at ?? '')),
    [videos, lessonIds],
  );

  return (
    <div className="px-4 pt-4">
      <Link
        to="/"
        className="-ml-2 mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
      >
        <ChevronLeft className="h-4 w-4" />
        Thư viện
      </Link>

      <header className="mb-4">
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-stone-900">
          <FileText className="h-6 w-6 text-sky-600" />
          Video có bài học
        </h1>
        {!loading && !error && isSupabaseConfigured && (
          <p className="mt-0.5 text-sm text-stone-500">{lessonVideos.length} video</p>
        )}
      </header>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : loading ? (
        <LoadingState label="Đang tải danh sách..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : lessonVideos.length === 0 ? (
        <EmptyState icon={FileText} title="Chưa có video nào có bài học" />
      ) : (
        <ul className="space-y-2">
          {lessonVideos.map((v) => (
            <VideoRow
              key={v.id}
              video={v}
              subtitle={v.playlist_id ? playlistTitleById.get(v.playlist_id) : 'Video'}
              hasLesson
              locked={review.isLocked && !review.isDueId(v.id)}
              onLockedClick={onLockedClick}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
