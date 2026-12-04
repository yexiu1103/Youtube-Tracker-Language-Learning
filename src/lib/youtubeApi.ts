import type {
  ParsedYouTubeInput,
  YouTubePlaylistMeta,
  YouTubePlaylistWithVideos,
  YouTubeVideoMeta,
} from '../types';

const API_BASE = 'https://www.googleapis.com/youtube/v3';
const MAX_IDS_PER_REQUEST = 50;
const MAX_PLAYLIST_PAGES = 200; // 200 × 50 = 10.000 video, đủ an toàn

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{13,64}$/;

// ============================================================================
// Parse URL / ID
// ============================================================================

function toUrl(input: string): URL | null {
  const s = input.trim();
  if (!s) return null;
  const withProtocol = /^https?:\/\//i.test(s) ? s : /youtu\.?be/i.test(s) ? `https://${s}` : null;
  if (!withProtocol) return null;
  try {
    return new URL(withProtocol);
  } catch {
    return null;
  }
}

function normalizeHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
}

function isYouTubeHost(host: string): boolean {
  return host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be';
}

/** Lấy Video ID từ URL (watch, youtu.be, shorts, embed, live) hoặc ID 11 ký tự. */
export function parseVideoId(input: string): string | null {
  const s = input.trim();
  if (VIDEO_ID_RE.test(s)) return s;

  const url = toUrl(s);
  if (!url) return null;
  const host = normalizeHost(url);
  if (!isYouTubeHost(host)) return null;

  let candidate: string | null = null;
  const segments = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    candidate = segments[0] ?? null;
  } else if (url.searchParams.get('v')) {
    candidate = url.searchParams.get('v');
  } else if (segments.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(segments[0])) {
    candidate = segments[1];
  }

  return candidate && VIDEO_ID_RE.test(candidate) ? candidate : null;
}

/** Lấy Playlist ID từ URL có tham số list=... hoặc chuỗi ID playlist thuần. */
export function parsePlaylistId(input: string): string | null {
  const s = input.trim();
  const url = toUrl(s);

  if (!url) {
    return PLAYLIST_ID_RE.test(s) ? s : null;
  }
  if (!isYouTubeHost(normalizeHost(url))) return null;

  const list = url.searchParams.get('list');
  return list && PLAYLIST_ID_RE.test(list) ? list : null;
}

/** Tự nhận diện input là Playlist hay Video đơn. */
export function parseYouTubeInput(input: string): ParsedYouTubeInput | null {
  const url = toUrl(input);
  const videoId = parseVideoId(input);
  const playlistId = parsePlaylistId(input);

  if (url && url.pathname.startsWith('/playlist') && playlistId) {
    return { kind: 'playlist', playlistId };
  }
  if (videoId) {
    return playlistId ? { kind: 'video', videoId, playlistId } : { kind: 'video', videoId };
  }
  if (playlistId) return { kind: 'playlist', playlistId };
  return null;
}

// ============================================================================
// Thời lượng ISO 8601
// ============================================================================

const ISO_DURATION_RE =
  /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;

/** "PT1H2M3S" -> 3723. Trả về 0 nếu chuỗi rỗng/không hợp lệ (vd. livestream "P0D"). */
export function parseIsoDuration(iso: string | null | undefined): number {
  if (!iso) return 0;
  const m = ISO_DURATION_RE.exec(iso.trim());
  if (!m) return 0;
  const [, w, d, h, min, s] = m;
  const total =
    Number(w ?? 0) * 7 * 86400 +
    Number(d ?? 0) * 86400 +
    Number(h ?? 0) * 3600 +
    Number(min ?? 0) * 60 +
    Number(s ?? 0);
  return Math.round(total);
}

// ============================================================================
// Gọi YouTube Data API v3
// ============================================================================

interface YtThumbnail {
  url: string;
}
type YtThumbnails = Partial<Record<'default' | 'medium' | 'high' | 'standard' | 'maxres', YtThumbnail>>;

interface YtListResponse<T> {
  items?: T[];
  nextPageToken?: string;
}

interface YtPlaylistResource {
  id: string;
  snippet?: { title?: string; thumbnails?: YtThumbnails };
}

interface YtPlaylistItemResource {
  contentDetails?: { videoId?: string };
}

interface YtVideoResource {
  id: string;
  snippet?: { title?: string; thumbnails?: YtThumbnails };
  contentDetails?: { duration?: string };
}

function pickThumbnail(thumbs?: YtThumbnails): string | null {
  if (!thumbs) return null;
  return (
    thumbs.high?.url ?? thumbs.medium?.url ?? thumbs.standard?.url ?? thumbs.default?.url ?? thumbs.maxres?.url ?? null
  );
}

function getApiKey(): string {
  const key = import.meta.env.VITE_YOUTUBE_API_KEY?.trim();
  if (!key) throw new Error('Chưa cấu hình VITE_YOUTUBE_API_KEY trong file .env.local.');
  return key;
}

