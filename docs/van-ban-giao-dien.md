# Toàn bộ chữ & thông báo trong app

Danh sách chữ người dùng nhìn thấy, sắp theo từng màn hình. `{…}` là phần thay đổi theo dữ liệu (tên video, số lượng…). Cột **Khi nào hiện** cho biết lúc nào chữ đó xuất hiện. Bấm vào tên file để mở đúng dòng cần sửa.

Cách góp ý nhanh: ghi số mục (vd. `A12`) kèm chữ muốn đổi.

---

## Mình để ý vài chỗ có thể bạn muốn đổi

| # | Chữ hiện tại | Lý do |
|---|---|---|
| ⚑1 | ~~"Video đơn"~~ → **Video** (A6, A16, I5) | Đã sửa |
| ⚑2 | "Học tiếng Đức qua YouTube" (A2) | Chỉ hiện thoáng qua lúc đang tải thư viện (chưa sửa) |
| ⚑3 | ~~"Kho thẻ đã lưu và phòng luyện Flashcard"~~ → **Ghi chú** (D2) | Đã sửa |
| ⚑4 | ~~"Cập nhật Playlist (Sync)"~~ → **Cập nhật Playlist** (A20, B5, B6, I2) | Đã sửa |
| ⚑5 | "Nếu xóa hết, prompt mặc định sẽ được nạp lại tự động." (F12) | Nhãn "Mặc định" đã bỏ khỏi giao diện (chưa sửa) |
| ⚑6 | ~~"Dán JSON bài học từ AI Chat"~~ → **Paste** (C15). Câu hướng dẫn C9 chưa sửa | Đã sửa C15 |

---

