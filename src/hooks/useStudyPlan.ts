import { useCallback, useEffect, useMemo, useState } from 'react';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import {
  EMPTY_PROGRESS,
  buildMilestones,
  buildSchedule,
  fetchStudySettings,
  fetchTaskProgress,
  saveStudySettings,
  saveTaskProgress,
  type Milestone,
  type StudySchedule,
  type StudySettings,
  type TaskProgress,
} from '../lib/studyPlan';
import { useToast } from '../components/Toast';

export interface StudyPlan {
  loading: boolean;
  error: string | null;
  settings: StudySettings | null;
  schedule: StudySchedule | null;
  milestones: Milestone[];
  progress: Map<string, TaskProgress>;
  get: (key: string) => TaskProgress;
  isDone: (key: string) => boolean;
  reload: () => Promise<void>;
  saveSettings: (next: StudySettings) => Promise<boolean>;
  updateTask: (key: string, patch: Partial<Omit<TaskProgress, 'task_key'>>) => Promise<boolean>;
}

/** Lịch học tiếng Nhật: cài đặt + tiến độ từng bài, lưu ngay (cập nhật giao diện trước, lỗi thì hoàn tác). */
export function useStudyPlan(): StudyPlan {
  const toast = useToast();
  const [settings, setSettings] = useState<StudySettings | null>(null);
  const [progress, setProgress] = useState<Map<string, TaskProgress>>(new Map());
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      const [s, p] = await Promise.all([fetchStudySettings(), fetchTaskProgress()]);
      setSettings(s);
      setProgress(new Map(p.map((r) => [r.task_key, r])));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const schedule = useMemo(() => (settings ? buildSchedule(settings) : null), [settings]);
  const milestones = useMemo(() => (schedule ? buildMilestones(schedule) : []), [schedule]);

  const get = useCallback(
    (key: string): TaskProgress => progress.get(key) ?? { task_key: key, ...EMPTY_PROGRESS },
    [progress],
  );
  const isDone = useCallback((key: string) => Boolean(progress.get(key)?.completed_at), [progress]);

  const saveSettings = useCallback(
    async (next: StudySettings) => {
      const prev = settings;
      setSettings(next);
      try {
        await saveStudySettings(next);
        return true;
      } catch (err) {
        setSettings(prev);
        toast.error(describeError(err));
        return false;
      }
    },
    [settings, toast],
  );

  const updateTask = useCallback(
    async (key: string, patch: Partial<Omit<TaskProgress, 'task_key'>>) => {
      const before = progress.get(key);
      const next: TaskProgress = { ...(before ?? { task_key: key, ...EMPTY_PROGRESS }), ...patch, task_key: key };
      setProgress((m) => new Map(m).set(key, next));
      try {
        await saveTaskProgress(next);
        return true;
      } catch (err) {
        setProgress((m) => {
          const copy = new Map(m);
          if (before) copy.set(key, before);
          else copy.delete(key);
          return copy;
        });
        toast.error(describeError(err));
        return false;
      }
    },
    [progress, toast],
  );

  return { loading, error, settings, schedule, milestones, progress, get, isDone, reload, saveSettings, updateTask };
}
