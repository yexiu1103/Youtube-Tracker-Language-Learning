import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, Lock, Trash2 } from 'lucide-react';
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
  /** Khóa bài mới khi còn video ôn tập hôm nay: không điều hướng, gọi onLockedClick */
  locked?: boolean;
  onLockedClick?: () => void;
  /** Video đã có bài học (transcript): hiện biểu tượng văn bản */
  hasLesson?: boolean;
}

export default function VideoRow({
  video,
  index,
  subtitle,
  onDelete,
  locked = false,
  onLockedClick,
  hasLesson = false,
}: VideoRowProps) {
  const percent = progressPercent(video.watched_sec, video.duration_sec);
  const rowCls = `flex min-w-0 flex-1 items-center gap-3 text-left ${locked ? 'opacity-50' : ''}`;

  const body = (
    <>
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
          <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-800">
            {video.review_mastered && (
              <CheckCircle2
                className="mr-1 inline h-4 w-4 -translate-y-px text-emerald-600"
                aria-label="Đã hoàn thành ôn tập"
              />
            )}
            {hasLesson && (
              <FileText className="mr-1 inline h-4 w-4 -translate-y-px text-sky-600" aria-label="Đã có bài học" />
            )}
            {locked && <Lock className="mr-1 inline h-3.5 w-3.5 -translate-y-px text-stone-500" aria-label="Đang khóa" />}
            {video.title}
          </p>
          {subtitle && <p className="mt-0.5 truncate text-xs text-stone-500">{subtitle}</p>}
          <ProgressBar percent={percent} showLabel className="mt-2" />
        </div>
    </>
  );

  return (
    <li className="flex items-center gap-2 rounded-xl bg-white p-2 shadow-sm ring-1 ring-stone-200/70">
      {locked ? (
        <button type="button" onClick={onLockedClick} className={rowCls}>
          {body}
        </button>
      ) : (
        <Link to={`/watch/${video.id}`} className={rowCls}>
          {body}
        </Link>
      )}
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
