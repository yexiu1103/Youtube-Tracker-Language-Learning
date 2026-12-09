// ============================================================================
// Lịch học tiếng Nhật: đổi "Ngày học" sang ngày tháng cụ thể + lưu tiến độ.
//
// - Ngày học k = ngày thứ k (tính từ start_date) KHÔNG phải ngày nghỉ hằng tuần
//   và KHÔNG nằm trong đợt tạm nghỉ nào (pauses). Tạm nghỉ = lùi toàn bộ lịch.
// - Lùi 1 bài (shifts): bài đó và mọi bài sau của CÙNG giáo trình lùi thêm N ngày học,
//   vì phải học xong bài trước mới được hoàn thành bài sau.
// - Ôn lại bài: 4 mốc giống video (+1, +4, +14, +30 ngày), rơi vào ngày nghỉ thì
//   dời sang ngày học kế tiếp.
// ============================================================================
import { supabase } from './supabase';
import { addDays } from './srs';
import { STAGE_INTERVAL_DAYS } from './videoReview';
import { N5_LAST_DAY, STUDY_TRACKS, TRACK_BY_ID, taskKey, type StudyTrack } from './studyCurriculum';

export interface PauseRange {
  /** Ngày bắt đầu nghỉ (YYYY-MM-DD, tính cả ngày này) */
  from: string;
  /** Ngày quay lại học (không tính vào đợt nghỉ) */
  to: string;
}

export interface TrackShift {
  track: string;
  /** Lùi từ bài thứ from_unit (chỉ số 0) trở đi */
  from_unit: number;
  /** Số ngày học dời đi (âm = đưa lên sớm hơn) */
  days: number;
  /** true: chỉ dời riêng bài from_unit, các bài sau giữ nguyên */
  only?: boolean;
}

export interface StudySettings {
  start_date: string;
  /** Thứ nghỉ hằng tuần theo Date.getDay(): 0 = Chủ nhật … 6 = Thứ 7 */
  rest_weekday: number;
  pauses: PauseRange[];
  shifts: TrackShift[];
}

export interface TaskProgress {
  task_key: string;
  completed_at: string | null;
  note: string | null;
  review_enabled: boolean;
  review_mastered: boolean;
  review_stage: number;
  next_review_date: string | null;
}

export const EMPTY_PROGRESS: Omit<TaskProgress, 'task_key'> = {
  completed_at: null,
  note: null,
  review_enabled: false,
  review_mastered: false,
  review_stage: 0,
  next_review_date: null,
};

export const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

// ============================================================================
// Tính lịch
// ============================================================================

export interface ScheduledTask {
  key: string;
  track: StudyTrack;
  unit: number;
  label: string;
  day: number;
  date: string;
}

function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function isRestDay(settings: StudySettings, date: string): boolean {
  return weekdayOf(date) === settings.rest_weekday;
}

export function pauseOn(settings: StudySettings, date: string): PauseRange | null {
  return settings.pauses.find((p) => date >= p.from && date < p.to) ?? null;
}

export function isStudyDate(settings: StudySettings, date: string): boolean {
  return !isRestDay(settings, date) && !pauseOn(settings, date);
}

/** Ngày học gần nhất tính từ `date` (chính nó nếu là ngày học). */
export function nextStudyDate(settings: StudySettings, date: string): string {
  let d = date;
  for (let i = 0; i < 3650 && !isStudyDate(settings, d); i++) d = addDays(d, 1);
  return d;
}

export function effectiveDay(settings: StudySettings, track: StudyTrack, unit: number): number {
  let day = track.startDay + unit;
  for (const s of settings.shifts) {
    if (s.track !== track.id) continue;
    if (s.only ? s.from_unit === unit : s.from_unit <= unit) day += s.days;
  }
  return Math.max(1, day);
}

export interface StudySchedule {
  tasks: ScheduledTask[];
  byKey: Map<string, ScheduledTask>;
  byDate: Map<string, ScheduledTask[]>;
  /** Ngày học → ngày tháng */
  dateOfDay: (day: number) => string;
  /** Ngày tháng → số ngày học (null nếu là ngày nghỉ / tạm nghỉ / trước khi bắt đầu) */
  dayOfDate: (date: string) => number | null;
  lastDate: string;
}

export function buildSchedule(settings: StudySettings): StudySchedule {
  let maxDay = 0;
  for (const t of STUDY_TRACKS) maxDay = Math.max(maxDay, effectiveDay(settings, t, t.units.length - 1));

  const dates: string[] = [];
  const dayByDate = new Map<string, number>();
  let d = settings.start_date;
  for (let guard = 0; dates.length < maxDay && guard < 20000; guard++) {
    if (isStudyDate(settings, d)) {
      dates.push(d);
      dayByDate.set(d, dates.length);
    }
    d = addDays(d, 1);
  }

  const tasks: ScheduledTask[] = [];
  const byKey = new Map<string, ScheduledTask>();
  const byDate = new Map<string, ScheduledTask[]>();
  for (const track of STUDY_TRACKS) {
    track.units.forEach((label, unit) => {
      const day = effectiveDay(settings, track, unit);
      const task: ScheduledTask = { key: taskKey(track.id, unit), track, unit, label, day, date: dates[day - 1] };
      tasks.push(task);
      byKey.set(task.key, task);
      const list = byDate.get(task.date);
      if (list) list.push(task);
      else byDate.set(task.date, [task]);
    });
  }

  return {
    tasks,
    byKey,
    byDate,
    dateOfDay: (day) => dates[Math.max(1, Math.min(day, dates.length)) - 1],
    dayOfDate: (date) => dayByDate.get(date) ?? null,
    lastDate: dates[dates.length - 1] ?? settings.start_date,
  };
}

