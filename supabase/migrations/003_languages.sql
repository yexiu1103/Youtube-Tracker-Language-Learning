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
