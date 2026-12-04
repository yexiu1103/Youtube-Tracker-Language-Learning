/** 75 -> "1:15", 3723 -> "1:02:03" */
export function formatDuration(totalSeconds: number): string {
  const total = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** % tiến độ, làm tròn và giới hạn 0..100 */
export function progressPercent(watchedSec: number, durationSec: number): number {
  if (!durationSec || durationSec <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((watchedSec / durationSec) * 100)));
}

/** Chuẩn hóa để tìm kiếm không phân biệt hoa/thường và dấu (cả tiếng Việt lẫn tiếng Đức). */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** "vừa xong", "5 phút trước", "3 ngày trước"... */
export function formatRelativeTime(iso: string | null): string {
  if (!iso) return '';
  const diffSec = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (diffSec < 60) return 'vừa xong';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min} phút trước`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}
