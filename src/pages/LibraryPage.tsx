import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clapperboard, ListPlus, ListVideo, Plus, Search, SearchX, X } from 'lucide-react';
import type { Playlist, Video } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { deletePlaylist, deleteVideo, fetchAllVideos, fetchPlaylists, syncPlaylist } from '../lib/libraryApi';
import { normalizeForSearch } from '../lib/format';
import { useToast } from '../components/Toast';
import { useLanguage } from '../hooks/useLanguage';
import Flag from '../components/Flag';
import ConfirmDialog from '../components/ConfirmDialog';
import { ConfigWarning, EmptyState, ErrorState, LoadingState } from '../components/States';
import AddContentDialog, { type AddMode } from '../components/library/AddContentDialog';
import ContinueWatchingCard from '../components/library/ContinueWatchingCard';
import PlaylistCard from '../components/library/PlaylistCard';
import VideoRow from '../components/library/VideoRow';
import LessonVideosSection from '../components/library/LessonVideosSection';
import { useLessonVideoIds } from '../hooks/useLessonVideoIds';
import DueReviewsSection from '../components/review/DueReviewsSection';
import { useReviewSchedule } from '../hooks/useReviewSchedule';
import { useLockedNotice } from '../hooks/useLockedNotice';
import { ensureOverdueSynced } from '../lib/videoReview';

type PendingDelete = { kind: 'playlist'; item: Playlist } | { kind: 'video'; item: Video } | null;

const MAX_SEARCH_RESULTS = 50;

