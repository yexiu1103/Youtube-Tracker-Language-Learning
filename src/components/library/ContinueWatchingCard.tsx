import { Link } from 'react-router-dom';
import { Lock, Play } from 'lucide-react';
import type { Video } from '../../types';
import { formatDuration, formatRelativeTime, progressPercent } from '../../lib/format';
import VideoThumb from './VideoThumb';

interface ContinueWatchingCardProps {
  video: Video;
  playlistTitle?: string;
  locked?: boolean;
  onLockedClick?: () => void;
}

export default function ContinueWatchingCard({ video, playlistTitle, locked = false, onLockedClick }: ContinueWatchingCardProps) {
  const percent = progressPercent(video.watched_sec, video.duration_sec);

  return (
    <section
      className={`overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 to-emerald-900 p-4 text-white shadow-md ${
        locked ? 'opacity-60' : ''
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-200">Đang xem</p>
      <div className="mt-3 flex gap-3">
        <VideoThumb
          youtubeVideoId={video.youtube_video_id}
          thumbnailUrl={video.thumbnail_url}
          durationSec={video.duration_sec}
          className="w-32 ring-1 ring-white/20 sm:w-40"
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-semibold leading-snug">{video.title}</p>
          <p className="mt-1 truncate text-xs text-emerald-100/80">
            {playlistTitle ?? 'Video'} · {formatRelativeTime(video.last_watched_at)}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/20"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-label={`Đã xem ${percent}%`}
        >
          <div className="h-full rounded-full bg-white" style={{ width: `${percent}%` }} />
        </div>
        <span className="text-xs tabular-nums text-emerald-100">{percent}%</span>
      </div>

      {locked ? (
        <button
          type="button"
          onClick={onLockedClick}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-emerald-800 shadow-sm"
        >
          <Lock className="h-4 w-4" />
          Tiếp tục
        </button>
      ) : (
        <Link
          to={`/watch/${video.id}`}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-emerald-800 shadow-sm active:scale-[0.99]"
        >
          <Play className="h-4 w-4 fill-current" />
          Tiếp tục
          {video.last_position_sec > 0 && (
            <span className="font-normal text-emerald-700/80">từ {formatDuration(video.last_position_sec)}</span>
          )}
        </Link>
      )}
    </section>
  );
}
