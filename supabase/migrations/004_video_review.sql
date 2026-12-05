-- =============================================================================
-- Lịch ôn tập Video (4 mốc) + Mục tiêu nghe riêng từng ngày.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
-- Không đụng tới dữ liệu đang có.
-- =============================================================================

-- 1. Lịch ôn tập trên từng video
alter table public.videos add column if not exists review_enabled   boolean not null default false;
alter table public.videos add column if not exists review_mastered  boolean not null default false;
alter table public.videos add column if not exists review_stage     int     not null default 0;
alter table public.videos add column if not exists next_review_date date;
alter table public.videos add column if not exists last_reviewed_at timestamptz;

alter table public.videos drop constraint if exists videos_review_stage_check;
alter table public.videos add constraint videos_review_stage_check check (review_stage between 0 and 4);

create index if not exists videos_review_due_idx
  on public.videos (language, next_review_date)
  where review_enabled = true and review_mastered = false;

-- 2. Mục tiêu phút nghe riêng cho từng ngày (mỗi ngôn ngữ một mục tiêu riêng).
--    Ngày chưa có bản ghi = 30 phút.
create table if not exists public.daily_goals (
  language     text not null default 'de' check (language in ('de', 'ja')),
  goal_date    date not null,
  goal_minutes int  not null default 30 check (goal_minutes between 1 and 600),
  updated_at   timestamptz not null default now(),
  primary key (language, goal_date)
);

-- App cá nhân 1 người: cho phép đọc/ghi công khai bằng anon key (giống các bảng khác)
alter table public.daily_goals enable row level security;
drop policy if exists "daily_goals_public_all" on public.daily_goals;
create policy "daily_goals_public_all" on public.daily_goals
  for all to anon, authenticated using (true) with check (true);
