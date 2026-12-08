import { supabase } from './supabase';
import type { LessonPayload, VideoLesson } from '../types';

function normalize(row: Record<string, unknown>): VideoLesson {
  return {
    video_id: String(row.video_id),
    sentences: Array.isArray(row.sentences) ? (row.sentences as VideoLesson['sentences']) : [],
    vocabulary: Array.isArray(row.vocabulary) ? (row.vocabulary as VideoLesson['vocabulary']) : [],
    grammar_and_particles: Array.isArray(row.grammar_and_particles)
      ? (row.grammar_and_particles as VideoLesson['grammar_and_particles'])
      : [],
    updated_at: String(row.updated_at ?? ''),
  };
}

/** Bài học đã cache của video, hoặc null nếu chưa nhập. */
export async function fetchLesson(videoId: string): Promise<VideoLesson | null> {
  const { data, error } = await supabase.from('video_lessons').select('*').eq('video_id', videoId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const lesson = normalize(data as Record<string, unknown>);
  return lesson.sentences.length > 0 || lesson.vocabulary.length > 0 || lesson.grammar_and_particles.length > 0
    ? lesson
    : null;
}

/** Lưu (ghi đè) toàn bộ bài học của video. */
export async function saveLesson(videoId: string, payload: LessonPayload): Promise<VideoLesson> {
  const { data, error } = await supabase
    .from('video_lessons')
    .upsert(
      {
        video_id: videoId,
        sentences: payload.sentences,
        vocabulary: payload.vocabulary,
        grammar_and_particles: payload.grammar_and_particles,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'video_id' },
    )
    .select('*')
    .single();
  if (error) throw error;
  return normalize(data as Record<string, unknown>);
}

/** id các video đã có bài học (có ít nhất 1 câu transcript). Chỉ lấy cột video_id cho nhẹ. */
export async function fetchLessonVideoIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('video_lessons').select('video_id').neq('sentences', '[]');
  if (error) throw error;
  return new Set(((data ?? []) as { video_id: string }[]).map((r) => r.video_id));
}
