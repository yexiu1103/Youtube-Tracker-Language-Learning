import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import type { Video } from '../../types';
import { progressPercent } from '../../lib/format';
import ProgressBar from '../ProgressBar';
import VideoThumb from './VideoThumb';

interface VideoRowProps {
  video: Video;
  /** Số thứ tự hiển thị (trong playlist) */
  index?: number;
  /** Dòng phụ, vd. tên playlist chứa video */
  subtitle?: string;
  onDelete?: (video: Video) => void;
}

export default function VideoRow({ video, index, subtitle, onDelete }: VideoRowProps) {
  const percent = progressPercent(video.watched_sec, video.duration_sec);

  return (
    <li className="flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm ring-1 ring-stone-200/70">
      <Link to={`/watch/${video.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        {index !== undefined && (
          <span className="w-6 shrink-0 text-center text-xs tabular-nums text-stone-400">{index}</span>
        )}
        <VideoThumb
          youtubeVideoId={video.youtube_video_id}
          thumbnailUrl={video.thumbnail_url}
          durationSec={video.duration_sec}
          className="w-28 sm:w-32"
        />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-800">{video.title}</p>
          {subtitle && <p className="mt-0.5 truncate text-xs text-stone-500">{subtitle}</p>}
          <ProgressBar percent={percent} showLabel className="mt-2" />
        </div>
      </Link>
      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(video)}
          className="shrink-0 rounded-full p-2.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
          aria-label={`Xóa video ${video.title}`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </li>
  );
}
