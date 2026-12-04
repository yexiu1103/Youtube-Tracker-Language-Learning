import { supabase } from './supabase';
import type { UserSettings } from '../types';
import type { Language } from './languages';

export const DEFAULT_GOAL_MINUTES = 30;

/** Tên cột mục tiêu phút/ngày theo ngôn ngữ */
const GOAL_COLUMN: Record<Language, 'daily_goal_minutes' | 'daily_goal_minutes_ja'> = {
  de: 'daily_goal_minutes',
  ja: 'daily_goal_minutes_ja',
};

async function fetchSettingsRow(): Promise<UserSettings> {
  const { data, error } = await supabase.from('user_settings').select('*').eq('id', 1).maybeSingle();
  if (error) throw error;
  if (data) return data as UserSettings;

  const { data: created, error: insertErr } = await supabase
    .from('user_settings')
    .upsert({ id: 1, daily_goal_minutes: DEFAULT_GOAL_MINUTES })
    .select('*')
    .single();
  if (insertErr) throw insertErr;
  return created as UserSettings;
}

/** Mục tiêu phút/ngày của 1 ngôn ngữ. */
export async function fetchDailyGoal(language: Language): Promise<number> {
  const row = await fetchSettingsRow();
  return row[GOAL_COLUMN[language]] ?? DEFAULT_GOAL_MINUTES;
}

export async function saveDailyGoal(minutes: number, language: Language): Promise<number> {
  const column = GOAL_COLUMN[language];
  const { data, error } = await supabase
    .from('user_settings')
    .upsert({ id: 1, [column]: minutes })
    .select('*')
    .single();
  if (error) throw error;
  return (data as UserSettings)[column];
}
