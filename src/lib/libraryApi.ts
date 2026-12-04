import { supabase } from './supabase';
import {
  fetchPlaylistVideoIds,
  fetchPlaylistWithVideos,
  fetchVideoMeta,
  fetchVideosDetails,
  fetchPlaylistMeta,
  parsePlaylistId,
  parseVideoId,
} from './youtubeApi';
import type { Playlist, Video, YouTubeVideoMeta } from '../types';
import { LANGUAGES, type Language } from './languages';

const PAGE_SIZE = 1000; // giới hạn mặc định của PostgREST
const INSERT_CHUNK = 500;

/** Đọc hết mọi dòng bằng cách phân trang .range() (tránh giới hạn 1000 dòng). */
export async function fetchAllRows<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const page = data ?? [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
  }
  return rows;
}

// ============================================================================
// Đọc dữ liệu
// ============================================================================

export async function fetchPlaylists(language: Language): Promise<Playlist[]> {
  const { data, error } = await supabase
    .from('playlists')
    .select('*')
    .eq('language', language)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Playlist[];
}

export async function fetchPlaylistById(id: string): Promise<Playlist | null> {
  const { data, error } = await supabase.from('playlists').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Playlist | null) ?? null;
}

/** Toàn bộ video (playlist + video đơn), sắp theo thứ tự thêm vào (giữ thứ tự trong playlist). */
export function fetchAllVideos(language: Language): Promise<Video[]> {
  return fetchAllRows<Video>((from, to) =>
    supabase
      .from('videos')
      .select('*')
      .eq('language', language)
      .order('created_at', { ascending: true })
      .range(from, to),
  );
}

export function fetchVideosByPlaylist(playlistId: string): Promise<Video[]> {
  return fetchAllRows<Video>((from, to) =>
    supabase
      .from('videos')
      .select('*')
      .eq('playlist_id', playlistId)
      .order('created_at', { ascending: true })
      .range(from, to),
  );
}

export async function fetchVideoById(id: string): Promise<Video | null> {
  const { data, error } = await supabase.from('videos').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Video | null) ?? null;
}

// ============================================================================
// Ghi dữ liệu
// ============================================================================

/**
 * Tạo các dòng video. created_at được tăng dần từng mili-giây để giữ đúng thứ tự
 * của playlist khi sắp xếp theo created_at.
 */
function buildVideoRows(videos: YouTubeVideoMeta[], playlistId: string | null, language: Language) {
  const base = Date.now();
  return videos.map((v, i) => ({
    playlist_id: playlistId,
    language,
    youtube_video_id: v.youtubeVideoId,
    title: v.title,
    thumbnail_url: v.thumbnailUrl,
    duration_sec: v.durationSec,
    created_at: new Date(base + i).toISOString(),
  }));
}

async function insertVideoRows(rows: ReturnType<typeof buildVideoRows>): Promise<void> {
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const { error } = await supabase.from('videos').insert(rows.slice(i, i + INSERT_CHUNK));
    if (error) throw error;
  }
}

export interface AddPlaylistResult {
  playlist: Playlist;
  videoCount: number;
}

/** Thêm Playlist từ URL/ID: lấy toàn bộ video từ YouTube rồi lưu vào Supabase. */
export async function addPlaylist(rawInput: string, language: Language): Promise<AddPlaylistResult> {
  const youtubePlaylistId = parsePlaylistId(rawInput);
  if (!youtubePlaylistId) {
    throw new Error('Link hoặc ID Playlist không hợp lệ. Hãy dán link có dạng ...?list=PL...');
  }

  const { data: existing, error: existErr } = await supabase
    .from('playlists')
    .select('id, language')
    .eq('youtube_playlist_id', youtubePlaylistId)
    .maybeSingle();
  if (existErr) throw existErr;
  if (existing) {
    const other = (existing as { language?: Language }).language;
    if (other && other !== language) {
      throw new Error(`Playlist này đã có trong thư viện ${LANGUAGES[other].name.toLowerCase()}.`);
    }
    throw new Error('Playlist này đã có trong thư viện. Dùng nút "Cập nhật Playlist" để lấy video mới.');
  }

  const yt = await fetchPlaylistWithVideos(youtubePlaylistId);

  const { data: inserted, error: insertErr } = await supabase
    .from('playlists')
    .insert({
      youtube_playlist_id: yt.youtubePlaylistId,
      title: yt.title,
      thumbnail_url: yt.thumbnailUrl,
      language,
    })
    .select('*')
    .single();
  if (insertErr) throw insertErr;
  const playlist = inserted as Playlist;

  try {
    await insertVideoRows(buildVideoRows(yt.videos, playlist.id, language));
  } catch (err) {
    // Hoàn tác để không để lại playlist rỗng/thiếu video
    await supabase.from('playlists').delete().eq('id', playlist.id);
    throw err;
  }

  return { playlist, videoCount: yt.videos.length };
}

