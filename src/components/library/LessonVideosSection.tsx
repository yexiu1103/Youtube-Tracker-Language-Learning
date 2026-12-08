import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import type { Video } from '../../types';
import VideoRow from './VideoRow';

interface LessonVideosSectionProps {
  videos: Video[];
  playlistTitleById: Map<string, string>;
  isLocked: (id: string) => boolean;
  onLockedClick: () => void;
}

const PREVIEW_COUNT = 3;

/** Mục "Video có bài học" trong Thư viện: 3 video xem gần nhất, "Xem tất cả" mở trang riêng /lessons. */
export default function LessonVideosSection({ videos, playlistTitleById, isLocked, onLockedClick }: LessonVideosSectionProps) {
  if (videos.length === 0) return null;

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-stone-500">
          <FileText className="h-4 w-4 text-sky-600" />
          Video có bài học ({videos.length})
        </h2>
        {videos.length > PREVIEW_COUNT && (
          <Link to="/lessons" className="rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50">
            Xem tất cả
          </Link>
        )}
      </div>
      <ul className="space-y-2">
        {videos.slice(0, PREVIEW_COUNT).map((v) => (
          <VideoRow
            key={v.id}
            video={v}
            subtitle={v.playlist_id ? playlistTitleById.get(v.playlist_id) : 'Video'}
            hasLesson
            locked={isLocked(v.id)}
            onLockedClick={onLockedClick}
          />
        ))}
      </ul>
    </section>
  );
}
