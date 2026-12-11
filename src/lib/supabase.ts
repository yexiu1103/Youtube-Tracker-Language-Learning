import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

/** true khi đã điền đủ VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY trong .env.local */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// createClient sẽ ném lỗi nếu URL rỗng, nên dùng giá trị giữ chỗ để app vẫn render
// được và hiển thị hướng dẫn cấu hình thay vì màn hình trắng.
export const supabase = createClient(
  supabaseUrl || 'http://localhost:54321',
  supabaseAnonKey || 'missing-anon-key',
  { auth: { persistSession: false } },
);

/**
 * Gọi thẳng REST API của Supabase (PostgREST) bằng fetch.
 * Dùng khi cần `keepalive: true` để request vẫn được gửi khi trang đang đóng / ẩn.
 */
export async function restRequest(
  path: string,
  init: { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; keepalive?: boolean },
): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('Chưa cấu hình Supabase.');
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    method: init.method,
    keepalive: init.keepalive ?? false,
    headers: {
      apikey: supabaseAnonKey!,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
    throw Object.assign(new Error(data?.message ?? `HTTP ${res.status}`), { code: data?.code });
  }
}

/** Chuyển mọi loại lỗi (Error, PostgrestError, string...) thành câu tiếng Việt dễ hiểu. */
export function describeError(err: unknown): string {
  if (!err) return 'Đã có lỗi không xác định.';
  if (typeof err === 'string') return err;

  const e = err as { message?: string; code?: string; details?: string };
  const message = e.message ?? '';

  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return 'Không kết nối được máy chủ. Kiểm tra mạng hoặc cấu hình Supabase.';
  }
  if (e.code === '23505') return 'Dữ liệu này đã tồn tại.';
  if (e.code === '23514' && /card_type/i.test(message)) {
    return 'Database chưa hỗ trợ loại thẻ này. Hãy chạy file supabase/migrations/002_sentence_cards.sql trong Supabase SQL Editor.';
  }
  if (
    (['42703', 'PGRST204'].includes(e.code ?? '') && /custom_tasks|custom_tracks|track_meta|study_task_progress.*link|'link'/i.test(message)) ||
    (e.code === '23514' && /study_plan_settings/i.test(message))
  ) {
    return 'Database chưa hỗ trợ giáo trình tự thêm. Hãy chạy file supabase/migrations/007_study_custom_tracks.sql trong Supabase SQL Editor.';
  }
  // Chỉ khi thiếu cột / bảng (saved_cards cũng có cột next_review_date nên phải xét mã lỗi)
  if (
    ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(e.code ?? '') &&
    /review_enabled|review_mastered|review_stage|videos\.next_review_date|last_reviewed_at|daily_goals/i.test(message)
  ) {
    return 'Database chưa hỗ trợ lịch ôn tập video. Hãy chạy file supabase/migrations/004_video_review.sql trong Supabase SQL Editor.';
  }
  if (['42P01', 'PGRST205'].includes(e.code ?? '') && /study_plan_settings|study_task_progress/i.test(message)) {
    return 'Database chưa có bảng lịch học. Hãy chạy file supabase/migrations/005_study_plan.sql trong Supabase SQL Editor.';
  }
  if (e.code === '42703' && /language|daily_goal_minutes_ja/i.test(message)) {
    return 'Database chưa hỗ trợ chọn ngôn ngữ. Hãy chạy file supabase/migrations/003_languages.sql trong Supabase SQL Editor.';
  }
  if (e.code === 'PGRST202' || /p_language/i.test(message)) {
    return 'Database chưa cập nhật hàm lưu thời gian nghe. Hãy chạy file supabase/migrations/003_languages.sql trong Supabase SQL Editor.';
  }
  if (e.code === '42P01' || e.code === 'PGRST205' || /relation .* does not exist|could not find the table/i.test(message)) {
    return 'Chưa có bảng dữ liệu. Hãy chạy file supabase/schema.sql trong Supabase SQL Editor.';
  }
  if (e.code === '42501' || /permission denied|row-level security/i.test(message)) {
    return 'Supabase từ chối quyền truy cập. Kiểm tra lại policy trong schema.sql.';
  }
  if (/invalid api key/i.test(message)) return 'Supabase ANON KEY không hợp lệ.';

  return message || 'Đã có lỗi không xác định.';
}
