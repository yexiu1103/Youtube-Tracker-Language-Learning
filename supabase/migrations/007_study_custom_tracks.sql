-- =============================================================================
-- Lịch học: giáo trình tự thêm, link riêng từng bài, lịch học cho tiếng Đức.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
-- Không đụng tới dữ liệu đang có. Gồm luôn nội dung migration 006.
--
--   study_plan_settings: id = 1 → tiếng Nhật, id = 2 → tiếng Đức
--     rest_weekday = -1: không có ngày nghỉ chung (tiếng Đức)
--     custom_tasks:  [{ "id", "date", "title", "link" }]                          — bài tự thêm (006)
--     custom_tracks: [{ "id", "name", "link", "start_unit", "end_unit",
--                       "days_per_unit", "start_date", "rest_weekdays": [0..6] }] — giáo trình tự thêm
--     track_meta:    { "<track id>": { "name": "...", "group": "..." | null } } — đổi tên / nhóm giáo trình có sẵn
--   study_task_progress.link: link riêng của 1 bài (ghi đè link của giáo trình)
-- =============================================================================

alter table public.study_plan_settings
  add column if not exists custom_tasks  jsonb not null default '[]'::jsonb,
  add column if not exists custom_tracks jsonb not null default '[]'::jsonb,
  add column if not exists track_meta    jsonb not null default '{}'::jsonb;

alter table public.study_plan_settings drop constraint if exists study_plan_settings_id_check;
alter table public.study_plan_settings add constraint study_plan_settings_id_check check (id in (1, 2));

alter table public.study_plan_settings drop constraint if exists study_plan_settings_rest_weekday_check;
alter table public.study_plan_settings add constraint study_plan_settings_rest_weekday_check check (rest_weekday between -1 and 6);

alter table public.study_task_progress add column if not exists link text;

-- Làm mới cache cấu trúc bảng của Supabase API
notify pgrst, 'reload schema';
