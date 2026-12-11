// ============================================================================
// Giáo trình lịch học tiếng Nhật (N5 → N4), đánh số theo "Ngày học" 1, 2, 3…
// Ngày học chưa phải ngày tháng: studyPlan.ts đổi sang ngày cụ thể (bỏ ngày nghỉ
// hằng tuần, các đợt tạm nghỉ và các lần lùi bài).
// Mỗi phần tử trong `units` là bài của 1 ngày học, bắt đầu từ `startDay`.
// ============================================================================

export type StudyLevel = 'N5' | 'N4';

export interface StudyTrack {
  id: string;
  name: string;
  level: StudyLevel;
  /** Nhóm hiển thị (Kiến thức, Luyện thi, Đọc hiểu…) */
  group: string;
  link: string | null;
  startDay: number;
  /** Nhãn bài của từng ngày học: units[0] học vào startDay */
  units: string[];
  /** Giáo trình tự thêm: có lịch riêng (ngày bắt đầu + thứ nghỉ riêng) */
  custom?: { startDate: string; restWeekdays: number[] };
}

/** 1 bài/ngày: "Bài 1", "Bài 2"… */
function perDay(from: number, to: number, word = 'Bài'): string[] {
  return Array.from({ length: to - from + 1 }, (_, i) => `${word} ${from + i}`);
}

/** 1 bài trong 2 ngày: "Bài 17 · buổi 1/2", "Bài 17 · buổi 2/2"… */
function twoDaysEach(from: number, to: number): string[] {
  return perDay(from, to).flatMap((l) => [`${l} · buổi 1/2`, `${l} · buổi 2/2`]);
}

/** 2 bài/ngày: "Bài 1–2", "Bài 3–4"… */
function twoPerDay(from: number, to: number): string[] {
  const out: string[] = [];
  for (let n = from; n <= to; n += 2) out.push(`Bài ${n}–${Math.min(n + 1, to)}`);
  return out;
}

/** Chia đều `total` câu cho `days` ngày: "Phần 1/28 · câu 1–17"… */
function evenSplit(total: number, days: number): string[] {
  return Array.from({ length: days }, (_, i) => {
    const a = Math.floor((i * total) / days) + 1;
    const b = Math.floor(((i + 1) * total) / days);
    return `Phần ${i + 1}/${days} · câu ${a}–${b}`;
  });
}

/** Đã học hết Kanji số 186 → bắt đầu từ 187, mỗi ngày 6 chữ. */
export const KANJI_START = 187;
export const KANJI_PER_DAY = 6;
/** Ngày học cuối của lịch hiện có (hết N4). Kanji chạy song song tới hết ngày này. */
export const PLAN_LAST_DAY = 187;
/** Ngày học cuối của N5 */
export const N5_LAST_DAY = 55;

function kanjiUnits(days: number): string[] {
  return Array.from({ length: days }, (_, i) => {
    const a = KANJI_START + i * KANJI_PER_DAY;
    return `Kanji ${a}–${a + KANJI_PER_DAY - 1}`;
  });
}

const VN = 'https://www.vnjpclub.com';
const JLPT = 'https://jlpt.vnjpclub.com';