export function levelOfDay(day: number): 'N5' | 'N4' {
  return day <= N5_LAST_DAY ? 'N5' : 'N4';
}

export interface Milestone {
  date: string;
  label: string;
}

/** Mốc hoàn thành: bài cuối của từng giáo trình + hết toàn bộ N5 / N4 (không tính Kanji). */
export function buildMilestones(schedule: StudySchedule): Milestone[] {
  const out: Milestone[] = [];
  const levelEnd: Record<string, string> = {};
  for (const track of STUDY_TRACKS) {
    if (track.id === 'kanji') continue;
    const last = schedule.byKey.get(taskKey(track.id, track.units.length - 1));
    if (!last) continue;
    out.push({ date: last.date, label: `Hoàn thành ${track.name}` });
    if (!levelEnd[track.level] || last.date > levelEnd[track.level]) levelEnd[track.level] = last.date;
  }
  for (const level of ['N5', 'N4']) {
    if (levelEnd[level]) out.push({ date: levelEnd[level], label: `Hoàn thành toàn bộ ${level}` });
  }
  return out;
}

// ============================================================================
// Quy tắc hoàn thành / lùi bài / ôn lại
// ============================================================================

/** Bài trước của cùng giáo trình (null nếu là bài đầu). */
export function previousTask(schedule: StudySchedule, task: ScheduledTask): ScheduledTask | null {
  return task.unit === 0 ? null : schedule.byKey.get(taskKey(task.track.id, task.unit - 1)) ?? null;
}

export function nextTask(schedule: StudySchedule, task: ScheduledTask): ScheduledTask | null {
  return schedule.byKey.get(taskKey(task.track.id, task.unit + 1)) ?? null;
}

/**
 * Đổi ngày 1 bài sang `target` (dời về ngày học gần nhất).
 * mode 'track': bài này và mọi bài sau của giáo trình dời theo; 'only': chỉ riêng bài này.
 * Trả về danh sách shifts mới, hoặc null nếu ngày không đổi.
 */
export function postponeShifts(
  settings: StudySettings,
  schedule: StudySchedule,
  task: ScheduledTask,
  target: string,
  mode: 'track' | 'only' = 'track',
): { shifts: TrackShift[]; finalDate: string; days: number } | null {
  const finalDate = nextStudyDate(settings, target);
  // Ngày đích có thể nằm sau ngày học cuối hiện có: đếm thêm ngày học
  let targetDay = schedule.dayOfDate(finalDate);
  if (targetDay === null) {
    targetDay = schedule.dayOfDate(schedule.lastDate) ?? 0;
    for (let d = addDays(schedule.lastDate, 1); d <= finalDate; d = addDays(d, 1)) {
      if (isStudyDate(settings, d)) targetDay++;
    }
  }
  const days = targetDay - task.day;
  if (days === 0) return null;
  const only = mode === 'only';
  let shifts = settings.shifts.map((s) => ({ ...s }));
  const same = shifts.find((s) => s.track === task.track.id && s.from_unit === task.unit && Boolean(s.only) === only);
  if (same) same.days += days;
  else shifts.push(only ? { track: task.track.id, from_unit: task.unit, days, only: true } : { track: task.track.id, from_unit: task.unit, days });
  shifts = shifts.filter((s) => s.days !== 0);
  return { shifts, finalDate, days };
}

/** Ngày ôn của mốc stage (1..4) tính từ hôm nay, tránh ngày nghỉ. */
export function reviewDateForStage(settings: StudySettings, stage: number, today: string): string {
  return nextStudyDate(settings, addDays(today, STAGE_INTERVAL_DAYS[stage]));
}

export function trackName(id: string): string {
  return TRACK_BY_ID.get(id)?.name ?? id;
}

// ============================================================================
// Supabase
// ============================================================================

export async function fetchStudySettings(): Promise<StudySettings | null> {
  const { data, error } = await supabase.from('study_plan_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    start_date: String(row.start_date),
    rest_weekday: Number(row.rest_weekday ?? 0),
    pauses: Array.isArray(row.pauses) ? (row.pauses as PauseRange[]) : [],
    shifts: Array.isArray(row.shifts) ? (row.shifts as TrackShift[]) : [],
  };
}

export async function saveStudySettings(settings: StudySettings): Promise<void> {
  const { error } = await supabase
    .from('study_plan_settings')
    .upsert({ id: 1, ...settings, updated_at: new Date().toISOString() }, { onConflict: 'id' });
  if (error) throw error;
}

export async function fetchTaskProgress(): Promise<TaskProgress[]> {
  const { data, error } = await supabase.from('study_task_progress').select('*');
  if (error) throw error;
  return ((data ?? []) as Record<string, unknown>[]).map((r) => ({
    task_key: String(r.task_key),
    completed_at: (r.completed_at as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    review_enabled: Boolean(r.review_enabled),
    review_mastered: Boolean(r.review_mastered),
    review_stage: Number(r.review_stage ?? 0),
    next_review_date: (r.next_review_date as string | null) ?? null,
  }));
}

export async function saveTaskProgress(progress: TaskProgress): Promise<void> {
  const { error } = await supabase
    .from('study_task_progress')
    .upsert({ ...progress, updated_at: new Date().toISOString() }, { onConflict: 'task_key' });
  if (error) throw error;
}
