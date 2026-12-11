# CLAUDE.md — German YouTube Learning & Time Tracker Web App

## 1. Tổng quan & Tech Stack
Xây dựng một ứng dụng web học tiếng Đức qua video YouTube (Mobile-first, đồng bộ đa thiết bị giữa điện thoại và PC). Không cần Backend server riêng.

- **Frontend:** React 18+ (Vite) + TypeScript + Tailwind CSS + `lucide-react` + `react-router-dom`.
- **Database:** Supabase (PostgreSQL) gọi trực tiếp từ client qua `@supabase/supabase-js`.
- **YouTube Integration:**
  - `YouTube IFrame Player API` để phát video và theo dõi thời gian thực.
  - `YouTube Data API v3` để lấy metadata video đơn, danh sách video trong Playlist, thời lượng (ISO 8601 duration -> giây) và đồng bộ video mới.
- **Biến môi trường (`.env.local`):**
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_YOUTUBE_API_KEY`
- **Phong cách UI:** Tối giản, dịu mắt để đọc văn bản dài (nền sáng sạch/trung tính hoặc dark mode dễ nhìn), ưu tiên thao tác 1 tay trên điện thoại, dùng đơn vị `100dvh` tránh lỗi thanh địa chỉ mobile.

---

## 2. Database Schema (Supabase PostgreSQL)
Tạo file `supabase/schema.sql` với 7 bảng sau (tắt RLS hoặc cấu hình policy public cho mục đích dùng cá nhân 1 người, có ghi chú rõ):

1. `playlists`:
   - `id` (uuid PK default gen_random_uuid())
   - `youtube_playlist_id` (text unique not null)
   - `title` (text not null)
   - `thumbnail_url` (text)
   - `created_at` (timestamptz default now())

2. `videos`:
   - `id` (uuid PK default gen_random_uuid())
   - `playlist_id` (uuid nullable references playlists(id) on delete cascade) — NULL nếu là video đơn.
   - `youtube_video_id` (text not null)
   - `title` (text not null)
   - `thumbnail_url` (text)
   - `duration_sec` (int default 0)
   - `watched_sec` (int default 0) — Tổng giây đã xem hoặc vị trí xa nhất để tính % tiến độ (cap ở 100%).
   - `last_position_sec` (int default 0) — Vị trí giây dừng gần nhất để mở lại xem tiếp.
   - `last_watched_at` (timestamptz) — Dùng để ghim video đang xem dở gần nhất lên đầu Trang 1.
   - `created_at` (timestamptz default now())

3. `video_lessons` (Cache kết quả JSON bài học cho từng video):
   - `video_id` (uuid PK references videos(id) on delete cascade)
   - `sentences` (jsonb default '[]'::jsonb)
   - `vocabulary` (jsonb default '[]'::jsonb)
   - `grammar_and_particles` (jsonb default '[]'::jsonb)
   - `updated_at` (timestamptz default now())

4. `daily_logs` (Cộng dồn thời gian nghe thực tế theo ngày & video):
   - `id` (uuid PK default gen_random_uuid())
   - `log_date` (date not null) — Format YYYY-MM-DD theo múi giờ local của người dùng.
   - `video_id` (uuid references videos(id) on delete set null)
   - `video_title` (text not null) — Lưu snapshot tiêu đề phòng trường hợp video bị xóa.
   - `seconds_watched` (int default 0)
   - Unique constraint: `(log_date, video_id)` để upsert cộng dồn giây.

5. `saved_cards` (Kho Note & Flashcard SRS — KHÔNG lọc trùng giữa các video):
   - `id` (uuid PK default gen_random_uuid())
   - `video_id` (uuid references videos(id) on delete cascade)
   - `term` (text not null) — Từ vựng, cụm từ hoặc tên điểm ngữ pháp/Modalpartikel.
   - `target_in_sentence` (text) — Chuỗi xuất hiện chính xác trong câu gốc để đục lỗ Cloze Test.
   - `card_type` (text not null) — `'vocab' | 'phrase' | 'verb_prep' | 'modalpartikel' | 'grammar' | 'syntax'`.
   - `meaning_en` (text)
   - `meaning_vi` (text)
   - `explanation_vi` (text)
   - `nuance` (text)
   - `note` (text)
   - `context_sentence` (text not null)
   - `box_level` (int default 1) — SRS Leitner 1..5.
   - `wrong_count` (int default 0)
   - `next_review_date` (date default current_date)
   - `created_at` (timestamptz default now())

6. `user_settings`:
   - `id` (int PK default 1)
   - `daily_goal_minutes` (int default 30)
   - `updated_at` (timestamptz default now())

7. `prompt_templates` (Kho Prompt mẫu cho AI Chat):
   - `id` (uuid PK default gen_random_uuid())
   - `title` (text not null)
   - `description` (text)
   - `content` (text not null)
   - `is_default` (boolean default false)
   - `created_at` (timestamptz default now())
   - `updated_at` (timestamptz default now())

---

## 3. Điều hướng toàn cục (Global Layout)
- Luôn cố định thanh **Footer Navigation** ở đáy màn hình (`fixed bottom-0`, có padding an toàn cho iOS `pb-safe`) gồm **4 trang chính**:
  1. **Thư viện** (`/`)
  2. **Timelog** (`/timelog`)
  3. **Note & Ôn tập** (`/notes`)
  4. **Prompt mẫu** (`/prompts`)
- Nội dung trang luôn có `padding-bottom` đủ lớn để không bị Footer che khuất.

---

## 4. Chi tiết chức năng từng trang

### Trang 1: Thư viện (`/`)
- **Video đang xem dở gần nhất:** Ghim nổi bật ở trên cùng (lấy video có `last_watched_at` mới nhất), hiển thị thumbnail, tiêu đề, thanh tiến độ % và nút "Tiếp tục học".
- **Thanh tìm kiếm (Search):** Lọc nhanh video theo tiêu đề trên toàn bộ Playlist và video đơn đã lưu; bấm vào kết quả nhảy thẳng sang Trang học tập.
- **Thêm / Xóa linh hoạt:**
  - Nút `+ Thêm Playlist` (nhập URL hoặc Playlist ID YouTube -> gọi YouTube Data API v3 lấy toàn bộ video + thời lượng `contentDetails.duration` -> lưu vào Supabase).
  - Nút `+ Thêm Video đơn` (nhập URL hoặc Video ID -> gọi YouTube Data API v3 -> lưu với `playlist_id = null`).
  - Cho phép xóa Playlist (kèm xác nhận) và xóa từng video đơn.
- **Nút "Cập nhật Playlist (Sync)":** Đặt ngay trên thẻ mỗi Playlist. Khi bấm, gọi YouTube Data API v3 kiểm tra các `youtube_video_id` mới chưa có trong Playlist đó và chỉ chèn thêm video mới, giữ nguyên 100% tiến độ và bài học của video cũ.
- **Danh sách Playlist & Video:** Bấm vào một Playlist sẽ mở danh sách video bên trong (modal/route `/playlist/:id` hoặc accordion). Mỗi video hiển thị **thanh tiến độ (% đã xem)** dựa trên `watched_sec / duration_sec`. Bấm vào video chuyển sang `/watch/:videoId`.

### Trang học tập (`/watch/:videoId`)
- **Trình phát YouTube IFrame API:**
  - Bắt buộc cấu hình `playerVars`: `{ playsinline: 1, cc_load_policy: 1, cc_lang_pref: 'de', rel: 0, modestbranding: 1 }`.
  - Mobile: Ghim khung video (`sticky top-0 z-20`) trên cùng; phần dưới cuộn độc lập trong không gian còn lại (`100dvh`).
  - Desktop (`lg:` trở lên): Chia 2 cột song song — Cột trái là Video Player + thanh trạng thái/nhập JSON; Cột phải là 3 Tab cuộn độc lập.
- **Bộ đếm thời gian xem thực tế (Wall-clock Tracking):**
  - Chỉ đếm khi player ở trạng thái `YT.PlayerState.PLAYING`. Không đếm khi `PAUSED`, `BUFFERING`, `ENDED`.
  - Lưu đồng bộ định kỳ (heartbeat) mỗi **15 giây** lên Supabase: cập nhật `videos.watched_sec`, `videos.last_position_sec`, `videos.last_watched_at`, và upsert cộng dồn `daily_logs.seconds_watched` theo ngày hiện tại (local date).
  - Bắt sự kiện `visibilitychange` (khi chuyển tab hoặc khóa màn hình điện thoại) và `beforeunload` để đẩy ngay số giây lẻ còn lại lên Supabase (dùng `fetch(..., { keepalive: true })` hoặc tương đương).
- **Nhập & Lưu trữ JSON bài học (Cache vĩnh viễn):**
  - Nếu video chưa có dữ liệu trong `video_lessons` (hoặc bấm nút "Nhập / Nối thêm JSON"), mở ô textarea để dán JSON từ AI Chat.
  - Tự động bóc tách khối JSON kể cả khi người dùng lỡ copy dính cặp ```` ```json ... ``` ````.
  - Nút **Kiểm tra (Preview)** chạy `JSON.parse()` và validate cấu trúc: hiển thị *"Hợp lệ: X câu · Y từ vựng · Z ngữ pháp/Modalpartikel"* hoặc báo lỗi cú pháp cụ thể.
  - Hỗ trợ 2 chế độ lưu:
    1. **Lưu mới / Ghi đè:** Lưu thẳng vào `video_lessons`.
    2. **Thêm nối tiếp (Append JSON):** Dành cho video dài chia làm nhiều phần. Tự động cộng thêm offset (= số câu hiện có) vào `index` của `sentences` và `sentence_index` của `vocabulary` & `grammar_and_particles` trước khi nối mảng và lưu vào Supabase.
  - Các lần mở video sau tự động load dữ liệu từ `video_lessons` ngay bên dưới video.
- **Hệ thống 3 Tab độc lập:**
  - Dùng CSS `hidden` để ẩn/hiện nội dung 3 tab nhằm **giữ nguyên vị trí cuộn** khi chuyển qua lại.
  - **Tab 1 — Transcript:** Danh sách từng câu tiếng Đức (`sentences`). Cho phép bấm vào dòng để tô sáng tạm thời (đánh dấu đang nghe tới đâu). Cạnh mỗi câu có **nút mũi tên xổ xuống (Accordion)**; khi mở rộng hiển thị:
    - Nghĩa tiếng Anh (`en`) và tiếng Việt (`vi`).
    - Danh sách từ vựng thuộc câu đó (lọc `vocabulary` theo `sentence_index === sentence.index`) kèm nghĩa và nút `★ Lưu`.
    - Danh sách ngữ pháp / Modalpartikel thuộc câu đó (lọc `grammar_and_particles` theo `sentence_index === sentence.index`) kèm giải thích, sắc thái và nút `★ Lưu`.
  - **Tab 2 — Từ vựng & Phrase:** Liệt kê toàn bộ `vocabulary` của video (term, type badge, meaning_en, meaning_vi, note, câu gốc `sentences[sentence_index].de`), nút `★ Lưu` 1 chạm vào `saved_cards` (hiển thị trạng thái đã lưu), và nút `+ Thêm từ thủ công` (form nhập nhanh term, nghĩa, câu gốc).
  - **Tab 3 — Ngữ pháp & Modalpartikel:** Liệt kê toàn bộ `grammar_and_particles` (point, category badge nổi bật riêng cho `modalpartikel`, explanation_vi, nuance, câu gốc) kèm nút `★ Lưu` 1 chạm vào `saved_cards`.

### Trang 2: Timelog & Calendar (`/timelog`)
- **Chỉ tính thời gian nghe video** (tổng hợp `daily_logs.seconds_watched` trên tất cả playlist và video đơn). Không tính thời gian ôn Flashcard.
- **Khu vực đầu trang:** Hiển thị ngày hôm nay, tổng số phút đã nghe hôm nay, **thanh tiến độ** so với mục tiêu phút/ngày, và nút **Chỉnh sửa & Lưu mục tiêu hàng ngày** (`user_settings.daily_goal_minutes`).
- **Lịch theo tháng (Monthly Calendar):**
  - Cho phép chuyển tháng trước / tháng sau.
  - Các ô ngày tô màu đậm/nhạt theo tỷ lệ hoàn thành mục tiêu (0%, <50%, 50–99%, >=100%).
  - Bấm vào bất kỳ ngày nào sẽ hiển thị bên dưới: **Tổng số phút xem** và **danh sách chi tiết các video đã xem** (kèm số phút từng video) trong ngày đó.

### Trang 3: Kho Note & Phòng luyện tập (`/notes`)
Chia làm 2 sub-tab rõ ràng:
1. **Kho Note theo video:**
   - Liệt kê các video đã có thẻ lưu trong `saved_cards` (hiển thị số lượng từ/ngữ pháp đã lưu).
   - Bấm vào 1 video mở toàn bộ từ vựng & ngữ pháp đã lưu của video đó, cho phép xóa thẻ, kèm nút **"Xem lại video"** nhảy thẳng về `/watch/:videoId`.
2. **Phòng luyện tập (Flashcard & Test):**
   - **Bộ lọc nguồn thẻ:** Chọn 1 video, chọn nhiều video (checkbox), hoặc "Tất cả video". Thêm bộ lọc tùy chọn: "Chỉ ôn thẻ đến hạn SRS / hay quên" hoặc "Ôn tất cả thẻ đã chọn".
   - **Chế độ hiển thị thẻ (Auto Cloze Test):**
     - Với `card_type` là `'modalpartikel'` hoặc `'phrase'` (và có `target_in_sentence` khớp trong `context_sentence`): Mặt trước tự động hiển thị dạng **Điền khuyết (Cloze Test)** — thay `target_in_sentence` bằng `[ ___ ]` trong câu gốc, bên dưới hiển thị gợi ý sắc thái (`nuance`) hoặc nghĩa tiếng Việt (`meaning_vi`). Mặt sau hiện câu hoàn chỉnh (highlight đáp án), giải thích chi tiết (`explanation_vi` / `note`).
     - Với các loại thẻ còn lại (`vocab`, `verb_prep`, `grammar`, `syntax`): Mặt trước hiển thị `term` (có nút gợi ý hiện câu gốc); mặt sau hiển thị nghĩa Anh/Việt, giải thích và câu gốc.
   - **Thuật toán SRS đơn giản (Leitner 5 hộp):**
     - Sau khi lật thẻ, hiển thị 2 nút: **"Quên (Học lại)"** và **"Đã nhớ"**.
     - Nếu bấm **Quên**: `box_level = 1`, `wrong_count += 1`, `next_review_date = hôm nay` (đẩy lại vào cuối hàng đợi phiên ôn hiện tại để lặp lại ngay).
     - Nếu bấm **Đã nhớ**: tăng `box_level` (tối đa 5), đặt `next_review_date` cộng thêm `[1, 3, 7, 14, 30]` ngày tương ứng với cấp hộp.

### Trang 4: Kho Prompt mẫu (`/prompts`)
- Dùng để lưu các prompt chuẩn phục vụ việc copy sang AI Chat bên ngoài.
- Mỗi thẻ Prompt gồm: Tiêu đề, mô tả ngắn, khung xem trước nội dung (có thể thu gọn/mở rộng), nút **"Copy Prompt"** nổi bật 1 chạm (hiện phản hồi *"Đã copy!"* trong 2 giây), nút Sửa và Xóa.
- Nút `+ Thêm Prompt mới` lưu trực tiếp vào bảng `prompt_templates` trên Supabase.
- **Seed dữ liệu mặc định:** Trong `schema.sql` (và fallback khi bảng rỗng), tự động nạp sẵn 1 prompt mặc định tên **"Prompt All-in-One: Transcript + Dịch + Từ vựng + Modalpartikel (JSON)"** với nội dung chính xác sau:

```text
Bạn là biên tập viên bản xứ tiếng Đức và giáo sư ngôn ngữ học chuyên dạy tiếng Đức cho người Việt (trình độ A1–C1).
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
"""
```

---

## 5. Chuẩn JSON đầu vào cho tính năng Import / Append
```ts
export interface LessonSentence {
  index: number;
  de: string;
  en: string;
  vi: string;
}

export interface LessonVocab {
  sentence_index: number;
  term: string;
  target_in_sentence: string;
  type: 'vocab' | 'phrase' | 'verb_prep';
  meaning_en: string;
  meaning_vi: string;
  note?: string;
}

export interface LessonGrammar {
  sentence_index: number;
  point: string;
  target_in_sentence: string;
  category: 'modalpartikel' | 'grammar' | 'syntax';
  explanation_vi: string;
  nuance?: string;
}

export interface LessonPayload {
  sentences: LessonSentence[];
  vocabulary: LessonVocab[];
  grammar_and_particles: LessonGrammar[];
}
```

## 6. Quy tắc kỹ thuật bắt buộc
- Luôn chạy `npm run build` để kiểm tra lỗi TypeScript trước khi báo hoàn thành mỗi chặng.
- Chia nhỏ code gọn gàng theo thư mục: `src/lib/` (supabase, youtubeApi, jsonParser, srs), `src/components/`, `src/pages/`, `src/types/`.
- Xử lý rõ trạng thái Loading, Empty State và Error Toast bằng tiếng Việt tự nhiên.

---

## 7. Lịch ôn tập Video, Khóa bài mới & Mục tiêu từng ngày
(Migration: `supabase/migrations/004_video_review.sql`, đã gộp vào `schema.sql`. Mọi thứ tách riêng theo ngôn ngữ `de` / `ja`.)

### Database
- `videos` thêm: `review_enabled` (bool, default false), `review_mastered` (bool, default false), `review_stage` (int 0..4, default 0 — mốc đang chờ ôn), `next_review_date` (date), `last_reviewed_at` (timestamptz).
- Bảng `daily_goals`: `language`, `goal_date` (date), `goal_minutes` (int, default 30), `updated_at`; khóa chính `(language, goal_date)`. Ngày chưa có bản ghi = 30 phút. Không dùng `user_settings` cho mục tiêu nữa.

### Logic (`src/lib/videoReview.ts`)
- 4 mốc tuyến tính: Mốc 1 = +1 ngày, Mốc 2 = +4, Mốc 3 = +14, Mốc 4 = +30 → Hoàn thành (`review_mastered = true`, `review_enabled = false`, `next_review_date = null`).
- `getRequiredReviewSeconds(duration)`: 50% thời lượng, tối thiểu 10 giây, tối đa 300 giây (duration ≤ 0 → 300).
- `findAvailableReviewDate(targetDate, scheduledCounts)`: trần **1 video ôn/ngày**; nếu kín thì dò +1, +2… tới ngày trống đầu tiên. `scheduledCounts` luôn loại trừ video đang cập nhật. Chỉ dùng khi đặt/đổi mốc trong hộp thoại, tự lên mốc sau khi ôn xong, và "Đổi ngày" ở tab Lịch ôn tập.
- `syncOverdueReviews`: mỗi lần mở app (1 lần/ngôn ngữ), dồn mọi video trễ (`next_review_date < today`) về hôm nay; có ≥ 1 video thì báo "Đã dời X video ôn tập bị trễ sang hôm nay".

### Khóa bài mới (Review Gate)
- `isNewVideoLocked` = còn ≥ 1 video `review_enabled && !review_mastered && next_review_date <= today`.
- Thư viện & trang Playlist: video không nằm trong danh sách cần ôn hôm nay bị mờ + icon Lock; bấm vào hiện nhắc "Hãy hoàn thành video ôn tập hôm nay trước khi học bài mới" kèm nút "Ôn ngay".
- `/watch/:videoId` mở qua URL: nếu đang khóa và video không cần ôn hôm nay → không tải Player, hiện màn hình khóa ("Đi tới video ôn tập" / "Quay về Thư viện"). Quyết định 1 lần lúc mở trang.
- Thư viện có mục "Cần ôn hôm nay" dưới thẻ "Đang xem" (mặc định 1 video, "Xem tất cả" nếu nhiều hơn, nhãn "Mốc X/4", nút "Ôn ngay"). Video đã hoàn thành có icon CheckCircle2 xanh lá cạnh tiêu đề.

### Trang học tập
- Một thanh tiến độ duy nhất: bình thường là `watched_sec / duration_sec`; video đến hạn ôn hôm nay thì đo `(giây đã nghe hôm nay trong daily_logs + giây live) / getRequiredReviewSeconds`. Chạm 100% (1 lần/phiên) → tự hoàn thành mốc và xếp mốc kế tiếp, báo bằng toast.
- Nút lịch cùng hàng, mép phải thanh tiến độ: CalendarPlus (chưa có lịch) / Calendar (đang có lịch) / CheckCircle2 xanh (đã hoàn thành). Bấm mở hộp thoại 5 nút tròn 0–4 (đóng bằng backdrop, Esc, nút X). Nút đang có lịch "sáng đèn" và hiện ngày DD/MM ngay dưới. Nút 0 = hủy lịch. Nếu ngày đích đã kín → khung đỏ trong hộp thoại báo ngày mới (thêm cảnh báo lịch dày nếu bị đẩy ≥ 3 ngày).

### Timelog — 2 sub-tab
- **Thời gian nghe:** bấm ngày trên lịch (mặc định hôm nay) để xem phút / mục tiêu riêng của ngày đó và sửa mục tiêu (upsert `daily_goals` đúng ngày). Ngày quá khứ tô màu theo mục tiêu riêng của chính ngày đó. Hôm nay chỉ 100% khi đủ phút **và** đã ôn xong mọi video đến hạn; nếu đủ phút mà còn video ôn → giữ mức 50–99% và hiện "Đã đủ phút nghe, còn X video ôn tập chưa hoàn thành" kèm danh sách.
- **Lịch ôn tập:** "Ngày trống gần nhất: DD/MM", lịch tháng có chấm ở ngày có video ôn, danh sách video theo ngày chọn (nhãn mốc, "Đổi ngày" bằng input date có kiểm tra trần 1 video/ngày + khung đỏ khi bị dời, "Hủy lịch"), mục thu gọn "Video đã hoàn thành ôn tập (X)".

---

## 8. Lịch học (`/study`, cả tiếng Đức và tiếng Nhật)
(Migration: `005_study_plan.sql` + `007_study_custom_tracks.sql`, đã gộp vào `schema.sql`. `study_plan_settings`: id 1 = tiếng Nhật, id 2 = tiếng Đức. Tiếng Nhật có sẵn giáo trình N5 → N4 và bước "Tạo lịch học"; tiếng Đức không có giáo trình sẵn, không cần bước tạo lịch (`defaultStudySettings`, `rest_weekday = -1` = không có ngày nghỉ chung).)

- **Giáo trình có sẵn** (chỉ tiếng Nhật, `src/lib/studyCurriculum.ts`): 22 luồng (N5 ngày 1–55, N4 ngày 56–187, Kanji 6 chữ/ngày từ chữ 187), mỗi phần tử `units` là bài của 1 ngày học. Task key = `<track id>:<unit>`. Dùng chung ngày bắt đầu + ngày nghỉ hằng tuần của lịch.
- **Giáo trình người dùng thêm** (`custom_tracks`, tab Giáo trình → mục "Giáo trình" → nút +, `StudyTrackDialog`): tên, nhóm (không bắt buộc), link chung, bài bắt đầu – bài kết thúc, số ngày cho 1 bài, ngày bắt đầu, các thứ nghỉ riêng. Mỗi buổi 1 ngày học: 1 ngày/bài → "Bài 5"; 3 ngày/bài → "Bài 5 · 1/3", "2/3", "3/3". Có lịch riêng (`isTrackStudyDate`: từ ngày bắt đầu, bỏ thứ nghỉ riêng + đợt tạm nghỉ chung). Track id `track_<id>`. Sửa / xóa ngay trong tab Giáo trình (xóa kèm các lần đổi ngày của nó). **Nhóm & tên (mọi giáo trình):** giáo trình người dùng thêm lưu `group` ngay trong `custom_tracks`; giáo trình có sẵn lưu tên / nhóm đã đổi ở `track_meta` (`{ [track id]: { name?, group? } }`, nhóm mặc định N5 / N4 / Kanji). Dùng `groupOfTrack`, `setTrackNameGroup`, `renameTrackGroup`. Tab Giáo trình: giáo trình không nhóm trước, rồi từng nhóm trong khung riêng có nút đổi tên (để trống = bỏ nhóm, trùng tên = gộp). Nút bút chì trên mỗi giáo trình: giáo trình có sẵn mở `StudyTrackMetaDialog` (tên + nhóm), giáo trình người dùng thêm mở `StudyTrackDialog`. Chọn nhóm bằng `GroupSelect` (nhóm có sẵn / không có nhóm / + Nhóm mới…).
- **Đổi ngày học → ngày tháng** (`src/lib/studyPlan.ts`): giáo trình có sẵn bắt đầu từ `start_date`, bỏ `rest_weekday` và các đợt `pauses` ([from, to) — tạm nghỉ = lùi toàn bộ lịch). `shifts` = đổi ngày 1 bài (N ngày học trong lịch của chính giáo trình đó, âm = sớm hơn): mặc định bài đó và mọi bài sau của cùng giáo trình dời theo; `only: true` = chỉ dời riêng bài đó.
- **Quy tắc:** phải xong bài trước của cùng giáo trình mới được đánh dấu bài sau; bài sau đã xong thì không bỏ đánh dấu bài trước. Bài quá hạn chưa xong hiện ở mục "Chưa hoàn thành" của hôm nay.
- **Link riêng từng bài:** `study_task_progress.link` (nhập trong ô ghi chú của bài), ghi đè link của giáo trình.
- **Ôn lại bài:** hộp thoại 5 nút tròn 0–4 (dùng lại `ReviewScheduleDialog`), mốc +1/+4/+14/+30 ngày, rơi vào ngày nghỉ thì dời sang ngày học kế tiếp, không giới hạn số bài/ngày. "Đã ôn" ở mục "Ôn bài" → lên mốc kế; xong mốc 4 → hoàn thành.
- **Ghi chú lỗi sai** lưu ở `study_task_progress.note`. Nút "★ Lưu" lưu lỗi sai (`syntax`) / từ vựng (`vocab`) / lý thuyết (`grammar`) vào `saved_cards` với `video_id = null`, `language` = ngôn ngữ đang học; trang Ghi chú gom các thẻ này vào nhóm "Lịch học" (`STUDY_GROUP_ID`).
- **Video cần ôn** (lịch ôn tập video của ngôn ngữ đang học) hiện ở đúng ngày `next_review_date` (hôm nay gồm cả video trễ). Đổi lịch ngay tại đây theo đúng logic cũ (`StudyVideoReviews`).
- 3 sub-tab: Theo ngày · Theo tháng · Giáo trình (tiến độ từng giáo trình; không có mốc hoàn thành). Nút bánh răng: ngày bắt đầu + ngày nghỉ hằng tuần (chỉ tiếng Nhật), tạm nghỉ, hoàn tác đổi ngày bài.
- **Bài học tự thêm** (`custom_tasks`: `{ id, date, title, link, track_id }`): nút + bên phải tiêu đề mục Bài học, form có tên, ô chọn giáo trình (xếp theo nhóm như tab Giáo trình, cuối danh sách có "+ Giáo trình mới…" mở `StudyTrackDialog` ngay tại đó rồi tự chọn giáo trình vừa tạo; gắn vào giáo trình thì thẻ bài mang tên giáo trình, link để trống dùng link giáo trình, và bài được tính vào tiến độ "Xong x/y (gồm N bài thêm)" của giáo trình đó), link, nút "Ngày học" mở cửa sổ lịch (`MultiDatePickerDialog`) để chọn nhiều ngày (mặc định ngày đang xem); mỗi ngày tạo 1 bài riêng. Ngày cố định (không lùi theo lịch), task key `custom:<id>`, không ràng buộc thứ tự; đổi ngày chỉ dời riêng bài đó, có nút xóa.
- `saveStudySettings` / `saveTaskProgress` (`upsertCompat`): nếu chưa chạy migration 007 và các cột mới (`custom_tasks`, `custom_tracks`, `track_meta`, `link`) đều rỗng thì lưu lại không kèm các cột đó.
