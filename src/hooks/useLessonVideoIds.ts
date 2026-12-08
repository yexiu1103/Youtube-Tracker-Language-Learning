import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchLessonVideoIds } from '../lib/lessonApi';

/** Tập id video đã có bài học (transcript). Lỗi mạng thì coi như chưa có, không chặn trang. */
export function useLessonVideoIds(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    fetchLessonVideoIds()
      .then((s) => !cancelled && setIds(s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  return ids;
}
