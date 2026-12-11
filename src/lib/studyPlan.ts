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
import type { Language } from './languages';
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

export interface CustomTask {
  id: string;
  /** Ngày học bài này (cố định, không lùi theo lịch) */
  date: string;
  title: string;
  link: string | null;
  /** Giáo trình chứa bài này (track id), null = bài lẻ */
  track_id?: string | null;
}

/** Giáo trình người dùng thêm: tự tăng số bài theo ngày học của riêng nó. */
export interface CustomTrack {
  id: string;
  name: string;
  link: string | null;
  start_unit: number;
  end_unit: number;
  /** Số ngày học cho 1 bài (3 → "Bài 5 · 1/3", "2/3", "3/3") */
  days_per_unit: number;
  start_date: string;
  /** Thứ nghỉ riêng của giáo trình (Date.getDay()) */
  rest_weekdays: number[];
  /** Tên nhóm (null = không thuộc nhóm nào) */
  group?: string | null;
}

export interface StudySettings {
  start_date: string;
  /** Thứ nghỉ hằng tuần theo Date.getDay(): 0 = Chủ nhật … 6 = Thứ 7; -1 = không nghỉ */
  rest_weekday: number;
  pauses: PauseRange[];
  shifts: TrackShift[];
  /** Bài học tự thêm */
  custom_tasks: CustomTask[];
  /** Giáo trình người dùng thêm */
  custom_tracks: CustomTrack[];
  /** Đổi tên / nhóm của giáo trình có sẵn (khóa = track id) */
  track_meta: Record<string, TrackMeta>;
}

export interface TrackMeta {
  name?: string;
  /** Có khóa này = đã đổi nhóm (null = không thuộc nhóm nào) */
  group?: string | null;
}

/** Lịch mặc định khi chưa có bản ghi (tiếng Đức: không có giáo trình sẵn, không cần bước tạo lịch). */
export function defaultStudySettings(today: string, restWeekday = -1): StudySettings {
  return { start_date: today, rest_weekday: restWeekday, pauses: [], shifts: [], custom_tasks: [], custom_tracks: [], track_meta: {} };
}

/** Giáo trình có sẵn theo ngôn ngữ (tiếng Đức: không có). */
export function presetTracks(language: Language): StudyTrack[] {
  return language === 'ja' ? STUDY_TRACKS : [];
}

export const CUSTOM_TRACK_PREFIX = 'track_';

/** Nhãn từng buổi: 1 ngày/bài → "Bài 5"; 3 ngày/bài → "Bài 5 · 1/3", "Bài 5 · 2/3", "Bài 5 · 3/3". */
export function customTrackUnits(ct: CustomTrack): string[] {
  const out: string[] = [];
  const per = Math.max(1, ct.days_per_unit);
  for (let n = ct.start_unit; n <= ct.end_unit; n++) {
    for (let k = 1; k <= per; k++) out.push(per === 1 ? `Bài ${n}` : `Bài ${n} · ${k}/${per}`);
  }
  return out;
}

export function customTrackToStudyTrack(ct: CustomTrack): StudyTrack {
  return {
    id: CUSTOM_TRACK_PREFIX + ct.id,
    name: ct.name,
    level: 'N5',
    group: ct.group || 'Giáo trình',
    link: ct.link,
    startDay: 1,
    units: customTrackUnits(ct),
    custom: { startDate: ct.start_date, restWeekdays: ct.rest_weekdays },
  };
}

export const CUSTOM_PREFIX = 'custom:';

export function isCustomKey(key: string): boolean {
  return key.startsWith(CUSTOM_PREFIX);
}

export interface TaskProgress {
  task_key: string;
  completed_at: string | null;
  note: string | null;
  review_enabled: boolean;
  review_mastered: boolean;
  review_stage: number;
  next_review_date: string | null;
  /** Link riêng của bài (ghi đè link giáo trình) */
  link: string | null;
}

export const EMPTY_PROGRESS: Omit<TaskProgress, 'task_key'> = {
  completed_at: null,
  note: null,
  review_enabled: false,
  review_mastered: false,
  review_stage: 0,
  next_review_date: null,
  link: null,
};

export const WEEKDAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

// ============================================================================
// Tính lịch
// ============================================================================

export function allTracks(settings: StudySettings, language: Language): StudyTrack[] {
  const preset = presetTracks(language).map((t) => {
    const name = settings.track_meta[t.id]?.name?.trim();
    return name ? { ...t, name } : t;
  });
  return [...preset, ...settings.custom_tracks.map(customTrackToStudyTrack)];
}

/** Nhóm mặc định của giáo trình có sẵn */
function defaultPresetGroup(track: StudyTrack): string {
  return track.id === 'kanji' ? 'Kanji' : track.level;
}

/** Nhóm đang hiển thị của giáo trình (null = không thuộc nhóm nào). */
export function groupOfTrack(settings: StudySettings, track: StudyTrack): string | null {
  if (track.custom) {
    const ct = settings.custom_tracks.find((c) => CUSTOM_TRACK_PREFIX + c.id === track.id);
    return ct?.group?.trim() || null;
  }
  const meta = settings.track_meta[track.id];
  if (meta && 'group' in meta) return meta.group?.trim() || null;
  return defaultPresetGroup(track);
}

