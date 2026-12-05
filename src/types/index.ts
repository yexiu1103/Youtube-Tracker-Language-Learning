import type { Language } from '../lib/languages';

export type { Language };

// ============================================================================
// Kiểu dữ liệu dùng chung cho toàn ứng dụng
// ============================================================================

// ---------- JSON bài học (Import / Append) ----------
export interface LessonSentence {
  index: number;
  de: string;
  en: string;
  vi: string;
}

export type VocabType = 'vocab' | 'phrase' | 'verb_prep';

export interface LessonVocab {
  sentence_index: number;
  term: string;
  target_in_sentence: string;
  type: VocabType;
  meaning_en: string;
  meaning_vi: string;
  note?: string;
  /** Chỉ dùng cho từ thêm thủ công không gắn với câu nào (sentence_index = -1) */
  context_sentence?: string;
  /** true nếu người dùng tự thêm qua form */
  manual?: boolean;
}

export type GrammarCategory = 'modalpartikel' | 'grammar' | 'syntax';

export interface LessonGrammar {
  sentence_index: number;
  point: string;
  target_in_sentence: string;
  category: GrammarCategory;
  explanation_vi: string;
  nuance?: string;
}

export interface LessonPayload {
  sentences: LessonSentence[];
  vocabulary: LessonVocab[];
  grammar_and_particles: LessonGrammar[];
}

// ---------- Bảng Supabase ----------
export interface Playlist {
  id: string;
  youtube_playlist_id: string;
  title: string;
  thumbnail_url: string | null;
  language: Language;
  created_at: string;
}

export interface Video {
  id: string;
  playlist_id: string | null;
  youtube_video_id: string;
  title: string;
  thumbnail_url: string | null;
  duration_sec: number;
  watched_sec: number;
  last_position_sec: number;
  last_watched_at: string | null;
  language: Language;
  /** Lịch ôn tập video (4 mốc): đang bật lịch */
  review_enabled: boolean;
  /** Đã hoàn thành cả 4 mốc ôn tập */
  review_mastered: boolean;
  /** Mốc đang chờ ôn: 0 = chưa có lịch, 1..4 */
  review_stage: number;
  /** Ngày ôn tiếp theo YYYY-MM-DD */
  next_review_date: string | null;
  last_reviewed_at: string | null;
  created_at: string;
}

/** Mục tiêu phút nghe riêng của 1 ngày (bảng daily_goals) */
export interface DailyGoal {
  language: Language;
  goal_date: string; // YYYY-MM-DD
  goal_minutes: number;
  updated_at: string;
}

export interface VideoLesson extends LessonPayload {
  video_id: string;
  updated_at: string;
}

export interface DailyLog {
  id: string;
  log_date: string; // YYYY-MM-DD (giờ local)
  video_id: string | null;
  video_title: string;
  seconds_watched: number;
  language: Language;
}

/** 'sentence' = cả câu trong transcript được lưu làm thẻ ôn tập */
export type CardType = VocabType | GrammarCategory | 'sentence';

export interface SavedCard {
  id: string;
  video_id: string | null;
  term: string;
  target_in_sentence: string | null;
  card_type: CardType;
  meaning_en: string | null;
  meaning_vi: string | null;
  explanation_vi: string | null;
  nuance: string | null;
  note: string | null;
  context_sentence: string;
  box_level: number;
  wrong_count: number;
  next_review_date: string; // YYYY-MM-DD
  language: Language;
  created_at: string;
}

export interface UserSettings {
  id: number;
  daily_goal_minutes: number;
  /** Mục tiêu riêng cho tiếng Nhật */
  daily_goal_minutes_ja: number;
  updated_at: string;
}

export interface PromptTemplate {
  id: string;
  title: string;
  description: string | null;
  content: string;
  is_default: boolean;
  language: Language;
  created_at: string;
  updated_at: string;
}

// ---------- YouTube ----------
export type ParsedYouTubeInput =
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'video'; videoId: string; playlistId?: string };

export interface YouTubeVideoMeta {
  youtubeVideoId: string;
  title: string;
  thumbnailUrl: string | null;
  durationSec: number;
}

export interface YouTubePlaylistMeta {
  youtubePlaylistId: string;
  title: string;
  thumbnailUrl: string | null;
}

export interface YouTubePlaylistWithVideos extends YouTubePlaylistMeta {
  videos: YouTubeVideoMeta[];
}
