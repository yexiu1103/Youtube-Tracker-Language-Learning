import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../components/Toast';
import type { ReviewVideo } from '../lib/videoReview';

/** Bấm vào video bị khóa: nhắc ôn tập trước, kèm nút "Ôn ngay" tới video cần ôn đầu tiên. */
export function useLockedNotice(dueToday: ReviewVideo[]): () => void {
  const toast = useToast();
  const navigate = useNavigate();
  const firstId = dueToday[0]?.id;
  return useCallback(() => {
    toast.info(
      'Hãy hoàn thành video ôn tập hôm nay trước khi học bài mới',
      firstId ? { label: 'Ôn ngay', onClick: () => navigate(`/watch/${firstId}`) } : undefined,
    );
  }, [toast, navigate, firstId]);
}