function translateYtError(status: number, reason?: string, message?: string): string {
  switch (reason) {
    case 'quotaExceeded':
    case 'dailyLimitExceeded':
      return 'YouTube API đã hết hạn mức (quota) hôm nay. Thử lại vào ngày mai.';
    case 'keyInvalid':
    case 'badRequest':
      if (/api key/i.test(message ?? '')) return 'YouTube API key không hợp lệ.';
      break;
    case 'accessNotConfigured':
      return 'Chưa bật "YouTube Data API v3" cho API key này trong Google Cloud Console.';
    case 'playlistNotFound':
      return 'Không tìm thấy Playlist (có thể là riêng tư hoặc sai ID).';
    case 'forbidden':
    case 'playlistItemsNotAccessible':
      return 'Không có quyền truy cập Playlist này (có thể đang để riêng tư).';
  }
  if (status === 403) return 'YouTube API từ chối yêu cầu (403). Kiểm tra API key và giới hạn domain.';
  if (status === 404) return 'Không tìm thấy dữ liệu trên YouTube.';
  return `Lỗi YouTube API (${status}): ${message ?? 'không rõ nguyên nhân'}`;
}

async function ytGet<T>(path: string, params: Record<string, string>): Promise<T> {
  const query = new URLSearchParams({ ...params, key: getApiKey() });
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/${path}?${query.toString()}`);
  } catch {
    throw new Error('Không kết nối được YouTube. Kiểm tra lại mạng.');
  }

  const data = (await res.json().catch(() => null)) as
    | (T & { error?: { message?: string; errors?: { reason?: string }[] } })
    | null;

  if (!res.ok) {
    throw new Error(translateYtError(res.status, data?.error?.errors?.[0]?.reason, data?.error?.message));
  }
  if (!data) throw new Error('YouTube trả về dữ liệu rỗng.');
  return data;
}

/** Lấy tiêu đề & thumbnail của Playlist. */
export async function fetchPlaylistMeta(playlistId: string): Promise<YouTubePlaylistMeta> {
  const data = await ytGet<YtListResponse<YtPlaylistResource>>('playlists', {
    part: 'snippet',
    id: playlistId,
    maxResults: '1',
  });
  const item = data.items?.[0];
  if (!item) throw new Error('Không tìm thấy Playlist (có thể là riêng tư hoặc sai ID).');
  return {
    youtubePlaylistId: playlistId,
    title: item.snippet?.title?.trim() || 'Playlist không tên',
    thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
  };
}

/** Lấy toàn bộ Video ID trong Playlist (tự phân trang qua nextPageToken), giữ đúng thứ tự. */
export async function fetchPlaylistVideoIds(playlistId: string): Promise<string[]> {
  const ids: string[] = [];
  const seen = new Set<string>();
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PLAYLIST_PAGES; page++) {
    const params: Record<string, string> = {
      part: 'contentDetails',
      playlistId,
      maxResults: String(MAX_IDS_PER_REQUEST),
    };
    if (pageToken) params.pageToken = pageToken;

    const data = await ytGet<YtListResponse<YtPlaylistItemResource>>('playlistItems', params);
    for (const item of data.items ?? []) {
      const id = item.contentDetails?.videoId;
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return ids;
}

/**
 * Lấy metadata (tiêu đề, thumbnail, thời lượng) cho danh sách Video ID, chia lô 50.
 * Video bị xóa / riêng tư sẽ không có trong kết quả. Thứ tự giữ theo input.
 */
export async function fetchVideosDetails(videoIds: string[]): Promise<YouTubeVideoMeta[]> {
  const byId = new Map<string, YouTubeVideoMeta>();

  for (let i = 0; i < videoIds.length; i += MAX_IDS_PER_REQUEST) {
    const chunk = videoIds.slice(i, i + MAX_IDS_PER_REQUEST);
    const data = await ytGet<YtListResponse<YtVideoResource>>('videos', {
      part: 'snippet,contentDetails',
      id: chunk.join(','),
      maxResults: String(MAX_IDS_PER_REQUEST),
    });
    for (const item of data.items ?? []) {
      byId.set(item.id, {
        youtubeVideoId: item.id,
        title: item.snippet?.title?.trim() || 'Video không tên',
        thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
        durationSec: parseIsoDuration(item.contentDetails?.duration),
      });
    }
  }

  return videoIds.map((id) => byId.get(id)).filter((v): v is YouTubeVideoMeta => Boolean(v));
}

/** Lấy metadata 1 video đơn. */
export async function fetchVideoMeta(videoId: string): Promise<YouTubeVideoMeta> {
  const [video] = await fetchVideosDetails([videoId]);
  if (!video) throw new Error('Không tìm thấy video (có thể đã bị xóa hoặc để riêng tư).');
  return video;
}

/** Lấy Playlist kèm đầy đủ video và thời lượng. */
export async function fetchPlaylistWithVideos(playlistId: string): Promise<YouTubePlaylistWithVideos> {
  const meta = await fetchPlaylistMeta(playlistId);
  const ids = await fetchPlaylistVideoIds(playlistId);
  const videos = await fetchVideosDetails(ids);
  return {
    ...meta,
    thumbnailUrl: meta.thumbnailUrl ?? videos[0]?.thumbnailUrl ?? null,
    videos,
  };
}

/** Thumbnail dự phòng khi DB không lưu thumbnail. */
export function fallbackThumbnail(youtubeVideoId: string): string {
  return `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`;
}
