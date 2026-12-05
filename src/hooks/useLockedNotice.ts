import { useCallback } from 'react';
import { useToast } from '../components/Toast';

/** Bấm vào video bị khóa: nhắc ôn tập trước khi học bài mới. */
export function useLockedNotice(): () => void {
  const toast = useToast();
  return useCallback(() => {
    toast.info('Hãy hoàn thành video ôn tập hôm nay trước khi học bài mới');
  }, [toast]);
}
