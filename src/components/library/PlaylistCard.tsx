import { Link } from 'react-router-dom';
import { ListVideo, RefreshCw, Trash2 } from 'lucide-react';
import type { Playlist, Video } from '../../types';
import { progressPercent } from '../../lib/format';
import ProgressBar from '../ProgressBar';

interface PlaylistCardProps {
  playlist: Playlist;
  videos: Video[];
  syncing: boolean;
  onSync: (playlist: Playlist) => void;
  onDelete: (playlist: Playlist) => void;
}

/** Tổng hợp tiến độ của cả playlist (theo tổng giây). */
export function playlistStats(videos: Video[]) {
  let duration = 0;
  let watched = 0;
  let completed = 0;
  for (const v of videos) {
    duration += v.duration_sec;
    watched += Math.min(v.watched_sec, v.duration_sec);
    if (v.duration_sec > 0 && v.watched_sec >= v.duration_sec * 0.95) completed++;
  }
  return { duration, percent: progressPercent(watched, duration), completed };
}

export default function PlaylistCard({ playlist, videos, syncing, onSync, onDelete }: PlaylistCardProps) {
  const stats = playlistStats(videos);
  const thumb = playlist.thumbnail_url ?? videos[0]?.thumbnail_url ?? null;

  return (
    <li className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/70">
      <Link to={`/playlist/${playlist.id}`} className="flex gap-3 p-3">
        <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-stone-200 sm:w-40">
          {thumb && <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />}
          <span className="absolute inset-y-0 right-0 flex w-10 flex-col items-center justify-center bg-black/60 text-white">
            <ListVideo className="h-4 w-4" />
            <span className="mt-0.5 text-[11px] font-semibold tabular-nums">{videos.length}</span>
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-semibold leading-snug text-stone-900">{playlist.title}</p>
          <p className="mt-1 text-xs text-stone-500">
            Hoàn thành {stats.completed} video
          </p>
          <ProgressBar percent={stats.percent} showLabel className="mt-2" />
        </div>
      </Link>

      <div className="flex border-t border-stone-100">
        <button
          type="button"
          onClick={() => onSync(playlist)}
          disabled={syncing}
          className="flex flex-1 items-center justify-center gap-2 py-2.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Đang cập nhật...' : 'Cập nhật Playlist'}
        </button>
        <button
          type="button"
          onClick={() => onDelete(playlist)}
          disabled={syncing}
          className="flex items-center justify-center border-l border-stone-100 px-4 text-stone-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
          aria-label={`Xóa playlist ${playlist.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );
}
