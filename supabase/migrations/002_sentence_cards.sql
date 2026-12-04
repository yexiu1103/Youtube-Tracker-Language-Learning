-- Cho phép lưu cả câu trong Transcript làm thẻ ôn tập (card_type = 'sentence').
-- Chạy 1 lần trong Supabase Dashboard -> SQL Editor. Chạy lại nhiều lần cũng không sao.
alter table public.saved_cards drop constraint if exists saved_cards_card_type_check;
alter table public.saved_cards
  add constraint saved_cards_card_type_check
  check (card_type in ('vocab', 'phrase', 'verb_prep', 'modalpartikel', 'grammar', 'syntax', 'sentence'));
