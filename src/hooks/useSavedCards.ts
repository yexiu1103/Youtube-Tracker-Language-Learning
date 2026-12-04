import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../components/Toast';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { cardKey, deleteCard, fetchCardRefsForVideo, insertCard, type NewCardInput } from '../lib/cardsApi';
import type { Language } from '../lib/languages';

export interface SavedCardsApi {
  isSaved: (input: NewCardInput) => boolean;
  isBusy: (input: NewCardInput) => boolean;
  /** Bấm ★: chưa lưu → lưu, đã lưu → bỏ lưu */
  toggle: (input: NewCardInput) => Promise<void>;
  /** Lưu (bỏ qua nếu đã lưu) */
  save: (input: NewCardInput) => Promise<void>;
  count: number;
}

/** language = ngôn ngữ của video (thẻ được gắn cùng ngôn ngữ để lọc trong Ghi chú). */
export function useSavedCards(videoId: string | null, language: Language): SavedCardsApi {
  const toast = useToast();
  const [saved, setSaved] = useState<Map<string, string>>(new Map()); // key -> card id
  const [busy, setBusy] = useState<Set<string>>(new Set());

  useEffect(() => {
    setSaved(new Map());
    if (!videoId || !isSupabaseConfigured) return;
    let cancelled = false;
    fetchCardRefsForVideo(videoId)
      .then((refs) => {
        if (!cancelled) setSaved(new Map(refs.map((r) => [cardKey(r), r.id])));
      })
      .catch((err) => !cancelled && toast.error(`Không tải được thẻ đã lưu: ${describeError(err)}`));
    return () => {
      cancelled = true;
    };
  }, [videoId, toast]);

  const setBusyKey = (key: string, on: boolean) =>
    setBusy((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const doSave = useCallback(
    async (input: NewCardInput, key: string) => {
      const ref = await insertCard(input, language);
      setSaved((prev) => new Map(prev).set(key, ref.id));
    },
    [language],
  );

  const toggle = useCallback(
    async (input: NewCardInput) => {
      const key = cardKey(input);
      if (busy.has(key)) return;
      setBusyKey(key, true);
      try {
        const existingId = saved.get(key);
        if (existingId) {
          await deleteCard(existingId);
          setSaved((prev) => {
            const next = new Map(prev);
            next.delete(key);
            return next;
          });
        } else {
          await doSave(input, key);
        }
      } catch (err) {
        toast.error(`Không lưu được thẻ: ${describeError(err)}`);
      } finally {
        setBusyKey(key, false);
      }
    },
    [busy, saved, doSave, toast],
  );

  const save = useCallback(
    async (input: NewCardInput) => {
      const key = cardKey(input);
      if (saved.has(key)) return;
      setBusyKey(key, true);
      try {
        await doSave(input, key);
      } catch (err) {
        toast.error(`Không lưu được thẻ: ${describeError(err)}`);
      } finally {
        setBusyKey(key, false);
      }
    },
    [saved, doSave, toast],
  );

  return {
    isSaved: (input) => saved.has(cardKey(input)),
    isBusy: (input) => busy.has(cardKey(input)),
    toggle,
    save,
    count: saved.size,
  };
}