export default function LibraryPage() {
  const toast = useToast();
  const { language, config } = useLanguage();
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [addMode, setAddMode] = useState<AddMode | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);
  const [deleting, setDeleting] = useState(false);
  const review = useReviewSchedule(language);
  const onLockedClick = useLockedNotice();
  const lessonIds = useLessonVideoIds();
  /** Video bị khóa khi còn video ôn hôm nay mà video này không nằm trong danh sách cần ôn */
  const isVideoLocked = (id: string) => review.isLocked && !review.isDueId(id);

  const load = useCallback(
    async (silent = false) => {
      if (!isSupabaseConfigured) return;
      if (!silent) setLoading(true);
      try {
        await ensureOverdueSynced(language);
        const [p, v] = await Promise.all([fetchPlaylists(language), fetchAllVideos(language)]);
        setPlaylists(p);
        setVideos(v);
        setLoadError(null);
      } catch (err) {
        const msg = describeError(err);
        setLoadError(msg);
        if (silent) toast.error(`Không tải được thư viện: ${msg}`);
      } finally {
        setLoading(false);
      }
    },
    [toast, language],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // ---------- Dữ liệu dẫn xuất ----------
  const videosByPlaylist = useMemo(() => {
    const map = new Map<string, Video[]>();
    for (const v of videos) {
      if (!v.playlist_id) continue;
      const list = map.get(v.playlist_id);
      if (list) list.push(v);
      else map.set(v.playlist_id, [v]);
    }
    return map;
  }, [videos]);

  const playlistTitleById = useMemo(() => new Map(playlists.map((p) => [p.id, p.title])), [playlists]);

  // Video đã có bài học, xem gần nhất lên đầu (chưa xem thì xếp sau)
  const lessonVideos = useMemo(
    () =>
      videos
        .filter((v) => lessonIds.has(v.id))
        .sort((a, b) => (b.last_watched_at ?? '').localeCompare(a.last_watched_at ?? '')),
    [videos, lessonIds],
  );

  const singleVideos = useMemo(() => videos.filter((v) => !v.playlist_id).reverse(), [videos]);

  const continueVideo = useMemo(() => {
    let latest: Video | null = null;
    for (const v of videos) {
      if (!v.last_watched_at) continue;
      if (!latest || v.last_watched_at > latest.last_watched_at!) latest = v;
    }
    return latest;
  }, [videos]);

  const trimmedQuery = query.trim();
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const terms = normalizeForSearch(trimmedQuery).split(/\s+/).filter(Boolean);
    return videos.filter((v) => {
      const title = normalizeForSearch(v.title);
      return terms.every((t) => title.includes(t));
    });
  }, [videos, trimmedQuery]);

  // ---------- Hành động ----------
  const handleSync = async (playlist: Playlist) => {
    setSyncingId(playlist.id);
    try {
      await syncPlaylist(playlist);
      await load(true);
    } catch (err) {
      toast.error(`Sync thất bại: ${describeError(err)}`);
    } finally {
      setSyncingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.kind === 'playlist') {
        await deletePlaylist(pendingDelete.item.id);
        setPlaylists((prev) => prev.filter((p) => p.id !== pendingDelete.item.id));
        setVideos((prev) => prev.filter((v) => v.playlist_id !== pendingDelete.item.id));
      } else {
        await deleteVideo(pendingDelete.item.id);
        setVideos((prev) => prev.filter((v) => v.id !== pendingDelete.item.id));
      }
      setPendingDelete(null);
    } catch (err) {
      toast.error(`Xóa thất bại: ${describeError(err)}`);
    } finally {
      setDeleting(false);
    }
  };

  // ---------- Giao diện ----------
  return (
    <div className="px-4 pt-6">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Thư viện</h1>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-500">
          <Flag language={language} className="h-3 w-[18px]" />
          {isSupabaseConfigured && !loading && !loadError
            ? `${playlists.length} playlist · ${videos.length} video`
            : config.appTitle}
        </p>
      </header>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : loading ? (
        <LoadingState label="Đang tải thư viện..." />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={() => void load()} />
      ) : (
        <div className="space-y-6">
          {continueVideo && !trimmedQuery && (
            <ContinueWatchingCard
              video={continueVideo}
              playlistTitle={continueVideo.playlist_id ? playlistTitleById.get(continueVideo.playlist_id) : undefined}
              locked={isVideoLocked(continueVideo.id)}
              onLockedClick={onLockedClick}
            />
          )}

          {!trimmedQuery && <DueReviewsSection due={review.dueToday} />}

          {/* Tìm kiếm */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm video theo tiêu đề..."
              className="w-full rounded-xl border border-stone-200 bg-white py-3 pl-9 pr-10 text-base shadow-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 [&::-webkit-search-cancel-button]:hidden"
              aria-label="Tìm video"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-2 text-stone-400 hover:bg-stone-100"
                aria-label="Xóa tìm kiếm"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {trimmedQuery ? (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">
                {searchResults.length} kết quả cho “{trimmedQuery}”
              </h2>
              {searchResults.length === 0 ? (
                <EmptyState icon={SearchX} title="Không tìm thấy" />
              ) : (
                <ul className="space-y-2">
                  {searchResults.slice(0, MAX_SEARCH_RESULTS).map((v) => (
                    <VideoRow
                      key={v.id}
                      video={v}
                      subtitle={v.playlist_id ? playlistTitleById.get(v.playlist_id) : 'Video'}
                      locked={isVideoLocked(v.id)}
                      hasLesson={lessonIds.has(v.id)}
                      onLockedClick={onLockedClick}
                    />
                  ))}
                  {searchResults.length > MAX_SEARCH_RESULTS && (
                    <li className="py-2 text-center text-xs text-stone-500">
                      Hiển thị {MAX_SEARCH_RESULTS}/{searchResults.length} kết quả
                    </li>
                  )}
                </ul>
              )}
            </section>
          ) : (
            <>
              {/* Nút thêm */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAddMode('playlist')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800"
                >
                  <ListPlus className="h-4 w-4" />
                  Thêm Playlist
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('video')}
                  className="flex items-center justify-center gap-2 rounded-xl bg-white px-3 py-3 text-sm font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200 hover:bg-emerald-50"
                >
                  <Plus className="h-4 w-4" />
                  Thêm Video
                </button>
              </div>

              <LessonVideosSection
                videos={lessonVideos}
                playlistTitleById={playlistTitleById}
                isLocked={isVideoLocked}
                onLockedClick={onLockedClick}
              />

              {/* Playlist */}
              <section>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
                  Playlist ({playlists.length})
                </h2>
                {playlists.length === 0 ? (
                  <EmptyState
                    icon={ListVideo}
                    title="Chưa có playlist"
                  />
                ) : (
                  <ul className="space-y-3">
                    {playlists.map((p) => (
                      <PlaylistCard
                        key={p.id}
                        playlist={p}
                        videos={videosByPlaylist.get(p.id) ?? []}
                        syncing={syncingId === p.id}
                        onSync={handleSync}
                        onDelete={(item) => setPendingDelete({ kind: 'playlist', item })}
                      />
                    ))}
                  </ul>
                )}
              </section>

              {/* Video đơn */}
              <section>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
                  Video ({singleVideos.length})
                </h2>
                {singleVideos.length === 0 ? (
                  <EmptyState
                    icon={Clapperboard}
                    title="Chưa có video"
                  />
                ) : (
                  <ul className="space-y-2">
                    {singleVideos.map((v) => (
                      <VideoRow
                        key={v.id}
                        video={v}
                        onDelete={(item) => setPendingDelete({ kind: 'video', item })}
                        locked={isVideoLocked(v.id)}
                      hasLesson={lessonIds.has(v.id)}
                        onLockedClick={onLockedClick}
                      />
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      )}

      <AddContentDialog mode={addMode} onClose={() => setAddMode(null)} onAdded={() => void load(true)} />

      <ConfirmDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'playlist' ? 'Xóa playlist?' : 'Xóa video?'}
        message={
          pendingDelete?.kind === 'playlist'
            ? `Playlist "${pendingDelete.item.title}" cùng toàn bộ ${
                videosByPlaylist.get(pendingDelete.item.id)?.length ?? 0
              } video, tiến độ, bài học và thẻ đã lưu bên trong sẽ bị xóa vĩnh viễn.`
            : pendingDelete
              ? `Video "${pendingDelete.item.title}" cùng tiến độ, bài học và thẻ đã lưu sẽ bị xóa vĩnh viễn.`
              : ''
        }
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => !deleting && setPendingDelete(null)}
      />
    </div>
  );
}
