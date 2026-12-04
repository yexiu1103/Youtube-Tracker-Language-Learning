// ============================================================================
// Nạp YouTube IFrame Player API (chỉ 1 lần) + khai báo kiểu tối thiểu
// ============================================================================

export const PlayerState = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  getPlayerState(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

interface YTEvent {
  target: YTPlayer;
  data: number;
}

export interface YTPlayerOptions {
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (e: YTEvent) => void;
    onStateChange?: (e: YTEvent) => void;
    onError?: (e: YTEvent) => void;
  };
}

interface YTNamespace {
  Player: new (element: HTMLElement, options: YTPlayerOptions) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

export function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      script.remove();
      reject(new Error('Không tải được YouTube Player. Kiểm tra lại mạng.'));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

export function describePlayerError(code: number): string {
  switch (code) {
    case 2:
      return 'Video ID không hợp lệ.';
    case 5:
      return 'Trình duyệt không phát được video này (lỗi HTML5).';
    case 100:
      return 'Video không tồn tại hoặc đã bị đặt riêng tư.';
    case 101:
    case 150:
      return 'Chủ sở hữu không cho phép nhúng video này ra ngoài YouTube.';
    default:
      return `Lỗi trình phát YouTube (mã ${code}).`;
  }
}
