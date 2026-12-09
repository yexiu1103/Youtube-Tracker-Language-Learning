-- =============================================================================
-- Lịch học tiếng Nhật (N5 → N4): cài đặt lịch + tiến độ từng bài.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
-- Không đụng tới dữ liệu đang có.
-- =============================================================================

-- 1. Cài đặt lịch (chỉ 1 dòng, id = 1)
--    pauses: [{ "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" }]  — đợt tạm nghỉ, lùi toàn bộ lịch
--    shifts: [{ "track": "minna_n5", "from_unit": 3, "days": 2 }] — lùi 1 bài và các bài sau của giáo trình đó
create table if not exists public.study_plan_settings (
  id           int  primary key default 1 check (id = 1),
  start_date   date not null,
  rest_weekday int  not null default 0 check (rest_weekday between 0 and 6),
  pauses       jsonb not null default '[]'::jsonb,
  shifts       jsonb not null default '[]'::jsonb,
  updated_at   timestamptz not null default now()
);

-- 2. Tiến độ từng bài: task_key = "<mã giáo trình>:<số thứ tự bài, từ 0>", vd. "minna_n5:0"
create table if not exists public.study_task_progress (
  task_key         text primary key,
  completed_at     timestamptz,
  note             text,
  review_enabled   boolean not null default false,
  review_mastered  boolean not null default false,
  review_stage     int     not null default 0 check (review_stage between 0 and 4),
  next_review_date date,
  updated_at       timestamptz not null default now()
);

-- App cá nhân 1 người: cho phép đọc/ghi công khai bằng anon key (giống các bảng khác)
do $$
declare
  t text;
begin
  foreach t in array array['study_plan_settings', 'study_task_progress']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists public_all on public.%I', t);
    execute format(
      'create policy public_all on public.%I for all to anon, authenticated using (true) with check (true)',
      t
    );
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end;
$$;