/** Đặt tên + nhóm cho 1 giáo trình (có sẵn → track_meta, người dùng thêm → custom_tracks). */
export function setTrackNameGroup(settings: StudySettings, track: StudyTrack, name: string, group: string | null): StudySettings {
  if (track.custom) {
    return {
      ...settings,
      custom_tracks: settings.custom_tracks.map((c) => (CUSTOM_TRACK_PREFIX + c.id === track.id ? { ...c, name, group } : c)),
    };
  }
  const original = TRACK_BY_ID.get(track.id);
  const meta: TrackMeta = {};
  if (name && name !== original?.name) meta.name = name;
  if (group !== defaultPresetGroup(track)) meta.group = group;
  const track_meta = { ...settings.track_meta };
  if (Object.keys(meta).length) track_meta[track.id] = meta;
  else delete track_meta[track.id];
  return { ...settings, track_meta };
}

/** Đổi tên nhóm cho mọi giáo trình đang ở nhóm `from` (to = null: bỏ nhóm). */
export function renameTrackGroup(settings: StudySettings, tracks: StudyTrack[], from: string, to: string | null): StudySettings {
  let next = settings;
  for (const t of tracks) {
    if (groupOfTrack(settings, t) === from) next = setTrackNameGroup(next, t, t.name, to);
  }
  return next;
}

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