/** Thêm video đơn (playlist_id = null) từ URL/ID. */
export async function addSingleVideo(rawInput: string, language: Language): Promise<Video> {
  const youtubeVideoId = parseVideoId(rawInput);
  if (!youtubeVideoId) {
    throw new Error('Link hoặc ID video không hợp lệ. Hãy dán link dạng youtube.com/watch?v=... hoặc youtu.be/...');
  }

  const { data: existing, error: existErr } = await supabase
    .from('videos')
    .select('id')
    .is('playlist_id', null)
    .eq('language', language)
    .eq('youtube_video_id', youtubeVideoId)
    .maybeSingle();
  if (existErr) throw existErr;
  if (existing) throw new Error('Video này đã có trong danh sách video.');

  const meta = await fetchVideoMeta(youtubeVideoId);
  const [row] = buildVideoRows([meta], null, language);
  const { data, error } = await supabase.from('videos').insert(row).select('*').single();
  if (error) throw error;
  return data as Video;
}

/**
 * Đồng bộ Playlist: chỉ chèn những video chưa có, KHÔNG đụng tới video cũ
 * (giữ nguyên tiến độ và bài học). Trả về số video mới đã thêm.
 */
export async function syncPlaylist(playlist: Playlist): Promise<number> {
  const existingRows = await fetchAllRows<{ youtube_video_id: string }>((from, to) =>
    supabase
      .from('videos')
      .select('youtube_video_id')
      .eq('playlist_id', playlist.id)
      .order('created_at', { ascending: true })
      .range(from, to),
  );
  const existingIds = new Set(existingRows.map((r) => r.youtube_video_id));

  const remoteIds = await fetchPlaylistVideoIds(playlist.youtube_playlist_id);
  const newIds = remoteIds.filter((id) => !existingIds.has(id));

  // Cập nhật tiêu đề / thumbnail playlist nếu đã đổi trên YouTube (không bắt buộc thành công)
  try {
    const meta = await fetchPlaylistMeta(playlist.youtube_playlist_id);
    if (meta.title !== playlist.title || (meta.thumbnailUrl && meta.thumbnailUrl !== playlist.thumbnail_url)) {
      await supabase
        .from('playlists')
        .update({ title: meta.title, thumbnail_url: meta.thumbnailUrl ?? playlist.thumbnail_url })
        .eq('id', playlist.id);
    }
  } catch {
    // bỏ qua: không ảnh hưởng tới việc thêm video mới
  }

  if (newIds.length === 0) return 0;

  const details = await fetchVideosDetails(newIds);
  if (details.length === 0) return 0;

  await insertVideoRows(buildVideoRows(details, playlist.id, playlist.language ?? 'de'));
  return details.length;
}

/** Xóa playlist (video & bài học bên trong bị xóa theo nhờ ON DELETE CASCADE). */
export async function deletePlaylist(id: string): Promise<void> {
  const { error } = await supabase.from('playlists').delete().eq('id', id);
  if (error) throw error;
}

export async function deleteVideo(id: string): Promise<void> {
  const { error } = await supabase.from('videos').delete().eq('id', id);
  if (error) throw error;
}
