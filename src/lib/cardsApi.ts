import { supabase } from './supabase';
import { fetchAllRows } from './libraryApi';
import type { SrsPatch } from './srs';
import { toLocalDateString } from './date';
import type { Language } from './languages';
import type { CardType, LessonGrammar, LessonSentence, LessonVocab, SavedCard } from '../types';

export interface NewCardInput {
  /** null = thẻ từ Lịch học (không gắn video) */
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
}

export type SavedCardRef = Pick<SavedCard, 'id' | 'term' | 'card_type' | 'context_sentence'>;

/** Khóa nhận diện "đã lưu" trong phạm vi 1 video. */
export function cardKey(c: { card_type: string; term: string; context_sentence: string }): string {
  return `${c.card_type}\u0001${c.term.trim()}\u0001${c.context_sentence.trim()}`;
}

const orNull = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);

export function vocabToCard(videoId: string, v: LessonVocab, context: string): NewCardInput {
  return {
    video_id: videoId,
    term: v.term,
    target_in_sentence: orNull(v.target_in_sentence),
    card_type: v.type,
    meaning_en: orNull(v.meaning_en),
    meaning_vi: orNull(v.meaning_vi),
    explanation_vi: null,
    nuance: null,
    note: orNull(v.note),
    context_sentence: context.trim() || v.term,
  };
}

export function grammarToCard(videoId: string, g: LessonGrammar, context: string): NewCardInput {
  return {
    video_id: videoId,
    term: g.point,
    target_in_sentence: orNull(g.target_in_sentence),
    card_type: g.category,
    meaning_en: null,
    meaning_vi: null,
    explanation_vi: orNull(g.explanation_vi),
    nuance: orNull(g.nuance),
    note: null,
    context_sentence: context.trim() || g.point,
  };
}

/** Lưu cả câu: mặt trước là câu tiếng Đức, mặt sau là nghĩa Việt/Anh. */
export function sentenceToCard(videoId: string, s: LessonSentence): NewCardInput {
  return {
    video_id: videoId,
    term: s.de,
    target_in_sentence: null,
    card_type: 'sentence',
    meaning_en: orNull(s.en),
    meaning_vi: orNull(s.vi),
    explanation_vi: null,
    nuance: null,
    note: null,
    context_sentence: s.de,
  };
}

export async function fetchCardRefsForVideo(videoId: string): Promise<SavedCardRef[]> {
  const { data, error } = await supabase
    .from('saved_cards')
    .select('id, term, card_type, context_sentence')
    .eq('video_id', videoId);
  if (error) throw error;
  return (data ?? []) as SavedCardRef[];
}

export async function insertCard(input: NewCardInput, language: Language): Promise<SavedCardRef> {
  const { data, error } = await supabase
    .from('saved_cards')
    // Ghi rõ ngày ôn đầu tiên theo giờ máy (default current_date của DB là ngày UTC)
    .insert({ ...input, language, next_review_date: toLocalDateString() })
    .select('id, term, card_type, context_sentence')
    .single();
  if (error) throw error;
  return data as SavedCardRef;
}

export async function deleteCard(id: string): Promise<void> {
  const { error } = await supabase.from('saved_cards').delete().eq('id', id);
  if (error) throw error;
}

// ============================================================================
// Ghi chú & Phòng luyện tập
// ============================================================================

export interface CardVideo {
  id: string;
  title: string;
  youtube_video_id: string;
  thumbnail_url: string | null;
}

export interface CardWithVideo extends SavedCard {
  video: CardVideo | null;
}

/** Toàn bộ thẻ đã lưu kèm thông tin video (embed qua khóa ngoại video_id). */
export function fetchAllCards(language: Language): Promise<CardWithVideo[]> {
  return fetchAllRows<CardWithVideo>((from, to) =>
    supabase
      .from('saved_cards')
      .select('*, video:videos(id, title, youtube_video_id, thumbnail_url)')
      .eq('language', language)
      .order('created_at', { ascending: true })
      .range(from, to),
  );
}

export async function updateCardSrs(id: string, patch: SrsPatch): Promise<void> {
  const { error } = await supabase.from('saved_cards').update(patch).eq('id', id);
  if (error) throw error;
}
