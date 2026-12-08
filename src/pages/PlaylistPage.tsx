import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDownWideNarrow, ArrowUpWideNarrow, ChevronLeft, ListVideo, RefreshCw, Trash2 } from 'lucide-react';
import type { Playlist, Video } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { deletePlaylist, fetchPlaylistById, fetchVideosByPlaylist, syncPlaylist } from '../lib/libraryApi';
import { formatDuration } from '../lib/format';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import ProgressBar from '../components/ProgressBar';
import { ConfigWarning, EmptyState, ErrorState, LoadingState } from '../components/States';
import { playlistStats } from '../components/library/PlaylistCard';
import VideoRow from '../components/library/VideoRow';
import FilterChips from '../components/watch/FilterChips';
import { useLessonVideoIds } from '../hooks/useLessonVideoIds';
import { useLanguage } from '../hooks/useLanguage';
import { useReviewSchedule } from '../hooks/useReviewSchedule';
import { useLockedNotice } from '../hooks/useLockedNotice';

export default function PlaylistPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { language } = useLanguage();
  const review = useReviewSchedule(language);
  const onLockedClick = useLockedNotice();
  const lessonIds = useLessonVideoIds();

  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Thứ tự xem: từ trên xuống (đúng thứ tự playlist) hoặc từ dưới lên. Nhớ riêng từng playlist trên máy này.
  const orderKey = `playlist-order:${id}`;
  const [reversed, setReversed] = useState(() => {
    try {
      return localStorage.getItem(orderKey) === 'desc';
    } catch {
      return false;
    }
  });
  // Lọc: tất cả / đã xem (đã nghe ít nhất vài giây) / chưa xem
  const [watchFilter, setWatchFilter] = useState<'all' | 'watched' | 'unwatched'>('all');
  const toggleOrder = () =>
    setReversed((r) => {
      try {
        localStorage.setItem(orderKey, r ? 'asc' : 'desc');
      } catch {
        // bỏ qua (chế độ riêng tư chặn storage)
      }
      return !r;
    });

  const load = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured) return;
      if (!silent) setLoading(true);
      try {
        const [p, v] = await Promise.all([fetchPlaylistById(id), fetchVideosByPlaylist(id)]);
        setPlaylist(p);
        setVideos(v);
        setLoadError(null);
      } catch (err) {
        setLoadError(describeError(err));
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const handleSync = async () => {
    if (!playlist) return;
    setSyncing(true);
    try {
      await syncPlaylist(playlist);
      await load(true);
    } catch (err) {
      toast.error(`Sync thất bại: ${describeError(err)}`);
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async () => {
    if (!playlist) return;
    setDeleting(true);
    try {
      await deletePlaylist(playlist.id);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(`Xóa thất bại: ${describeError(err)}`);
      setDeleting(false);
    }
  };

  const stats = playlistStats(videos);

  const isWatched = (v: Video) => v.watched_sec > 0;
  const watchedCount = videos.filter(isWatched).length;
  const indexed = videos
    .map((v, i) => [v, i] as const)
    .filter(([v]) => watchFilter === 'all' || (watchFilter === 'watched') === isWatched(v));
  const shownVideos = reversed ? [...indexed].reverse() : indexed;

  return (
    <div className="px-4 pt-4">
      <Link
        to="/"
        className="-ml-2 mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
      >
        <ChevronLeft className="h-4 w-4" />
        Thư viện
      </Link>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : loading ? (
        <LoadingState label="Đang tải playlist..." />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => void load()} />
      ) : !playlist ? (
        <EmptyState
          icon={ListVideo}
          title="Không tìm thấy playlist"
          description="Playlist có thể đã bị xóa."
          action={
            <Link to="/" className="inline-block rounded-lg px-3 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50">
              Về Thư viện
            </Link>
          }
        />
      ) : (
        <>
          <header className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200/70">
            <div className="flex gap-3">
              {playlist.thumbnail_url && (
                <img
                  src={playlist.thumbnail_url}
                  alt=""
                  className="aspect-video w-28 shrink-0 rounded-lg object-cover sm:w-36"
                />
              )}
              <div className="min-w-0 flex-1">
                <h1 className="line-clamp-3 text-lg font-bold leading-snug text-stone-900">{playlist.title}</h1>
                <p className="mt-1 text-xs text-stone-500">
                  {videos.length} video · {formatDuration(stats.duration)} · xong {stats.completed}/{videos.length}
                </p>
              </div>
            </div>
            <ProgressBar percent={stats.percent} showLabel className="mt-3" />
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => void handleSync()}
                disabled={syncing}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Đang cập nhật...' : 'Cập nhật Playlist'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={syncing}
                className="rounded-xl px-3 text-stone-500 ring-1 ring-stone-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                aria-label="Xóa playlist"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </header>

          <section className="mt-5">
            {videos.length === 0 ? (
              <EmptyState
                icon={ListVideo}
                title="Playlist chưa có video"
                description='Bấm "Cập nhật Playlist" để cập nhật video mới nhất từ YouTube.'
              />
            ) : (
              <>
              <div className="mb-2 flex items-center justify-between gap-2">
                <FilterChips<'all' | 'watched' | 'unwatched'>
                  value={watchFilter}
                  onChange={setWatchFilter}
                  options={[
                    { value: 'all', label: `Tất cả (${videos.length})` },
                    { value: 'watched', label: `Đã xem (${watchedCount})` },
                    { value: 'unwatched', label: `Chưa xem (${videos.length - watchedCount})` },
                  ]}
                />
                <button
                  type="button"
                  onClick={toggleOrder}
                  aria-label={reversed ? 'Đang xem từ dưới lên, bấm để xem từ trên xuống' : 'Đang xem từ trên xuống, bấm để xem từ dưới lên'}
                  title={reversed ? 'Từ dưới lên' : 'Từ trên xuống'}
                  className="shrink-0 rounded-lg p-2 text-stone-600 ring-1 ring-stone-200 hover:bg-stone-100"
                >
                  {reversed ? <ArrowUpWideNarrow className="h-4 w-4" /> : <ArrowDownWideNarrow className="h-4 w-4" />}
                </button>
              </div>
              {shownVideos.length === 0 && (
                <p className="py-8 text-center text-sm text-stone-500">
                  {watchFilter === 'watched' ? 'Chưa xem video nào trong playlist này.' : 'Đã xem hết video trong playlist này.'}
                </p>
              )}
              <ul className="space-y-2">
                {shownVideos.map(([v, i]) => (
                  <VideoRow
                    key={v.id}
                    video={v}
                    index={i + 1}
                    locked={review.isLocked && !review.isDueId(v.id)}
                    hasLesson={lessonIds.has(v.id)}
                    onLockedClick={onLockedClick}
                  />
                ))}
              </ul>
              </>
            )}
          </section>

          <ConfirmDialog
            open={confirmOpen}
            title="Xóa playlist?"
            message={`Playlist "${playlist.title}" cùng toàn bộ ${videos.length} video, tiến độ, bài học và thẻ đã lưu bên trong sẽ bị xóa vĩnh viễn.`}
            loading={deleting}
            onConfirm={() => void handleDelete()}
            onClose={() => !deleting && setConfirmOpen(false)}
          />
        </>
      )}
    </div>
  );
}