## A. Thư viện (`/`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| A1 | Thư viện | Tiêu đề trang | [LibraryPage.tsx:127](../src/pages/LibraryPage.tsx#L127) |
| A2 | {n} playlist · {n} video — hoặc — Học tiếng Đức qua YouTube | Dòng dưới tiêu đề (câu sau chỉ hiện lúc đang tải/lỗi) | [LibraryPage.tsx:129](../src/pages/LibraryPage.tsx#L129) |
| A3 | Đang tải thư viện... | Lúc tải | [LibraryPage.tsx:138](../src/pages/LibraryPage.tsx#L138) |
| A4 | Đang xem | Nhãn thẻ video xem gần nhất | [ContinueWatchingCard.tsx:17](../src/components/library/ContinueWatchingCard.tsx#L17) |
| A5 | {tên playlist} · {vừa xong / 5 phút trước / 3 giờ trước / 2 ngày trước / dd/mm/yyyy} | Dòng phụ trên thẻ "Đang xem" | [ContinueWatchingCard.tsx:28](../src/components/library/ContinueWatchingCard.tsx#L28), [format.ts:31](../src/lib/format.ts#L31) |
| A6 | Video | Thay tên playlist ở A5 nếu video không thuộc playlist | [ContinueWatchingCard.tsx:28](../src/components/library/ContinueWatchingCard.tsx#L28) |
| A7 | {n}% | Cạnh thanh tiến độ | — |
| A8 | Tiếp tục · từ {12:34} | Nút trên thẻ "Đang xem" | [ContinueWatchingCard.tsx:52](../src/components/library/ContinueWatchingCard.tsx#L52) |
| A9 | Tìm video theo tiêu đề... | Ô tìm kiếm (chữ mờ) | [LibraryPage.tsx:157](../src/pages/LibraryPage.tsx#L157) |
| A10 | {n} kết quả cho “{từ khóa}” | Khi đang tìm | [LibraryPage.tsx:176](../src/pages/LibraryPage.tsx#L176) |
| A11 | Không tìm thấy | Tìm không ra | [LibraryPage.tsx:179](../src/pages/LibraryPage.tsx#L179) |
| A12 | Hiển thị 50/{n} kết quả | Hơn 50 kết quả | [LibraryPage.tsx:191](../src/pages/LibraryPage.tsx#L191) |
| A13 | Thêm Playlist · Thêm Video | 2 nút thêm | [LibraryPage.tsx:207](../src/pages/LibraryPage.tsx#L207) |
| A14 | PLAYLIST ({n}) · VIDEO ({n}) | Tiêu đề 2 mục | [LibraryPage.tsx:222](../src/pages/LibraryPage.tsx#L222) |
| A15 | Chưa có playlist · Chưa có video | Mục trống | [LibraryPage.tsx:227](../src/pages/LibraryPage.tsx#L227) |
| A16 | Video | Dòng phụ của video lẻ trong kết quả tìm kiếm | [LibraryPage.tsx:186](../src/pages/LibraryPage.tsx#L186) |
| A17 | Hoàn thành {n} video | Dòng phụ thẻ playlist | [PlaylistCard.tsx](../src/components/library/PlaylistCard.tsx) |
| A18 | {n} | Số video trên ảnh thẻ playlist | [PlaylistCard.tsx](../src/components/library/PlaylistCard.tsx) |
| A19 | {n}% | Cạnh thanh tiến độ playlist / video | — |
| A20 | Cập nhật Playlist → Đang cập nhật... | Nút trên thẻ playlist | [PlaylistCard.tsx:59](../src/components/library/PlaylistCard.tsx#L59) |
| A21 | Xóa playlist? / Playlist "{tên}" cùng toàn bộ {n} video, tiến độ, bài học và thẻ đã lưu bên trong sẽ bị xóa vĩnh viễn. | Hộp xác nhận xóa playlist | [LibraryPage.tsx:272](../src/pages/LibraryPage.tsx#L272) |
| A22 | Xóa video? / Video "{tên}" cùng tiến độ, bài học và thẻ đã lưu sẽ bị xóa vĩnh viễn. | Hộp xác nhận xóa video | [LibraryPage.tsx:279](../src/pages/LibraryPage.tsx#L279) |
| A23 | Hủy · Xóa | 2 nút trong hộp xác nhận (dùng chung mọi nơi) | [ConfirmDialog.tsx:18](../src/components/ConfirmDialog.tsx#L18) |

### Hộp thoại Thêm Playlist / Thêm Video

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| A24 | Thêm Playlist · Thêm Video | Tiêu đề hộp thoại | [AddContentDialog.tsx:18](../src/components/library/AddContentDialog.tsx#L18) |
| A25 | Link hoặc ID Playlist YouTube · Link hoặc ID Video YouTube | Nhãn ô nhập | [AddContentDialog.tsx:19](../src/components/library/AddContentDialog.tsx#L19) |
| A26 | https://www.youtube.com/playlist?list=PL... · https://youtu.be/... hoặc dQw4w9WgXcQ | Chữ mờ trong ô | [AddContentDialog.tsx:20](../src/components/library/AddContentDialog.tsx#L20) |
| A27 | Nhận diện Playlist/Video ID: {id} | Dán link hợp lệ | [AddContentDialog.tsx:91](../src/components/library/AddContentDialog.tsx#L91) |
| A28 | Chưa nhận diện được Playlist/Video ID từ nội dung này. | Dán link sai | [AddContentDialog.tsx:96](../src/components/library/AddContentDialog.tsx#L96) |
| A29 | Loading... | Chỉ ở hộp thêm playlist, trong lúc đang lấy dữ liệu | [AddContentDialog.tsx:103](../src/components/library/AddContentDialog.tsx#L103) |
| A30 | Thêm Playlist / Thêm Video → Đang lấy dữ liệu từ YouTube... | Nút gửi | [AddContentDialog.tsx:119](../src/components/library/AddContentDialog.tsx#L119) |

---

## B. Trang playlist (`/playlist/…`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| B1 | ‹ Thư viện | Nút quay lại | [PlaylistPage.tsx:84](../src/pages/PlaylistPage.tsx#L84) |
| B2 | Đang tải playlist... | Lúc tải | [PlaylistPage.tsx:90](../src/pages/PlaylistPage.tsx#L90) |
| B3 | Không tìm thấy playlist / Playlist có thể đã bị xóa. / Về Thư viện | Link hỏng | [PlaylistPage.tsx:96](../src/pages/PlaylistPage.tsx#L96) |
| B4 | {n} video · {thời lượng} · xong {a}/{b} | Dưới tên playlist | [PlaylistPage.tsx](../src/pages/PlaylistPage.tsx) |
| B5 | Cập nhật Playlist → Đang cập nhật... | Nút | [PlaylistPage.tsx:131](../src/pages/PlaylistPage.tsx#L131) |
| B6 | Playlist chưa có video / Bấm "Cập nhật Playlist" để lấy video mới nhất từ YouTube. | Playlist rỗng | [PlaylistPage.tsx:149](../src/pages/PlaylistPage.tsx#L149) |
| B7 | Xóa playlist? / (giống A21) | Hộp xác nhận | [PlaylistPage.tsx:163](../src/pages/PlaylistPage.tsx#L163) |

---

## C. Trang học tập (`/watch/…`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C1 | ‹ Thư viện · Đang tải video... | Lúc tải | [WatchPage.tsx:153](../src/pages/WatchPage.tsx#L153) |
| C2 | Không tìm thấy video / Video có thể đã bị xóa. | Link hỏng | [WatchPage.tsx:162](../src/pages/WatchPage.tsx#L162) |
| C3 | Nhập / Nối thêm JSON (màn rộng) · Nhập JSON (chưa có bài) · JSON (điện thoại) | Nút cạnh tên video | [WatchPage.tsx:213](../src/pages/WatchPage.tsx#L213) |
| C4 | Đang đếm / Tạm dừng · phiên này {0:00} | Dưới video | [WatchPage.tsx:223](../src/pages/WatchPage.tsx#L223) |
| C5 | Đã lưu {14:03:25} | Sau mỗi lần lưu tiến độ | [WatchPage.tsx:231](../src/pages/WatchPage.tsx#L231) |
| C6 | Lỗi lưu, sẽ thử lại | Lưu tiến độ thất bại | [WatchPage.tsx:228](../src/pages/WatchPage.tsx#L228) |
| C7 | Đã nghe {m:ss} / {m:ss} · ★ đã lưu {n} thẻ | Chỉ màn rộng (2 cột) | [WatchPage.tsx:236](../src/pages/WatchPage.tsx#L236) |
| C8 | ~~Video chưa có bài học~~ (đã bỏ) | Video chưa nhập JSON | [WatchPage.tsx:246](../src/pages/WatchPage.tsx#L246) |
| C9 | (đã bỏ) ~~Copy prompt ở trang Prompt,~~ dán kèm transcript vào AI Chat, rồi dán JSON kết quả vào đây. Bài học được lưu vĩnh viễn cho video này. | Ngay dưới C8 | [WatchPage.tsx:248](../src/pages/WatchPage.tsx#L248) |
| C10 | Transcript {n} · Từ vựng {n} · Ngữ pháp {n} | 3 tab | [WatchPage.tsx:25](../src/pages/WatchPage.tsx#L25) |
| C11 | Nhập / Nối thêm JSON bài học | Tiêu đề hộp thoại nhập JSON | [WatchPage.tsx:329](../src/pages/WatchPage.tsx#L329) |

### Trình phát video (lỗi)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C12 | Video ID không hợp lệ. · Trình duyệt không phát được video này (lỗi HTML5). · Video không tồn tại hoặc đã bị đặt riêng tư. · Chủ sở hữu không cho phép nhúng video này ra ngoài YouTube. · Lỗi trình phát YouTube (mã {n}). | Video không phát được | [youtubePlayer.ts:81](../src/lib/youtubePlayer.ts#L81) |
| C13 | Không tải được YouTube Player. Kiểm tra lại mạng. | Mất mạng | [youtubePlayer.ts:71](../src/lib/youtubePlayer.ts#L71) |
| C14 | Mở trên YouTube | Link dưới thông báo lỗi | [YouTubePlayer.tsx:106](../src/components/watch/YouTubePlayer.tsx#L106) |

### Khung nhập JSON

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C15 | ~~Paste~~ (đã bỏ) | Nhãn ô nhập | [LessonImportForm.tsx:79](../src/components/watch/LessonImportForm.tsx#L79) |
| C16 | Dán từ clipboard | Nút nhỏ | [LessonImportForm.tsx:87](../src/components/watch/LessonImportForm.tsx#L87) |
| C17 | (đã bỏ) Có thể dán cả khối có dấu ```json … ``` — hệ thống tự bóc tách. | Dưới ô nhập | [LessonImportForm.tsx:106](../src/components/watch/LessonImportForm.tsx#L106) |
| C18 | Hợp lệ: {n} câu · {n} từ vựng · {n} ngữ pháp/Modalpartikel | Bấm Kiểm tra, JSON đúng | [LessonImportForm.tsx:114](../src/components/watch/LessonImportForm.tsx#L114) |
| C19 | Hiện có: {…}. Nếu nối tiếp, tổng sẽ là {…}. | Như trên, khi video đã có bài | [LessonImportForm.tsx:118](../src/components/watch/LessonImportForm.tsx#L118) |
| C20 | Ghi đè sẽ thay toàn bộ bài học hiện có ({…}). Bấm “Xác nhận ghi đè” để tiếp tục. | Bấm Ghi đè lần 1 | [LessonImportForm.tsx:141](../src/components/watch/LessonImportForm.tsx#L141) |
| C21 | Kiểm tra (Preview) · Thêm nối tiếp · Ghi đè → Xác nhận ghi đè · Lưu bài học | Các nút | [LessonImportForm.tsx:154](../src/components/watch/LessonImportForm.tsx#L154) |
| C22 | Trình duyệt không cho đọc clipboard. Hãy nhấn giữ vào ô nhập và chọn Dán. | Thông báo nổi, khi bấm C16 bị chặn | [LessonImportForm.tsx:46](../src/components/watch/LessonImportForm.tsx#L46) |
| C23 | Lưu bài học thất bại: {lỗi} | Thông báo nổi (lỗi) | [LessonImportForm.tsx:67](../src/components/watch/LessonImportForm.tsx#L67) |

### Lỗi & cảnh báo khi kiểm tra JSON — [jsonParser.ts](../src/lib/jsonParser.ts)

| # | Chữ |
|---|---|
| C24 | Chưa có nội dung. Hãy dán JSON từ AI Chat vào ô nhập. |
| C25 | Lỗi cú pháp JSON tại dòng {d}, cột {c}: {chi tiết} / Gần đoạn: «…» / Gợi ý: thường do dấu ngoặc kép (") nằm bên trong chuỗi, thiếu/thừa dấu phẩy, hoặc JSON bị cắt cụt do AI trả lời chưa hết. |
| C26 | JSON phải là một object chứa các khóa "sentences", "vocabulary", "grammar_and_particles". |
| C27 | JSON sai cấu trúc: • Thiếu mảng "sentences". • sentences[i] không phải object. • sentences[i].index phải là số nguyên. • sentences[i].de đang trống. • sentences[i].index = {n} bị trùng. • "vocabulary" phải là mảng. • vocabulary[i].sentence_index phải là số nguyên. • vocabulary[i].term đang trống. • "grammar_and_particles" phải là mảng. • grammar_and_particles[i].point đang trống. … và {n} lỗi khác. |
| C28 | Mảng "sentences" đang rỗng. |
| C29 | Cảnh báo (vàng): {n} câu thiếu bản dịch EN hoặc VI. · Không có mảng "vocabulary". · {n} từ có "type" không hợp lệ → đã chuyển thành "vocab". · {n} từ có sentence_index không khớp câu nào. · Không có mảng "grammar_and_particles". · {n} mục có "category" không hợp lệ → đã chuyển thành "grammar". · {n} mục ngữ pháp có sentence_index không khớp câu nào. |

### Tab Transcript

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C30 | (bản dịch EN to, VI nhỏ bên dưới) | Bấm mũi tên ở 1 câu | [TranscriptTab.tsx](../src/components/watch/TranscriptTab.tsx) |
| C31 | Câu này không có từ vựng hay ngữ pháp được đánh dấu. | Câu không có mục nào | [TranscriptTab.tsx:118](../src/components/watch/TranscriptTab.tsx#L118) |
| C32 | Lưu → Đã lưu | Nút ★ ở từng từ / ngữ pháp | [LessonItems.tsx:181](../src/components/watch/LessonItems.tsx#L181) |
| C33 | Sắc thái: {…} | Dưới ngữ pháp/Modalpartikel | [LessonItems.tsx:219](../src/components/watch/LessonItems.tsx#L219) |

### Nhãn loại (dùng chung ở Transcript, Từ vựng, Ngữ pháp, Ghi chú — không hiện trên Flashcard) — [LessonItems.tsx:8](../src/components/watch/LessonItems.tsx#L8)

| # | Chữ |
|---|---|
| C34 | TỪ VỰNG · CỤM TỪ · ĐỘNG TỪ · MODALPARTIKEL · NGỮ PHÁP · CÚ PHÁP · CÂU |

### Tab Từ vựng

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C35 | Tất cả ({n}) · Từ vựng ({n}) · Cụm từ ({n}) · Động từ ({n}) | Bộ lọc | [VocabTab.tsx:40](../src/components/watch/VocabTab.tsx#L40) |
| C36 | + Thêm từ | Nút | [VocabTab.tsx:53](../src/components/watch/VocabTab.tsx#L53) |
| C37 | Chưa có từ vựng nào trong mục này. | Lọc ra rỗng | [VocabTab.tsx:61](../src/components/watch/VocabTab.tsx#L61) |
| C38 | (thủ công) | Cạnh từ tự thêm | [LessonItems.tsx:246](../src/components/watch/LessonItems.tsx#L246) |
| C39 | Thêm từ thủ công · Từ / cụm từ (vd. die Entscheidung, -en) · Từ vựng / Cụm từ / Động từ · Nghĩa tiếng Việt · Nghĩa tiếng Anh (tuỳ chọn) · — Tự nhập câu gốc — · Câu gốc chứa từ này (tuỳ chọn) · Ghi chú (tuỳ chọn) · Hủy · Thêm & ★ Lưu | Form thêm từ | [ManualVocabForm.tsx:47](../src/components/watch/ManualVocabForm.tsx#L47) |
| C40 | Không thêm được từ: {lỗi} | Thông báo nổi (lỗi) | [WatchPage.tsx:134](../src/pages/WatchPage.tsx#L134) |

### Tab Ngữ pháp

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| C41 | Tất cả ({n}) · Modalpartikel ({n}) · Ngữ pháp ({n}) · Cú pháp ({n}) | Bộ lọc | [GrammarTab.tsx:34](../src/components/watch/GrammarTab.tsx#L34) |
| C42 | Chưa có mục nào trong phần này. | Lọc ra rỗng | [GrammarTab.tsx:42](../src/components/watch/GrammarTab.tsx#L42) |

### Lỗi khi lưu thẻ

| # | Chữ | File |
|---|---|---|
| C43 | Không tải được thẻ đã lưu: {lỗi} · Không lưu được thẻ: {lỗi} | [useSavedCards.ts:29](../src/hooks/useSavedCards.ts#L29) |

---

## D. Ghi chú (`/notes`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| D1 | Ghi chú | Tiêu đề trang | [NotesPage.tsx:81](../src/pages/NotesPage.tsx#L81) |
| D2 | {n} thẻ từ {n} video — hoặc — Ghi chú | Dòng dưới tiêu đề (câu sau chỉ lúc tải/lỗi) | [NotesPage.tsx:84](../src/pages/NotesPage.tsx#L84) |
| D3 | Ghi chú · Luyện tập | 2 tab con | [NotesPage.tsx:90](../src/pages/NotesPage.tsx#L90) |
| D4 | Đang tải thẻ đã lưu... | Lúc tải | [NotesPage.tsx:97](../src/pages/NotesPage.tsx#L97) |
| D5 | Ghi chú đang trống / Vào Trang học tập của một video và bấm ★ Lưu ở từ vựng hoặc ngữ pháp để thêm thẻ. / Mở Thư viện | Chưa có thẻ | [NoteLibrary.tsx:81](../src/components/notes/NoteLibrary.tsx#L81) |
| D6 | {n} từ vựng · {n} ngữ pháp · {n} câu | Dưới tên mỗi video | [NoteLibrary.tsx:36](../src/components/notes/NoteLibrary.tsx#L36) |
| D7 | Video đã bị xóa | Tên thay thế khi video gốc đã xóa | [NoteLibrary.tsx:52](../src/components/notes/NoteLibrary.tsx#L52) |
| D8 | ‹ Tất cả video · Xem lại video | Trong chi tiết 1 video | [NoteLibrary.tsx:108](../src/components/notes/NoteLibrary.tsx#L108) |
| D9 | Tất cả ({n}) · Từ vựng ({n}) · Ngữ pháp ({n}) · Câu ({n}) | Bộ lọc | [NoteLibrary.tsx:127](../src/components/notes/NoteLibrary.tsx#L127) |
| D10 | Thẻ {n}/5 · ôn lại {dd/mm} · sai {n} lần | Dưới mỗi thẻ | [SavedCardItem.tsx:54](../src/components/notes/SavedCardItem.tsx#L54) |
| D11 | Xóa thẻ? / Thẻ “{từ}” và lịch sử ôn tập của nó sẽ bị xóa vĩnh viễn. | Hộp xác nhận | [NotesPage.tsx:108](../src/pages/NotesPage.tsx#L108) |
| D12 | Không xóa được thẻ: {lỗi} | Thông báo nổi (lỗi) | [NotesPage.tsx:57](../src/pages/NotesPage.tsx#L57) |

### Luyện tập — thiết lập

| # | Chữ | File |
|---|---|---|
| D13 | Chưa có thẻ để luyện / Lưu từ vựng hoặc ngữ pháp bằng nút ★ trong Trang học tập trước nhé. | [PracticeRoom.tsx:113](../src/components/notes/PracticeRoom.tsx#L113) |
| D14 | {n} thẻ đến hạn / hay quên · Trên tổng {n} thẻ đã lưu. | [PracticeRoom.tsx:242](../src/components/notes/PracticeRoom.tsx#L242) |
| D15 | Nguồn thẻ · Tất cả video · 1 video · Nhiều video | [PracticeRoom.tsx:248](../src/components/notes/PracticeRoom.tsx#L248) |
| D16 | {tên video} ({n} thẻ) · Đã chọn {n} video · Chọn hết / Bỏ chọn hết | [PracticeRoom.tsx:270](../src/components/notes/PracticeRoom.tsx#L270) |
| D17 | Phạm vi ôn · Chỉ thẻ đến hạn / hay quên · Tất cả thẻ đã chọn · Xáo trộn thứ tự thẻ | [PracticeRoom.tsx:311](../src/components/notes/PracticeRoom.tsx#L311) |
| D18 | Bắt đầu ôn {n} thẻ · Không có thẻ phù hợp bộ lọc | [PracticeRoom.tsx:338](../src/components/notes/PracticeRoom.tsx#L338) |
| D19 | Không có thẻ đến hạn. Chọn “Tất cả thẻ đã chọn” để ôn thêm. | [PracticeRoom.tsx:342](../src/components/notes/PracticeRoom.tsx#L342) |

### Luyện tập — đang ôn

| # | Chữ | File |
|---|---|---|
| D20 | Xong {a}/{b} · còn {n} lượt · nhớ {n} · quên {n} | [PracticeRoom.tsx:179](../src/components/notes/PracticeRoom.tsx#L179) |
| D21 | ~~Thẻ {n}/5 · {tên video}~~ (đã bỏ) | [Flashcard.tsx:45](../src/components/notes/Flashcard.tsx#L45) |
| D22 | Điền vào chỗ trống · [ ___ ] · Gợi ý: {…} | Mặt trước thẻ Cloze — [Flashcard.tsx:54](../src/components/notes/Flashcard.tsx#L54) |
| D23 | ~~Câu này nghĩa là gì?~~ (đã bỏ) | Mặt trước thẻ Câu — [Flashcard.tsx:72](../src/components/notes/Flashcard.tsx#L72) |
| D24 | Gợi ý: hiện câu gốc | Mặt trước thẻ từ — [Flashcard.tsx:96](../src/components/notes/Flashcard.tsx#L96) |
| D25 | ~~Chạm để lật thẻ~~ (đã bỏ) · Chạm để xem lại mặt trước · Sắc thái: | [Flashcard.tsx:101](../src/components/notes/Flashcard.tsx#L101) |
| D26 | ~~Lật thẻ xem đáp án~~ (đã bỏ nút) | [PracticeRoom.tsx:218](../src/components/notes/PracticeRoom.tsx#L218) |
| D27 | Quên / về thẻ 1 · move to last | [PracticeRoom.tsx:195](../src/components/notes/PracticeRoom.tsx#L195) |
| D28 | Đã nhớ / {dd/mm} | [PracticeRoom.tsx:205](../src/components/notes/PracticeRoom.tsx#L205) |
| D29 | ~~Phím tắt: 1 Quên · 2 Đã nhớ~~ (đã bỏ) | Chỉ màn rộng — [PracticeRoom.tsx:222](../src/components/notes/PracticeRoom.tsx#L222) |
| D30 | Hoàn thành · {n} thẻ đã được ôn xong. · lần nhớ · lần quên · Về thiết lập · Ôn tiếp ({n}) | [PracticeRoom.tsx:125](../src/components/notes/PracticeRoom.tsx#L125) |
| D31 | Không lưu được kết quả ôn "{từ}": {lỗi} | Thông báo nổi (lỗi) — [PracticeRoom.tsx:79](../src/components/notes/PracticeRoom.tsx#L79) |

---

## E. Timelog (`/timelog`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| E1 | Timelog | Tiêu đề trang | [TimelogPage.tsx](../src/pages/TimelogPage.tsx) |
| E2 | Đang tải nhật ký nghe... | Lúc tải | [TimelogPage.tsx:135](../src/pages/TimelogPage.tsx#L135) |
| E3 | HÔM NAY · {Thứ Sáu, 05/12/2026} | Thẻ xanh | [TimelogPage.tsx:142](../src/pages/TimelogPage.tsx#L142) |
| E4 | {n} / {mục tiêu} phút · {n}% | Thẻ xanh | [TimelogPage.tsx:147](../src/pages/TimelogPage.tsx#L147) |
| E5 | Mục tiêu: {n} phút/ngày | Nút sửa mục tiêu | [TimelogPage.tsx:207](../src/pages/TimelogPage.tsx#L207) |
| E6 | phút/ngày · Lưu | Khi đang sửa mục tiêu | [TimelogPage.tsx:181](../src/pages/TimelogPage.tsx#L181) |
| E7 | Mục tiêu phải từ 1 đến 600 phút. | Thông báo nổi (lỗi) | [TimelogPage.tsx:107](../src/pages/TimelogPage.tsx#L107) |
| E8 | Không lưu được mục tiêu: {lỗi} · Không tải được lịch tháng: {lỗi} | Thông báo nổi (lỗi) | [TimelogPage.tsx:116](../src/pages/TimelogPage.tsx#L116) |
| E9 | {tháng 12 năm 2026} | Tiêu đề lịch (trình duyệt tự viết theo tiếng Việt) | [MonthCalendar.tsx](../src/components/timelog/MonthCalendar.tsx) |
| E10 | T2 · T3 · T4 · T5 · T6 · T7 · CN | Hàng thứ | [MonthCalendar.tsx](../src/components/timelog/MonthCalendar.tsx) |
| E11 | {n}′ | Số phút nhỏ trong ô ngày | [MonthCalendar.tsx](../src/components/timelog/MonthCalendar.tsx) |
| E12 | 0% · <50% · 50–99% · ≥100% mục tiêu | Chú thích màu | [MonthCalendar.tsx:114](../src/components/timelog/MonthCalendar.tsx#L114) |
| E13 | {n phút} / tháng {n} · {n} / ngày có nghe · {n} / ngày đạt mục tiêu | 3 ô tổng kết | [TimelogPage.tsx:230](../src/pages/TimelogPage.tsx#L230) |
| E14 | {thứ, dd/mm/yyyy} · {n phút} / mục tiêu {n} phút | Chi tiết ngày | [DayDetail.tsx:63](../src/components/timelog/DayDetail.tsx#L63) |
| E15 | Đang tải nhật ký... · Không nghe video nào trong ngày này. | Chi tiết ngày | [DayDetail.tsx:54](../src/components/timelog/DayDetail.tsx#L54) |
| E16 | {n phút} · {n giờ n phút} · < 1 phút · 0 phút | Cách ghi thời gian | [timelogApi.ts:41](../src/lib/timelogApi.ts#L41) |
| E17 | Video đã bị xóa khỏi thư viện | Chữ hiện khi rê chuột vào video đã xóa | [DayDetail.tsx:91](../src/components/timelog/DayDetail.tsx#L91) |

---

## F. Cài đặt (`/settings`)

| # | Chữ | Khi nào hiện | File |
|---|---|---|---|
| F1 | Cài đặt · NGÔN NGỮ (Tiếng Đức / Deutsch · Tiếng Nhật / 日本語) · PROMPT | Tiêu đề trang và 2 mục | [PromptsPage.tsx](../src/pages/PromptsPage.tsx) |
| F2 | + Thêm Prompt mới | Nút | [PromptsPage.tsx:94](../src/pages/PromptsPage.tsx#L94) |
| F3 | Đang tải prompt... | Lúc tải | [PromptsPage.tsx:102](../src/pages/PromptsPage.tsx#L102) |
| F4 | Chưa có prompt nào / Bấm “Thêm Prompt mới” để tạo. | Không có prompt | [PromptsPage.tsx:106](../src/pages/PromptsPage.tsx#L106) |
| F5 | Copy Prompt → Đã copy! | Nút copy | [PromptCard.tsx:72](../src/components/prompts/PromptCard.tsx#L72) |
| F6 | Xem toàn bộ ({n} dòng) · Thu gọn | Dưới phần xem trước | [PromptCard.tsx:96](../src/components/prompts/PromptCard.tsx#L96) |
| F7 | Không copy được. Hãy mở rộng prompt, bôi đen và copy thủ công. | Thông báo nổi (lỗi) | [PromptCard.tsx:24](../src/components/prompts/PromptCard.tsx#L24) |
| F8 | Thêm prompt mới · Sửa prompt | Tiêu đề hộp thoại | [PromptFormDialog.tsx:40](../src/components/prompts/PromptFormDialog.tsx#L40) |
| F9 | Tiêu đề * · Mô tả ngắn · Prompt này dùng để làm gì? · Nội dung prompt * | Các ô trong form | [PromptFormDialog.tsx:43](../src/components/prompts/PromptFormDialog.tsx#L43) |
| F10 | Hủy · Thêm prompt · Lưu thay đổi | Nút trong form | [PromptFormDialog.tsx:73](../src/components/prompts/PromptFormDialog.tsx#L73) |
| F11 | Không lưu được prompt: {lỗi} · Không xóa được prompt: {lỗi} | Thông báo nổi (lỗi) | [PromptsPage.tsx:63](../src/pages/PromptsPage.tsx#L63) |
| F12 | Xóa prompt? / Prompt “{tên}” sẽ bị xóa vĩnh viễn. (+ Nếu xóa hết, prompt mặc định sẽ được nạp lại tự động.) | Hộp xác nhận | [PromptsPage.tsx:125](../src/pages/PromptsPage.tsx#L125) |

---

## G. Thanh Footer & chung

| # | Chữ | File |
|---|---|---|
| G1 | Thư viện · Timelog · Ghi chú · Cài đặt | [FooterNav.tsx:12](../src/components/FooterNav.tsx#L12) |
| G2 | Đang tải... | Lúc chuyển trang — [States.tsx:4](../src/components/States.tsx#L4) |
| G3 | Thử lại | Nút dưới thông báo lỗi tải trang — [States.tsx:42](../src/components/States.tsx#L42) |
| G4 | Không tìm thấy trang / Đường dẫn không tồn tại hoặc đã bị thay đổi. / Về Thư viện | Link sai — [NotFoundPage.tsx:10](../src/pages/NotFoundPage.tsx#L10) |
| G5 | Chưa cấu hình Supabase / Sao chép .env.example thành .env.local và điền URL, ANON KEY, YouTube API key. / Chạy file supabase/schema.sql trong Supabase SQL Editor. / Khởi động lại dev server. | Chỉ khi thiếu file .env.local — [States.tsx:53](../src/components/States.tsx#L53) |

---

## H. Lỗi kết nối Supabase (hiện trong thông báo lỗi) — [supabase.ts](../src/lib/supabase.ts)

| # | Chữ |
|---|---|
| H1 | Không kết nối được máy chủ. Kiểm tra mạng hoặc cấu hình Supabase. |
| H2 | Dữ liệu này đã tồn tại. |
| H3 | Database chưa hỗ trợ loại thẻ này. Hãy chạy file supabase/migrations/002_sentence_cards.sql trong Supabase SQL Editor. |
| H4 | Chưa có bảng dữ liệu. Hãy chạy file supabase/schema.sql trong Supabase SQL Editor. |
| H5 | Supabase từ chối quyền truy cập. Kiểm tra lại policy trong schema.sql. |
| H6 | Supabase ANON KEY không hợp lệ. · Chưa cấu hình Supabase. · Đã có lỗi không xác định. |
| H7 | Không tải lại được thư viện: {lỗi} · Sync thất bại: {lỗi} · Xóa thất bại: {lỗi} |

## I. Lỗi YouTube (hiện trong hộp thêm playlist/video hoặc khi Sync)

| # | Chữ | File |
|---|---|---|
| I1 | Link hoặc ID Playlist không hợp lệ. Hãy dán link có dạng ...?list=PL... | [libraryApi.ts:107](../src/lib/libraryApi.ts#L107) |
| I2 | Playlist này đã có trong thư viện. Dùng nút "Cập nhật Playlist" để lấy video mới. | [libraryApi.ts:116](../src/lib/libraryApi.ts#L116) |
| I3 | Link hoặc ID video không hợp lệ. Hãy dán link dạng youtube.com/watch?v=... hoặc youtu.be/... | [libraryApi.ts:147](../src/lib/libraryApi.ts#L147) |
| I5 | Video này đã có trong danh sách video. | [libraryApi.ts:157](../src/lib/libraryApi.ts#L157) |
| I6 | YouTube API đã hết hạn mức (quota) hôm nay. Thử lại vào ngày mai. | [youtubeApi.ts:161](../src/lib/youtubeApi.ts#L161) |
| I7 | YouTube API key không hợp lệ. · Chưa cấu hình VITE_YOUTUBE_API_KEY trong file .env.local. | [youtubeApi.ts:153](../src/lib/youtubeApi.ts#L153) |
| I8 | Chưa bật "YouTube Data API v3" cho API key này trong Google Cloud Console. | [youtubeApi.ts:167](../src/lib/youtubeApi.ts#L167) |
| I9 | Không tìm thấy Playlist (có thể là riêng tư hoặc sai ID). · Không có quyền truy cập Playlist này (có thể đang để riêng tư). | [youtubeApi.ts:169](../src/lib/youtubeApi.ts#L169) |
| I10 | Không tìm thấy video (có thể đã bị xóa hoặc để riêng tư). | [youtubeApi.ts:273](../src/lib/youtubeApi.ts#L273) |
| I11 | YouTube API từ chối yêu cầu (403). Kiểm tra API key và giới hạn domain. · Không tìm thấy dữ liệu trên YouTube. · Lỗi YouTube API ({mã}): {chi tiết} | [youtubeApi.ts:174](../src/lib/youtubeApi.ts#L174) |
| I12 | Không kết nối được YouTube. Kiểm tra lại mạng. · YouTube trả về dữ liệu rỗng. | [youtubeApi.ts:185](../src/lib/youtubeApi.ts#L185) |
| I13 | Playlist không tên · Video không tên | Tên thay thế khi YouTube không trả tiêu đề — [youtubeApi.ts:210](../src/lib/youtubeApi.ts#L210) |

---

## J. Chọn ngôn ngữ (mỗi lần mở website)

| # | Chữ | File |
|---|---|---|
| J1 | Hôm nay học gì? · Tiếng Đức / Deutsch · Tiếng Nhật / 日本語 | [LanguagePicker.tsx](../src/components/LanguagePicker.tsx) |
| J2 | Trợ từ (thay cho Modalpartikel khi học tiếng Nhật) · Từ / cụm từ (vd. 決断（けつだん）) | [languages.ts](../src/lib/languages.ts) |
| J3 | Database chưa hỗ trợ chọn ngôn ngữ. Hãy chạy file supabase/migrations/003_languages.sql trong Supabase SQL Editor. | [supabase.ts](../src/lib/supabase.ts) |
| J4 | Playlist này đã có trong thư viện tiếng đức/tiếng nhật. | [libraryApi.ts](../src/lib/libraryApi.ts) |
