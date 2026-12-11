-- =============================================================================
-- German YouTube Learner — Supabase schema
-- Chạy toàn bộ file này trong Supabase Dashboard -> SQL Editor.
-- File có thể chạy lại nhiều lần (idempotent): dùng IF NOT EXISTS / ON CONFLICT.
--
-- LƯU Ý BẢO MẬT: Ứng dụng dành cho 1 người dùng cá nhân, không có đăng nhập.
-- Mỗi bảng BẬT Row Level Security nhưng gắn policy "public_all" cho phép role
-- anon/authenticated đọc-ghi toàn bộ. Như vậy ai có ANON KEY + URL đều đọc-ghi
-- được dữ liệu. Đừng chia sẻ công khai ANON KEY / URL của project này.
-- Muốn khóa lại sau này: xóa policy public_all và thêm policy theo auth.uid().
-- =============================================================================

create extension if not exists pgcrypto;

-- Hàm dùng chung: tự cập nhật cột updated_at khi UPDATE
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. playlists
-- -----------------------------------------------------------------------------
create table if not exists public.playlists (
  id                  uuid primary key default gen_random_uuid(),
  youtube_playlist_id text not null unique,
  title               text not null,
  thumbnail_url       text,
  created_at          timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 2. videos (playlist_id = NULL nghĩa là video đơn)
-- -----------------------------------------------------------------------------
create table if not exists public.videos (
  id                uuid primary key default gen_random_uuid(),
  playlist_id       uuid references public.playlists(id) on delete cascade,
  youtube_video_id  text not null,
  title             text not null,
  thumbnail_url     text,
  duration_sec      int not null default 0,
  watched_sec       int not null default 0,   -- tổng giây đã xem / vị trí xa nhất (tính % tiến độ, cap 100%)
  last_position_sec int not null default 0,   -- vị trí dừng gần nhất để xem tiếp
  last_watched_at   timestamptz,              -- ghim video đang xem dở gần nhất
  created_at        timestamptz not null default now()
);

create index if not exists videos_playlist_id_idx on public.videos (playlist_id, created_at);
create index if not exists videos_last_watched_at_idx on public.videos (last_watched_at desc nulls last);
-- Không trùng video trong cùng 1 playlist (hỗ trợ Sync chỉ chèn video mới)
create unique index if not exists videos_playlist_video_uniq
  on public.videos (playlist_id, youtube_video_id) where playlist_id is not null;
-- Không trùng video đơn
create unique index if not exists videos_single_video_uniq
  on public.videos (youtube_video_id) where playlist_id is null;

-- -----------------------------------------------------------------------------
-- 3. video_lessons (cache JSON bài học cho từng video)
-- -----------------------------------------------------------------------------
create table if not exists public.video_lessons (
  video_id              uuid primary key references public.videos(id) on delete cascade,
  sentences             jsonb not null default '[]'::jsonb,
  vocabulary            jsonb not null default '[]'::jsonb,
  grammar_and_particles jsonb not null default '[]'::jsonb,
  updated_at            timestamptz not null default now()
);

drop trigger if exists video_lessons_set_updated_at on public.video_lessons;
create trigger video_lessons_set_updated_at
  before update on public.video_lessons
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. daily_logs (cộng dồn giây nghe thực tế theo ngày local & video)
-- -----------------------------------------------------------------------------
create table if not exists public.daily_logs (
  id              uuid primary key default gen_random_uuid(),
  log_date        date not null,                                    -- YYYY-MM-DD theo giờ local
  video_id        uuid references public.videos(id) on delete set null,
  video_title     text not null,                                    -- snapshot tiêu đề
  seconds_watched int not null default 0,
  constraint daily_logs_date_video_uniq unique (log_date, video_id)
);

create index if not exists daily_logs_log_date_idx on public.daily_logs (log_date);

-- Upsert cộng dồn giây (gọi qua supabase.rpc('increment_daily_log', {...})).
create or replace function public.increment_daily_log(
  p_log_date date,
  p_video_id uuid,
  p_video_title text,
  p_seconds int
)
returns void
language sql
as $$
  insert into public.daily_logs (log_date, video_id, video_title, seconds_watched)
  values (p_log_date, p_video_id, p_video_title, greatest(p_seconds, 0))
  on conflict (log_date, video_id)
  do update set
    seconds_watched = public.daily_logs.seconds_watched + greatest(excluded.seconds_watched, 0),
    video_title     = excluded.video_title;
$$;

-- -----------------------------------------------------------------------------
-- 5. saved_cards (Note & Flashcard SRS — KHÔNG lọc trùng giữa các video)
-- -----------------------------------------------------------------------------
create table if not exists public.saved_cards (
  id                 uuid primary key default gen_random_uuid(),
  video_id           uuid references public.videos(id) on delete cascade,
  term               text not null,
  target_in_sentence text,
  card_type          text not null,  -- ràng buộc giá trị: xem saved_cards_card_type_check bên dưới
  meaning_en         text,
  meaning_vi         text,
  explanation_vi     text,
  nuance             text,
  note               text,
  context_sentence   text not null,
  box_level          int not null default 1 check (box_level between 1 and 5),  -- Leitner 1..5
  wrong_count        int not null default 0,
  next_review_date   date not null default current_date,
  created_at         timestamptz not null default now()
);

-- 'sentence' = cả câu trong Transcript được lưu làm thẻ ôn tập
alter table public.saved_cards drop constraint if exists saved_cards_card_type_check;
alter table public.saved_cards
  add constraint saved_cards_card_type_check
  check (card_type in ('vocab', 'phrase', 'verb_prep', 'modalpartikel', 'grammar', 'syntax', 'sentence'));

create index if not exists saved_cards_video_id_idx on public.saved_cards (video_id);
create index if not exists saved_cards_next_review_idx on public.saved_cards (next_review_date);

-- -----------------------------------------------------------------------------
-- 6. user_settings (1 dòng duy nhất id = 1)
-- -----------------------------------------------------------------------------
create table if not exists public.user_settings (
  id                 int primary key default 1 check (id = 1),
  daily_goal_minutes int not null default 30,
  updated_at         timestamptz not null default now()
);

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. prompt_templates
-- -----------------------------------------------------------------------------
create table if not exists public.prompt_templates (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  content     text not null,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

drop trigger if exists prompt_templates_set_updated_at on public.prompt_templates;
create trigger prompt_templates_set_updated_at
  before update on public.prompt_templates
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Quyền truy cập công khai (dùng cá nhân 1 người) — xem ghi chú đầu file
-- -----------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'playlists', 'videos', 'video_lessons', 'daily_logs',
    'saved_cards', 'user_settings', 'prompt_templates'
  ]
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

grant execute on function public.increment_daily_log(date, uuid, text, int) to anon, authenticated;

-- =============================================================================
-- SEED DỮ LIỆU MẶC ĐỊNH
-- =============================================================================

insert into public.user_settings (id, daily_goal_minutes)
values (1, 30)
on conflict (id) do nothing;

insert into public.prompt_templates (title, description, content, is_default)
select
  'Prompt All-in-One: Transcript + Dịch + Từ vựng + Modalpartikel (JSON)',
  null,
  $prompt$Bạn là biên tập viên bản xứ tiếng Đức và giáo sư ngôn ngữ học chuyên dạy tiếng Đức cho người Việt (trình độ A1–C1).
Dưới đây là bản transcript tự động (ASR) từ một video YouTube tiếng Đức bị thiếu dấu câu và có lỗi nghe nhầm.

NHIỆM VỤ:
1. Làm sạch & Dịch ("sentences"):
   - Sửa lỗi nghe nhầm (ASR) theo ngữ cảnh tự nhiên, viết hoa chuẩn danh từ (Nomen), nối danh từ ghép bị tách sai và ngắt thành từng câu hoàn chỉnh. Không tóm tắt hay lược bỏ nội dung.
   - Đánh số "index" liên tục từ 0, 1, 2... cho từng câu.
   - Dịch từng câu sang tiếng Anh ("en") và tiếng Việt ("vi") tự nhiên, sát sắc thái nói.

2. Trích xuất Từ vựng & Cụm từ ("vocabulary"):
   - Nhặt các từ vựng mang nghĩa nội dung đáng học (từ A1 trở lên), cụm từ cố định (Phrasen/Redewendungen) và động từ có giới từ. Bỏ qua các từ chức năng quá cơ bản như đại từ nhân xưng (ich, du...), mạo từ đơn lẻ, trợ động từ (sein, haben, werden) và liên từ (und, aber, oder).
   - Quy chuẩn "term":
     * Danh từ: kèm mạo từ và số nhiều (VD: "die Entscheidung, -en").
     * Động từ tách: đánh dấu tiền tố tách (VD: "auf|fallen").
     * Động từ phản thân/giới từ: ghi rõ cách (VD: "sich kümmern um + Akk").
   - "sentence_index": Ghi chính xác số "index" của câu trong mảng "sentences" chứa từ đó.
   - "target_in_sentence": Copy chính xác từ/cụm từ y hệt như cách nó xuất hiện trong câu gốc "de" (để hệ thống tạo Cloze Test).

3. Phân tích Ngữ pháp & Modalpartikel ("grammar_and_particles"):
   - Bóc tách các cấu trúc ngữ pháp hay (Konjunktiv II, Passiv, câu phụ, giới từ nâng cao...) và BẮT HẾT toàn bộ Modalpartikel (doch, mal, halt, eben, ja, wohl, schon, denn, bloß, eigentlich...).
   - Với Modalpartikel: KHÔNG dịch nghĩa từ điển khô cứng. Giải thích kỹ sắc thái cảm xúc và ý đồ giao tiếp của người nói trong chính câu đó.
   - "sentence_index": Ghi chính xác số "index" của câu chứa điểm ngữ pháp/Modalpartikel đó.
   - "target_in_sentence": Copy chính xác từ Modalpartikel hoặc cụm cấu trúc xuất hiện trong câu gốc "de".

QUY TẮC ĐẦU RA BẮT BUỘC (VI PHẠM SẼ LỖI HỆ THỐNG):
- CHỈ xuất ra MỘT khối code block JSON hợp lệ duy nhất. Không thêm bất kỳ lời mở đầu, giải thích hay lời kết nào bên ngoài.
- Tuyệt đối không dùng dấu ngoặc kép (") bên trong giá trị chuỗi; nếu cần trích dẫn trong lời giải thích, hãy dùng dấu ngoặc đơn (').
- Giá trị trường "type" CHỈ ĐƯỢC PHÉP là một trong 3 chuỗi: "vocab", "phrase", "verb_prep".
- Giá trị trường "category" CHỈ ĐƯỢC PHÉP là một trong 3 chuỗi: "modalpartikel", "grammar", "syntax".
- Tuân thủ chính xác cấu trúc mẫu sau:

{
  "sentences": [
    {
      "index": 0,
      "de": "Das habe ich dir doch schon tausendmal gesagt!",
      "en": "I have already told you that a thousand times!",
      "vi": "Tao đã nói với mày cả nghìn lần rồi còn gì!"
    }
  ],
  "vocabulary": [
    {
      "sentence_index": 0,
      "term": "tausendmal",
      "target_in_sentence": "tausendmal",
      "type": "vocab",
      "meaning_en": "a thousand times",
      "meaning_vi": "cả nghìn lần (cường điệu)",
      "note": "Thường dùng trong văn nói khi bực bội hoặc nhấn mạnh"
    }
  ],
  "grammar_and_particles": [
    {
      "sentence_index": 0,
      "point": "doch (Modalpartikel)",
      "target_in_sentence": "doch",
      "category": "modalpartikel",
      "explanation_vi": "Dùng trong câu trần thuật để nhắc lại điều người nghe đáng lẽ đã biết, bộc lộ sự sốt ruột hoặc trách móc nhẹ.",
      "nuance": "Bực bội nhẹ, nhấn mạnh kiểu 'đã nói rồi mà còn gì nữa'"
    }
  ]
}

Transcript thô:
"""
[DÁN TRANSCRIPT THÔ TỪ YOUTUBE VÀO ĐÂY]
"""$prompt$,
  true
where not exists (
  select 1 from public.prompt_templates
  where title = 'Prompt All-in-One: Transcript + Dịch + Từ vựng + Modalpartikel (JSON)'
);


-- ============================================================================
-- (Gộp từ supabase/migrations/003_languages.sql — chế độ học tiếng Nhật)
-- ============================================================================
-- =============================================================================
-- Thêm chế độ học tiếng Nhật: gắn cột language ('de' | 'ja') cho dữ liệu.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
-- Dữ liệu đang có tự động được gắn 'de' (tiếng Đức), không mất gì.
-- =============================================================================

-- 1. Cột language cho các bảng chính
do $$
declare
  t text;
begin
  foreach t in array array['playlists', 'videos', 'saved_cards', 'daily_logs', 'prompt_templates']
  loop
    execute format('alter table public.%I add column if not exists language text not null default ''de''', t);
    execute format('alter table public.%I drop constraint if exists %I', t, t || '_language_check');
    execute format('alter table public.%I add constraint %I check (language in (''de'', ''ja''))', t, t || '_language_check');
  end loop;
end;
$$;

create index if not exists playlists_language_idx on public.playlists (language);
create index if not exists videos_language_idx on public.videos (language);
create index if not exists saved_cards_language_idx on public.saved_cards (language);
create index if not exists daily_logs_language_date_idx on public.daily_logs (language, log_date);

-- 2. Video đơn: không trùng trong cùng 1 ngôn ngữ (thay cho ràng buộc cũ)
drop index if exists public.videos_single_video_uniq;
create unique index if not exists videos_single_video_uniq
  on public.videos (language, youtube_video_id) where playlist_id is null;

-- 3. Mục tiêu phút/ngày riêng cho tiếng Nhật
alter table public.user_settings add column if not exists daily_goal_minutes_ja int not null default 30;

-- 4. Hàm cộng dồn daily_logs: thêm tham số ngôn ngữ
drop function if exists public.increment_daily_log(date, uuid, text, int);
create or replace function public.increment_daily_log(
  p_log_date date,
  p_video_id uuid,
  p_video_title text,
  p_seconds int,
  p_language text default 'de'
)
returns void
language sql
as $fn$
  insert into public.daily_logs (log_date, video_id, video_title, seconds_watched, language)
  values (p_log_date, p_video_id, p_video_title, greatest(p_seconds, 0), coalesce(p_language, 'de'))
  on conflict (log_date, video_id)
  do update set
    seconds_watched = public.daily_logs.seconds_watched + greatest(excluded.seconds_watched, 0),
    video_title     = excluded.video_title;
$fn$;
grant execute on function public.increment_daily_log(date, uuid, text, int, text) to anon, authenticated;

-- 5. Prompt mặc định cho tiếng Nhật
insert into public.prompt_templates (title, description, content, is_default, language)
select
  'Prompt All-in-One (Tiếng Nhật): Transcript + Dịch + Từ vựng + Trợ từ (JSON)',
  null,
  $prompt$Bạn là biên tập viên bản xứ tiếng Nhật và giáo viên chuyên dạy tiếng Nhật cho người Việt (trình độ N5–N1).
Dưới đây là bản transcript tự động (ASR) từ một video YouTube tiếng Nhật, thường có dấu cách thừa, thiếu dấu câu và nhận nhầm chữ Hán đồng âm.

NHIỆM VỤ:
1. Làm sạch & Dịch ("sentences"):
  - Xóa toàn bộ dấu cách thừa do ASR tạo ra, sửa lỗi nghe nhầm và lỗi chữ Hán đồng âm (同音異義語) theo đúng ngữ cảnh, thêm dấu câu chuẩn (。、？！) và ngắt thành từng câu hoàn chỉnh. Không tóm tắt hay lược bỏ nội dung.
  - Trường "de" chứa câu tiếng Nhật gốc (BẮT BUỘC giữ nguyên tên trường "de" để hệ thống đọc được).
  - Trường "en" BẮT BUỘC để chuỗi rỗng "" (KHÔNG dịch tiếng Anh).
  - Đánh số "index" liên tục từ 0, 1, 2... cho từng câu.
  - Dịch từng câu sang tiếng Việt ("vi") tự nhiên, sát sắc thái văn nói.

2. Trích xuất Từ vựng & Cụm từ ("vocabulary"):
  - Nhặt các từ vựng từ N5–N1, cụm từ cố định, quán dụng ngữ và động từ đi kèm trợ từ cố định.
  - Quy chuẩn "term":
    - Từ có Kanji: kèm cách đọc hiragana trong ngoặc (VD: "決断（けつだん）", "少年（しょうねん）"). KHÔNG ghi âm Hán-Việt vào "term" để tránh lộ đáp án Flashcard.
    - Động từ/tính từ: ghi ở thể từ điển kèm cách đọc (VD: "気づく（きづく）"). Nếu có cặp tự/tha động từ dễ nhầm, ghi chú ngắn trong "note".
    - Động từ đi kèm trợ từ: ghi rõ trợ từ (VD: "〜に気をつける（きをつける）").
  - Trường "meaning_en" BẮT BUỘC để chuỗi rỗng "" (KHÔNG dịch tiếng Anh).
  - Quy chuẩn "meaning_vi": Nếu từ có chứa Kanji, BẮT BUỘC ghi âm Hán-Việt viết IN HOA trong ngoặc vuông ở đầu, sau đó mới đến nghĩa tiếng Việt (VD: "[QUYẾT ĐOÁN] sự quyết định", "[THIẾU NIÊN] thiếu niên, cậu bé").
  - "sentence_index": Ghi chính xác số "index" của câu trong mảng "sentences" chứa từ đó.
  - "target_in_sentence": Copy chính xác từ/cụm từ y hệt như cách nó xuất hiện trong câu gốc (dạng đã chia), để hệ thống tạo Cloze Test.

3. Phân tích Ngữ pháp, Dạng rút gọn & Trợ từ cuối câu ("grammar_and_particles"):
  - Bóc tách các mẫu ngữ pháp hay (〜てしまう, 〜ばかり, 〜わけではない, bị động/sai khiến, kính ngữ...), các dạng rút gọn văn nói (縮約形 như 〜てる, 〜ちゃう, 〜なきゃ, 〜って) và các trợ từ cuối câu mang sắc thái rõ rệt (ね, よ, よね, な, かな, の, さ, ぞ, ぜ, わ, っけ...).
  - Bỏ qua trợ từ nghi vấn か trung tính thông thường; tránh lặp lại lời giải thích giống hệt nhau cho cùng một trợ từ nếu sắc thái không đổi trong cùng video.
  - Với trợ từ cuối câu: KHÔNG dịch nghĩa từ điển khô cứng. Giải thích kỹ sắc thái cảm xúc và ý đồ giao tiếp của người nói trong chính câu đó.
  - "sentence_index": Ghi chính xác số "index" của câu chứa điểm ngữ pháp/trợ từ đó.
  - "target_in_sentence": Copy chính xác chuỗi xuất hiện trong câu gốc. RIÊNG với trợ từ cuối câu chỉ có 1 ký tự (như ね, よ, な, の, さ, わ), BẮT BUỘC copy kèm luôn dấu câu kết thúc (VD: "な！", "の。", "よ。") để hệ thống không đục lỗ nhầm ký tự trùng ở giữa câu.

QUY TẮC ĐẦU RA BẮT BUỘC (VI PHẠM SẼ LỖI HỆ THỐNG):
- CHỈ xuất ra MỘT khối code block JSON hợp lệ duy nhất. Không thêm bất kỳ lời mở đầu, giải thích hay lời kết nào bên ngoài.
- Tuyệt đối không dùng dấu ngoặc kép (") bên trong giá trị chuỗi; nếu cần trích dẫn trong lời giải thích, hãy dùng dấu ngoặc đơn (') hoặc 「」.
- Giá trị trường "type" CHỈ ĐƯỢC PHÉP là một trong 3 chuỗi: "vocab", "phrase", "verb_prep".
- Giá trị trường "category" CHỈ ĐƯỢC PHÉP là một trong 3 chuỗi: "modalpartikel" (BẮT BUỘC dùng nhãn này cho trợ từ cuối câu tiếng Nhật để khớp hệ thống), "grammar", "syntax".
- Tuân thủ chính xác cấu trúc mẫu sau:

{
  "sentences": [
    {
      "index": 0,
      "de": "この話、前にもしたよね。",
      "en": "",
      "vi": "Chuyện này mình nói với nhau rồi mà nhỉ."
    }
  ],
  "vocabulary": [
    {
      "sentence_index": 0,
      "term": "話（はなし）",
      "target_in_sentence": "話",
      "type": "vocab",
      "meaning_en": "",
      "meaning_vi": "[THOẠI] câu chuyện, chuyện",
      "note": "Đọc là ばなし khi đứng sau từ khác trong từ ghép (VD: 昔話)"
    }
  ],
  "grammar_and_particles": [
    {
      "sentence_index": 0,
      "point": "よね (trợ từ cuối câu)",
      "target_in_sentence": "よね。",
      "category": "modalpartikel",
      "explanation_vi": "Kết hợp よ (khẳng định thông tin) và ね (tìm sự đồng tình): người nói tin chắc điều mình nói và muốn người nghe xác nhận lại.",
      "nuance": "Nhắc khéo, hơi trách nhẹ kiểu 'đã nói rồi mà nhỉ'"
    }
  ]
}

Transcript thô:
"""
[DÁN TRANSCRIPT THÔ TỪ YOUTUBE VÀO ĐÂY]
"""$prompt$,
  true,
  'ja'
where not exists (
  select 1 from public.prompt_templates where language = 'ja' and is_default = true
);


-- ============================================================================
-- (Gộp từ supabase/migrations/004_video_review.sql — lịch ôn tập video + mục tiêu từng ngày)
-- ============================================================================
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


-- =============================================================================
-- Lịch học tiếng Nhật (N5 → N4): cài đặt lịch + tiến độ từng bài.
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
-- Không đụng tới dữ liệu đang có.
-- =============================================================================

-- 1. Cài đặt lịch (chỉ 1 dòng, id = 1)
--    pauses: [{ "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" }]  — đợt tạm nghỉ, lùi toàn bộ lịch
--    shifts: [{ "track": "minna_n5", "from_unit": 3, "days": 2 }] — lùi 1 bài và các bài sau của giáo trình đó
--    custom_tasks: [{ "id", "date", "title", "link" }] — bài học tự thêm (migration 006)
--    id = 1 tiếng Nhật, id = 2 tiếng Đức; rest_weekday = -1: không có ngày nghỉ chung
--    custom_tracks: giáo trình người dùng thêm; track_meta: tên / nhóm của giáo trình có sẵn (migration 007)
create table if not exists public.study_plan_settings (
  id                int  primary key default 1 check (id in (1, 2)),
  start_date        date not null,
  rest_weekday      int  not null default 0 check (rest_weekday between -1 and 6),
  pauses            jsonb not null default '[]'::jsonb,
  shifts            jsonb not null default '[]'::jsonb,
  custom_tasks      jsonb not null default '[]'::jsonb,
  custom_tracks     jsonb not null default '[]'::jsonb,
  track_meta        jsonb not null default '{}'::jsonb,
  updated_at        timestamptz not null default now()
);
alter table public.study_plan_settings
  add column if not exists custom_tasks  jsonb not null default '[]'::jsonb,
  add column if not exists custom_tracks jsonb not null default '[]'::jsonb,
  add column if not exists track_meta    jsonb not null default '{}'::jsonb;
alter table public.study_plan_settings drop constraint if exists study_plan_settings_id_check;
alter table public.study_plan_settings add constraint study_plan_settings_id_check check (id in (1, 2));
alter table public.study_plan_settings drop constraint if exists study_plan_settings_rest_weekday_check;
alter table public.study_plan_settings add constraint study_plan_settings_rest_weekday_check check (rest_weekday between -1 and 6);

-- 2. Tiến độ từng bài: task_key = "<mã giáo trình>:<số thứ tự bài, từ 0>", vd. "minna_n5:0"
create table if not exists public.study_task_progress (
  task_key         text primary key,
  completed_at     timestamptz,
  note             text,
  review_enabled   boolean not null default false,
  review_mastered  boolean not null default false,
  review_stage     int     not null default 0 check (review_stage between 0 and 4),
  next_review_date date,
  link             text,
  updated_at       timestamptz not null default now()
);
alter table public.study_task_progress add column if not exists link text;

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
