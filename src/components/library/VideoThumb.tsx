import { fallbackThumbnail } from '../../lib/youtubeApi';
import { formatDuration } from '../../lib/format';

interface VideoThumbProps {
  youtubeVideoId: string;
  thumbnailUrl: string | null;
  durationSec?: number;
  className?: string;
}

export default function VideoThumb({ youtubeVideoId, thumbnailUrl, durationSec, className = '' }: VideoThumbProps) {
  return (
    <div className={`relative aspect-video shrink-0 overflow-hidden rounded-lg bg-stone-200 ${className}`}>
      <img
        src={thumbnailUrl || fallbackThumbnail(youtubeVideoId)}
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
      />
      {durationSec ? (
        <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-px text-[10px] font-medium tabular-nums text-white">
          {formatDuration(durationSec)}
        </span>
      ) : null}
    </div>
  );
}