/** Track giả cho bài tự thêm (để dùng lại thẻ bài học). */
export function customTrack(task: CustomTask, parent?: StudyTrack | null): StudyTrack {
  return {
    id: CUSTOM_PREFIX + task.id,
    name: parent?.name ?? 'Bài tự thêm',
    level: 'N5',
    group: parent?.group ?? 'Bài tự thêm',
    link: task.link ?? parent?.link ?? null,
    startDay: 0,
    units: [task.title],
  };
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

/** Ngày `date` có phải ngày học của giáo trình `track` không (giáo trình tự thêm có lịch riêng). */
export function isTrackStudyDate(settings: StudySettings, track: StudyTrack, date: string): boolean {
  if (track.custom) {
    return date >= track.custom.startDate && !track.custom.restWeekdays.includes(weekdayOf(date)) && !pauseOn(settings, date);
  }
  return date >= settings.start_date && isStudyDate(settings, date);
}

/** Các ngày học của giáo trình, đủ `count` ngày. */
function trackDates(settings: StudySettings, track: StudyTrack, count: number): string[] {
  const out: string[] = [];
  let d = track.custom ? track.custom.startDate : settings.start_date;
  for (let guard = 0; out.length < count && guard < 20000; guard++) {
    if (isTrackStudyDate(settings, track, d)) out.push(d);
    d = addDays(d, 1);
  }
  return out;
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
  /** Mọi giáo trình đang dùng (có sẵn + tự thêm) */
  tracks: StudyTrack[];
  trackById: Map<string, StudyTrack>;
  byKey: Map<string, ScheduledTask>;
  byDate: Map<string, ScheduledTask[]>;
  /** Ngày học → ngày tháng */
  dateOfDay: (day: number) => string;
  /** Ngày tháng → số ngày học (null nếu là ngày nghỉ / tạm nghỉ / trước khi bắt đầu) */
  dayOfDate: (date: string) => number | null;
  lastDate: string;
}

export function buildSchedule(settings: StudySettings, language: Language): StudySchedule {
  const tracks = allTracks(settings, language);
  const preset = tracks.filter((t) => !t.custom);
  let maxDay = 0;
  for (const t of preset) maxDay = Math.max(maxDay, effectiveDay(settings, t, t.units.length - 1));

  // Ngày học chung (giáo trình có sẵn)
  const dates = preset.length > 0 ? trackDates(settings, preset[0], maxDay) : [];
  const dayByDate = new Map<string, number>();
  dates.forEach((d, i) => dayByDate.set(d, i + 1));

  const tasks: ScheduledTask[] = [];
  const byKey = new Map<string, ScheduledTask>();
  const byDate = new Map<string, ScheduledTask[]>();
  const add = (task: ScheduledTask) => {
    if (!task.date) return;
    tasks.push(task);
    byKey.set(task.key, task);
    const list = byDate.get(task.date);
    if (list) list.push(task);
    else byDate.set(task.date, [task]);
  };

  let lastDate = dates[dates.length - 1] ?? settings.start_date;
  for (const track of tracks) {
    if (track.units.length === 0) continue;
    const own = track.custom
      ? trackDates(settings, track, Math.max(...track.units.map((_, u) => effectiveDay(settings, track, u))))
      : dates;
    track.units.forEach((label, unit) => {
      const day = effectiveDay(settings, track, unit);
      add({ key: taskKey(track.id, unit), track, unit, label, day, date: own[day - 1] });
    });
    if (track.custom && own.length > 0 && own[own.length - 1] > lastDate) lastDate = own[own.length - 1];
  }
  const trackById = new Map(tracks.map((t) => [t.id, t]));
  for (const c of settings.custom_tasks) {
    add({ key: CUSTOM_PREFIX + c.id, track: customTrack(c, c.track_id ? trackById.get(c.track_id) : null), unit: 0, label: c.title, day: dayByDate.get(c.date) ?? 0, date: c.date });
  }

  return {
    tasks,
    tracks,
    trackById,
    byKey,
    byDate,
    dateOfDay: (day) => dates[Math.max(1, Math.min(day, dates.length)) - 1],
    dayOfDate: (date) => dayByDate.get(date) ?? null,
    lastDate,
  };
}

export function levelOfDay(day: number): 'N5' | 'N4' {
  return day <= N5_LAST_DAY ? 'N5' : 'N4';
}

// ============================================================================
// Quy tắc hoàn thành / lùi bài / ôn lại
// ============================================================================

/** Bài trước của cùng giáo trình (null nếu là bài đầu). */
export function previousTask(schedule: StudySchedule, task: ScheduledTask): ScheduledTask | null {
  return task.unit === 0 || isCustomKey(task.key) ? null : schedule.byKey.get(taskKey(task.track.id, task.unit - 1)) ?? null;
}

export function nextTask(schedule: StudySchedule, task: ScheduledTask): ScheduledTask | null {
  if (isCustomKey(task.key)) return null;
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
  const track = task.track;
  let finalDate = target;
  for (let i = 0; i < 3650 && !isTrackStudyDate(settings, track, finalDate); i++) finalDate = addDays(finalDate, 1);
  // Số thứ tự ngày học của finalDate trong lịch của giáo trình
  let targetDay = 0;
  const from = track.custom ? track.custom.startDate : settings.start_date;
  for (let d = from; d <= finalDate; d = addDays(d, 1)) {
    if (isTrackStudyDate(settings, track, d)) targetDay++;
  }
  if (targetDay === 0) return null;
  void schedule;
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

export function trackName(id: string, schedule?: StudySchedule | null): string {
  return schedule?.trackById.get(id)?.name ?? TRACK_BY_ID.get(id)?.name ?? id;
}

// ============================================================================
// Supabase
// ============================================================================

/** Mỗi ngôn ngữ 1 dòng: 1 = tiếng Nhật, 2 = tiếng Đức */
function settingsId(language: Language): number {
  return language === 'de' ? 2 : 1;
}

export async function fetchStudySettings(language: Language): Promise<StudySettings | null> {
  const { data, error } = await supabase.from('study_plan_settings').select('*').eq('id', settingsId(language)).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    start_date: String(row.start_date),
    rest_weekday: Number(row.rest_weekday ?? 0),
    pauses: Array.isArray(row.pauses) ? (row.pauses as PauseRange[]) : [],
    shifts: Array.isArray(row.shifts) ? (row.shifts as TrackShift[]) : [],
    custom_tasks: Array.isArray(row.custom_tasks) ? (row.custom_tasks as CustomTask[]) : [],
    custom_tracks: Array.isArray(row.custom_tracks) ? (row.custom_tracks as CustomTrack[]) : [],
    track_meta: row.track_meta && typeof row.track_meta === 'object' && !Array.isArray(row.track_meta) ? (row.track_meta as Record<string, TrackMeta>) : {},
  };
}

const NEW_COLUMNS = ['custom_tasks', 'custom_tracks', 'track_meta', 'link'] as const;

function isMissingColumn(error: { code?: string; message: string }): boolean {
  return ['42703', 'PGRST204'].includes(error.code ?? '') && /custom_tasks|custom_tracks|track_meta|link/.test(error.message);
}

/** Upsert; nếu chưa chạy migration 007 và các cột mới đều rỗng thì lưu lại không kèm các cột đó. */
async function upsertCompat(table: string, row: Record<string, unknown>, onConflict: string): Promise<void> {
  const { error } = await supabase.from(table).upsert(row, { onConflict });
  if (!error) return;
  const empty = (v: unknown) =>
    v === null || v === undefined || (Array.isArray(v) ? v.length === 0 : typeof v === 'object' && Object.keys(v as object).length === 0);
  if (isMissingColumn(error) && NEW_COLUMNS.every((k) => !(k in row) || empty(row[k]))) {
    const legacy = { ...row };
    for (const k of NEW_COLUMNS) delete legacy[k];
    const retry = await supabase.from(table).upsert(legacy, { onConflict });
    if (!retry.error) return;
    throw retry.error;
  }
  throw error;
}

export async function saveStudySettings(language: Language, settings: StudySettings): Promise<void> {
  await upsertCompat('study_plan_settings', { id: settingsId(language), ...settings, updated_at: new Date().toISOString() }, 'id');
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
    link: (r.link as string | null) ?? null,
  }));
}

export async function saveTaskProgress(progress: TaskProgress): Promise<void> {
  await upsertCompat('study_task_progress', { ...progress, updated_at: new Date().toISOString() }, 'task_key');
}
