import { useEffect, useRef, useState } from 'react';
import { CircleAlert, Loader2 } from 'lucide-react';
import { describePlayerError, loadYouTubeIframeApi, type YTPlayer } from '../../lib/youtubePlayer';

interface YouTubePlayerProps {
  youtubeVideoId: string;
  /** Giây bắt đầu (tua tới last_position_sec). Chỉ đọc lúc tạo player. */
  startSeconds: number;
  /** Ngôn ngữ phụ đề ưu tiên ('de' | 'ja') */
  ccLang: string;
  onReady?: (player: YTPlayer) => void;
  onStateChange: (state: number, player: YTPlayer) => void;
}

export default function YouTubePlayer({
  youtubeVideoId,
  startSeconds,
  ccLang,
  onReady,
  onStateChange,
}: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbacksRef = useRef({ onReady, onStateChange });
  const startRef = useRef(startSeconds);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    callbacksRef.current = { onReady, onStateChange };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let destroyed = false;
    let player: YTPlayer | null = null;
    setLoading(true);
    setError(null);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (destroyed) return;
        // YT.Player thay thế phần tử này bằng <iframe>, nên tạo phần tử riêng ngoài React
        const mount = document.createElement('div');
        container.appendChild(mount);
        const start = Math.floor(startRef.current);

        player = new YT.Player(mount, {
          videoId: youtubeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            cc_load_policy: 1,
            cc_lang_pref: ccLang,
            hl: ccLang,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
            ...(start > 0 ? { start } : {}),
          },
          events: {
            onReady: (e) => {
              if (destroyed) return;
              setLoading(false);
              callbacksRef.current.onReady?.(e.target);
            },
            onStateChange: (e) => {
              if (!destroyed) callbacksRef.current.onStateChange(e.data, e.target);
            },
            onError: (e) => {
              if (destroyed) return;
              setLoading(false);
              setError(describePlayerError(e.data));
            },
          },
        });
      })
      .catch((err: unknown) => {
        if (destroyed) return;
        setLoading(false);
        setError(err instanceof Error ? err.message : 'Không tải được YouTube Player.');
      });

    return () => {
      destroyed = true;
      try {
        player?.destroy();
      } catch {
        // bỏ qua
      }
      container.innerHTML = '';
    };
  }, [youtubeVideoId, ccLang]);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-black">
      <div ref={containerRef} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
      {loading && !error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/70">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-stone-900 p-4 text-center text-sm text-white">
          <CircleAlert className="h-6 w-6 text-rose-400" />
          <p>{error}</p>
          <a
            href={`https://www.youtube.com/watch?v=${youtubeVideoId}`}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-emerald-300 underline"
          >
            Mở trên YouTube
          </a>
        </div>
      )}
    </div>
  );
}
