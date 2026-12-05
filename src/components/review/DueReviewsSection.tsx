import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import type { ReviewVideo } from '../../lib/videoReview';
import VideoThumb from '../library/VideoThumb';

/** Mục "Cần ôn hôm nay" ở Thư viện: mặc định 1 video, bấm "Xem tất cả" để mở hết. */
export default function DueReviewsSection({ due }: { due: ReviewVideo[] }) {
  const [showAll, setShowAll] = useState(false);
  if (due.length === 0) return null;
  const items = showAll ? due : due.slice(0, 1);

  return (
    <section className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-sky-200">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-sky-800">Cần ôn hôm nay</h2>
        {due.length > 1 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="rounded-lg px-2 py-1 text-xs font-medium text-sky-700 hover:bg-sky-50"
          >
            {showAll ? 'Thu gọn' : 'Xem tất cả'}
          </button>
        )}
      </div>
      {due.length > 1 && <p className="mb-2 px-1 text-xs text-stone-500">Đang có {due.length} video cần ôn</p>}

      <ul className="space-y-2">
        {items.map((v) => (
          <li key={v.id} className="flex items-center gap-3 rounded-xl bg-sky-50/60 p-2">
            <VideoThumb
              youtubeVideoId={v.youtube_video_id}
              thumbnailUrl={v.thumbnail_url}
              durationSec={v.duration_sec}
              className="w-24 shrink-0 sm:w-28"
            />
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-medium leading-snug text-stone-800">{v.title}</p>
              <span className="mt-1 inline-block rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                Mốc {v.review_stage}/4
              </span>
            </div>
            <Link
              to={`/watch/${v.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Ôn ngay
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
