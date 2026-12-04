import type { SavedCard } from '../types';
import { toLocalDateString } from './date';

/** Số ngày đến lần ôn kế tiếp theo cấp hộp Leitner 1..5 */
export const BOX_INTERVALS = [1, 3, 7, 14, 30] as const;
export const MAX_BOX = 5;

export type SrsPatch = Pick<SavedCard, 'box_level' | 'wrong_count' | 'next_review_date'>;

/** Cộng ngày cho chuỗi YYYY-MM-DD theo lịch local. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return toLocalDateString(new Date(y, m - 1, d + days));
}

/** "Đã nhớ": lên 1 hộp (tối đa 5), hẹn ôn sau [1, 3, 7, 14, 30] ngày theo cấp hộp mới. */
export function rememberPatch(card: SavedCard, today: string): SrsPatch {
  const box = Math.min(MAX_BOX, Math.max(1, card.box_level) + 1);
  return {
    box_level: box,
    wrong_count: card.wrong_count,
    next_review_date: addDays(today, BOX_INTERVALS[box - 1]),
  };
}

/** "Quên": về hộp 1, tăng số lần sai, ôn lại ngay hôm nay. */
export function forgetPatch(card: SavedCard, today: string): SrsPatch {
  return { box_level: 1, wrong_count: card.wrong_count + 1, next_review_date: today };
}

export function isDue(card: SavedCard, today: string): boolean {
  return card.next_review_date <= today;
}

/** Thẻ "hay quên": đã từng sai và vẫn ở hộp thấp */
export function isStruggling(card: SavedCard): boolean {
  return card.wrong_count > 0 && card.box_level <= 2;
}

export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Tách câu để làm Cloze Test: trả về null nếu không tìm thấy target trong câu. */
export function splitCloze(sentence: string, target: string | null): { before: string; answer: string; after: string } | null {
  const t = target?.trim();
  if (!t || !sentence) return null;
  let idx = sentence.indexOf(t);
  if (idx === -1) idx = sentence.toLowerCase().indexOf(t.toLowerCase());
  if (idx === -1) return null;
  return { before: sentence.slice(0, idx), answer: sentence.slice(idx, idx + t.length), after: sentence.slice(idx + t.length) };
}