export const STUDY_TRACKS: StudyTrack[] = [
  // ---------------------------------------------------------------- N5 (ngày 1–55)
  { id: 'minna_n5', name: 'Minna no Nihongo N5', level: 'N5', group: 'Kiến thức', link: `${VN}/minna-no-nihongo-n5-so-cap-1/`, startDay: 1, units: twoDaysEach(17, 25) },
  { id: 'speed_n5', name: 'Speed Master N5', level: 'N5', group: 'Kiến thức', link: `${VN}/gioi-thieu/giao-trinh-speed-n5.html`, startDay: 1, units: perDay(1, 40) },
  { id: 'tanki_n5', name: 'Tanki Master N5', level: 'N5', group: 'Kiến thức', link: `${VN}/tanki-master-n5/`, startDay: 1, units: perDay(1, 32) },
  { id: 'gokaku_n5', name: 'Gokaku Dekiru N5', level: 'N5', group: 'Luyện thi', link: `${VN}/gokaku-dekiru-n45/`, startDay: 1, units: perDay(1, 32) },
  { id: 'dokkai_n5', name: 'Đọc hiểu N5', level: 'N5', group: 'Đọc hiểu', link: `${VN}/doc-hieu-n5/`, startDay: 1, units: perDay(1, 55) },
  { id: 'marugoto_n5', name: 'Marugoto N5', level: 'N5', group: 'Nghe hiểu', link: `${VN}/marugoto-n5/`, startDay: 1, units: perDay(1, 45) },

  // ---------------------------------------------------------------- N4 kiến thức (ngày 56–163)
  { id: 'minna_n4', name: 'Minna no Nihongo N4', level: 'N4', group: 'Kiến thức', link: `${VN}/minna-no-nihongo-n4-so-cap-2/`, startDay: 56, units: twoDaysEach(26, 50) },
  { id: 'speed_n4', name: 'Speed Master N4', level: 'N4', group: 'Kiến thức', link: `${VN}/gioi-thieu/giao-trinh-speed-n4.html`, startDay: 56, units: perDay(1, 40) },
  { id: 'miller', name: 'Tiểu thuyết Miller', level: 'N4', group: 'Đọc hiểu', link: `${VN}/tieu-thuyet-miller/`, startDay: 88, units: perDay(1, 18, 'Chương') },
  { id: 'mimikara_n4', name: 'Mimikara Oboeru N4', level: 'N4', group: 'Kiến thức', link: `${VN}/mimikara-n4-nghe-hieu/`, startDay: 96, units: perDay(1, 18) },
  { id: 'somatome_p20', name: 'Somatome Point 20', level: 'N4', group: 'Kiến thức', link: `${VN}/somatome-20-point/`, startDay: 106, units: perDay(1, 20) },
  { id: 'shinkanzen_n4', name: 'Shinkanzen N4', level: 'N4', group: 'Kiến thức', link: `${VN}/shinkanzen-n4/`, startDay: 114, units: perDay(1, 50) },

  // ---------------------------------------------------------------- N4 luyện thi (từ ngày 116)
  { id: 'gokaku_n4', name: 'Gokaku Dekiru N4', level: 'N4', group: 'Luyện thi', link: `${VN}/gokaku-dekiru-n45/`, startDay: 116, units: perDay(1, 18, 'Buổi') },
  { id: 'q500', name: 'Bộ 500 câu hỏi N4–N5', level: 'N4', group: 'Luyện thi', link: `${VN}/500-cau-hoi-n45/`, startDay: 134, units: evenSplit(500, 28) },
  { id: 'dokkai_n4', name: 'Đọc hiểu N4 – 80 bài', level: 'N4', group: 'Đọc hiểu', link: `${VN}/doc-hieu-n4/`, startDay: 116, units: twoPerDay(1, 80) },
  { id: 'choukai_n4', name: 'Nghe hiểu N4 – 11 bài', level: 'N4', group: 'Nghe hiểu', link: `${VN}/nghe-hieu-n4/`, startDay: 116, units: perDay(1, 11) },
  { id: 'marugoto_n4', name: 'Marugoto N4', level: 'N4', group: 'Nghe hiểu', link: `${VN}/marugoto-n4/`, startDay: 127, units: perDay(1, 45) },
  { id: 'vocab_n4', name: 'Luyện từ vựng N4', level: 'N4', group: 'Từ vựng', link: `${JLPT}/luyen-tu-vung-n4.html?type=reading`, startDay: 116, units: perDay(1, 20) },
  { id: 'grammar_n4', name: 'Trắc nghiệm ngữ pháp N4', level: 'N4', group: 'Ngữ pháp', link: `${JLPT}/trac-nghiem-ngu-phap-n4.html?type=all`, startDay: 136, units: twoPerDay(1, 90) },
  { id: 'jlpt_dokkai_n4', name: 'Luyện đọc hiểu JLPT N4', level: 'N4', group: 'Đọc hiểu', link: `${JLPT}/luyen-doc-hieu-n4.html`, startDay: 156, units: perDay(1, 32) },
  { id: 'jlpt_choukai_n4', name: 'Luyện nghe hiểu JLPT N4', level: 'N4', group: 'Nghe hiểu', link: `${JLPT}/luyen-nghe-hieu-n4.html`, startDay: 172, units: perDay(1, 16) },

  // ---------------------------------------------------------------- Kanji (xuyên suốt)
  { id: 'kanji', name: 'Kanji', level: 'N5', group: 'Kanji', link: null, startDay: 1, units: kanjiUnits(PLAN_LAST_DAY) },
];

export const TRACK_BY_ID = new Map(STUDY_TRACKS.map((t) => [t.id, t]));

export function taskKey(trackId: string, unit: number): string {
  return `${trackId}:${unit}`;
}

export function parseTaskKey(key: string): { trackId: string; unit: number } {
  const i = key.lastIndexOf(':');
  return { trackId: key.slice(0, i), unit: Number(key.slice(i + 1)) };
}
