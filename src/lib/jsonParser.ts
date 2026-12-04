import type {
  GrammarCategory,
  LessonGrammar,
  LessonPayload,
  LessonSentence,
  LessonVocab,
  VocabType,
} from '../types';

// ============================================================================
// Bóc tách & kiểm tra JSON bài học dán từ AI Chat
// ============================================================================

const VOCAB_TYPES: VocabType[] = ['vocab', 'phrase', 'verb_prep'];
const GRAMMAR_CATEGORIES: GrammarCategory[] = ['modalpartikel', 'grammar', 'syntax'];
const MAX_LISTED_ERRORS = 8;

export type LessonParseResult =
  | { ok: true; payload: LessonPayload; warnings: string[] }
  | { ok: false; error: string };

export interface LessonStats {
  sentences: number;
  vocab: number;
  grammar: number;
  modalpartikel: number;
}

/**
 * Lấy phần JSON từ văn bản người dùng dán vào:
 * - bỏ cặp ```json ... ``` (kể cả khi thiếu dấu ``` đóng)
 * - bỏ lời mở đầu / kết thúc bên ngoài cặp { ... }
 */
export function extractJsonText(raw: string): string {
  let s = raw.replace(/^\uFEFF/, '').trim();

  const fenced = /```[ \t]*[a-zA-Z]*[ \t]*\r?\n?([\s\S]*?)```/.exec(s);
  if (fenced) {
    s = fenced[1].trim();
  } else if (s.startsWith('```')) {
    s = s.replace(/^```[a-zA-Z]*\s*/, '').trim();
  }

  const first = s.indexOf('{');
  const last = s.lastIndexOf('}');
  if (first !== -1 && last > first) s = s.slice(first, last + 1);
  return s;
}

function describeSyntaxError(err: unknown, text: string): string {
  const message = err instanceof Error ? err.message : String(err);
  let line: number | null = null;
  let column: number | null = null;
  let position: number | null = null;

  const lc = /line (\d+) column (\d+)/i.exec(message);
  const pos = /position (\d+)/i.exec(message);
  if (pos) position = Number(pos[1]);
  if (lc) {
    line = Number(lc[1]);
    column = Number(lc[2]);
  } else if (position !== null) {
    const before = text.slice(0, position);
    line = before.split('\n').length;
    column = position - before.lastIndexOf('\n');
  }
  if (position === null && line !== null && column !== null) {
    const lines = text.split('\n');
    position = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0) + column - 1;
  }

  let result = 'Lỗi cú pháp JSON';
  if (line !== null) result += ` tại dòng ${line}, cột ${column}`;
  result += `: ${message}`;
  if (position !== null) {
    const snippet = text.slice(Math.max(0, position - 40), position + 40).replace(/\s+/g, ' ');
    result += `\nGần đoạn: «…${snippet}…»`;
  }
  result +=
    '\nGợi ý: thường do dấu ngoặc kép (") nằm bên trong chuỗi, thiếu/thừa dấu phẩy, hoặc JSON bị cắt cụt do AI trả lời chưa hết.';
  return result;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

const int = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isInteger(v)) return v;
  if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return Number(v.trim());
  return null;
};

function coerceVocabType(v: unknown): VocabType | null {
  const s = str(v).toLowerCase().replace(/[\s-]+/g, '_');
  return (VOCAB_TYPES as string[]).includes(s) ? (s as VocabType) : null;
}

/** Tên gọi khác của loại trợ từ (prompt tiếng Nhật dùng "particle") → lưu chung là 'modalpartikel' */
const PARTICLE_ALIASES = new Set(['particle', 'particles', 'shuujoshi', 'shujoshi', 'joshi', '終助詞', '助詞']);

function coerceCategory(v: unknown): GrammarCategory | null {
  const s = str(v).toLowerCase().replace(/[\s_-]+/g, '');
  if (PARTICLE_ALIASES.has(s)) return 'modalpartikel';
  return (GRAMMAR_CATEGORIES as string[]).includes(s) ? (s as GrammarCategory) : null;
}

/** Parse + validate JSON bài học. Tự sửa lỗi nhỏ (thiếu trường phụ) và báo cảnh báo. */
export function parseLessonJson(raw: string): LessonParseResult {
  const text = extractJsonText(raw);
  if (!text) return { ok: false, error: 'Chưa có nội dung. Hãy dán JSON từ AI Chat vào ô nhập.' };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: describeSyntaxError(err, text) };
  }

  if (!isObj(data)) {
    return {
      ok: false,
      error: 'JSON phải là một object chứa các khóa "sentences", "vocabulary", "grammar_and_particles".',
    };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  // ---------- sentences ----------
  const sentences: LessonSentence[] = [];
  if (!Array.isArray(data.sentences)) {
    errors.push('Thiếu mảng "sentences".');
  } else {
    const seen = new Set<number>();
    let missingTranslation = 0;
    data.sentences.forEach((item, i) => {
      if (!isObj(item)) {
        errors.push(`sentences[${i}] không phải object.`);
        return;
      }
      const index = int(item.index);
      const de = str(item.de);
      if (index === null) errors.push(`sentences[${i}].index phải là số nguyên.`);
      if (!de) errors.push(`sentences[${i}].de đang trống.`);
      if (index !== null && seen.has(index)) errors.push(`sentences[${i}].index = ${index} bị trùng.`);
      if (index === null || !de) return;
      seen.add(index);
      const en = str(item.en);
      const vi = str(item.vi);
      // Tiếng Anh không bắt buộc (prompt tiếng Nhật cố ý để "en" rỗng); chỉ nhắc khi thiếu tiếng Việt
      if (!vi) missingTranslation++;
      sentences.push({ index, de, en, vi });
    });
    if (missingTranslation > 0) warnings.push(`${missingTranslation} câu thiếu bản dịch tiếng Việt.`);
  }
  const sentenceIndexes = new Set(sentences.map((s) => s.index));

  // ---------- vocabulary ----------
  const vocabulary: LessonVocab[] = [];
  if (data.vocabulary === undefined) {
    warnings.push('Không có mảng "vocabulary".');
  } else if (!Array.isArray(data.vocabulary)) {
    errors.push('"vocabulary" phải là mảng.');
  } else {
    let badType = 0;
    let orphan = 0;
    data.vocabulary.forEach((item, i) => {
      if (!isObj(item)) {
        errors.push(`vocabulary[${i}] không phải object.`);
        return;
      }
      const sentence_index = int(item.sentence_index);
      const term = str(item.term);
      if (sentence_index === null) errors.push(`vocabulary[${i}].sentence_index phải là số nguyên.`);
      if (!term) errors.push(`vocabulary[${i}].term đang trống.`);
      if (sentence_index === null || !term) return;
      let type = coerceVocabType(item.type);
      if (!type) {
        badType++;
        type = 'vocab';
      }
      // Từ thêm thủ công (sentence_index = -1) không gắn câu nào: không tính là lỗi lệch câu
      const manual = item.manual === true;
      if (!sentenceIndexes.has(sentence_index) && !(manual && sentence_index === -1)) orphan++;
      const note = str(item.note);
      const contextSentence = str(item.context_sentence);
      vocabulary.push({
        sentence_index,
        term,
        target_in_sentence: str(item.target_in_sentence) || term,
        type,
        meaning_en: str(item.meaning_en),
        meaning_vi: str(item.meaning_vi),
        ...(note ? { note } : {}),
        // Giữ lại thông tin của từ thêm thủ công khi "Sửa JSON hiện tại" rồi lưu
        ...(contextSentence ? { context_sentence: contextSentence } : {}),
        ...(manual ? { manual: true } : {}),
      });
    });
    if (badType > 0) warnings.push(`${badType} từ có "type" không hợp lệ → đã chuyển thành "vocab".`);
    if (orphan > 0) warnings.push(`${orphan} từ có sentence_index không khớp câu nào.`);
  }

  // ---------- grammar_and_particles ----------
  const grammar: LessonGrammar[] = [];
  if (data.grammar_and_particles === undefined) {
    warnings.push('Không có mảng "grammar_and_particles".');
  } else if (!Array.isArray(data.grammar_and_particles)) {
    errors.push('"grammar_and_particles" phải là mảng.');
  } else {
    let badCategory = 0;
    let orphan = 0;
    data.grammar_and_particles.forEach((item, i) => {
      if (!isObj(item)) {
        errors.push(`grammar_and_particles[${i}] không phải object.`);
        return;
      }
      const sentence_index = int(item.sentence_index);
      const point = str(item.point);
      if (sentence_index === null) errors.push(`grammar_and_particles[${i}].sentence_index phải là số nguyên.`);
      if (!point) errors.push(`grammar_and_particles[${i}].point đang trống.`);
      if (sentence_index === null || !point) return;
      let category = coerceCategory(item.category);
      if (!category) {
        badCategory++;
        category = 'grammar';
      }
      if (!sentenceIndexes.has(sentence_index)) orphan++;
      const nuance = str(item.nuance);
      grammar.push({
        sentence_index,
        point,
        target_in_sentence: str(item.target_in_sentence),
        category,
        explanation_vi: str(item.explanation_vi),
        ...(nuance ? { nuance } : {}),
      });
    });
    if (badCategory > 0) warnings.push(`${badCategory} mục có "category" không hợp lệ → đã chuyển thành "grammar".`);
    if (orphan > 0) warnings.push(`${orphan} mục ngữ pháp có sentence_index không khớp câu nào.`);
  }

  if (errors.length > 0) {
    const listed = errors.slice(0, MAX_LISTED_ERRORS).map((e) => `• ${e}`);
    if (errors.length > MAX_LISTED_ERRORS) listed.push(`… và ${errors.length - MAX_LISTED_ERRORS} lỗi khác.`);
    return { ok: false, error: `JSON sai cấu trúc:\n${listed.join('\n')}` };
  }
  if (sentences.length === 0) return { ok: false, error: 'Mảng "sentences" đang rỗng.' };

  sentences.sort((a, b) => a.index - b.index);
  return { ok: true, payload: { sentences, vocabulary, grammar_and_particles: grammar }, warnings };
}

export function lessonStats(p: LessonPayload): LessonStats {
  return {
    sentences: p.sentences.length,
    vocab: p.vocabulary.length,
    grammar: p.grammar_and_particles.length,
    modalpartikel: p.grammar_and_particles.filter((g) => g.category === 'modalpartikel').length,
  };
}

/**
 * Nối thêm bài học (video dài chia nhiều phần): cộng offset (= số câu hiện có)
 * vào index của câu mới và sentence_index của từ vựng / ngữ pháp mới.
 */
export function appendLesson(existing: LessonPayload, incoming: LessonPayload): { merged: LessonPayload; offset: number } {
  const maxIndex = existing.sentences.reduce((m, s) => Math.max(m, s.index), -1);
  const offset = Math.max(existing.sentences.length, maxIndex + 1);
  const minIncoming = incoming.sentences.reduce((m, s) => Math.min(m, s.index), Infinity);
  // Nếu phần mới không bắt đầu từ 0, chuẩn hóa về 0 trước khi cộng offset
  const base = Number.isFinite(minIncoming) ? minIncoming : 0;
  const shift = (i: number) => i - base + offset;

  return {
    offset,
    merged: {
      sentences: [...existing.sentences, ...incoming.sentences.map((s) => ({ ...s, index: shift(s.index) }))],
      vocabulary: [
        ...existing.vocabulary,
        ...incoming.vocabulary.map((v) => ({ ...v, sentence_index: shift(v.sentence_index) })),
      ],
      grammar_and_particles: [
        ...existing.grammar_and_particles,
        ...incoming.grammar_and_particles.map((g) => ({ ...g, sentence_index: shift(g.sentence_index) })),
      ],
    },
  };
}
