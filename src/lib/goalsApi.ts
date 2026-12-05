import { supabase } from './supabase';
import type { Language } from './languages';
import type { DailyGoal } from '../types';

/** Ngày chưa đặt mục tiêu riêng = 30 phút */
export const DEFAULT_DAILY_GOAL = 30;
export const MAX_DAILY_GOAL = 600;

/** Mục tiêu riêng từng ngày trong khoảng [from, to], map theo goal_date. */
export async function fetchGoalsBetween(from: string, to: string, language: Language): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from('daily_goals')
    .select('goal_date, goal_minutes')
    .eq('language', language)
    .gte('goal_date', from)
    .lte('goal_date', to);
  if (error) throw error;
  return new Map(((data ?? []) as Pick<DailyGoal, 'goal_date' | 'goal_minutes'>[]).map((g) => [g.goal_date, g.goal_minutes]));
}

/** Lưu mục tiêu cho đúng 1 ngày (không ảnh hưởng các ngày khác). */
export async function saveGoalForDate(date: string, minutes: number, language: Language): Promise<number> {
  const { data, error } = await supabase
    .from('daily_goals')
    .upsert(
      { language, goal_date: date, goal_minutes: minutes, updated_at: new Date().toISOString() },
      { onConflict: 'language,goal_date' },
    )
    .select('goal_minutes')
    .single();
  if (error) throw error;
  return (data as { goal_minutes: number }).goal_minutes;
}
