import { supabase } from './supabase';
import type { PromptTemplate } from '../types';
import type { Language } from './languages';
import {
  DEFAULT_PROMPT_CONTENT,
  DEFAULT_PROMPT_DESCRIPTION,
  DEFAULT_PROMPT_JA_CONTENT,
  DEFAULT_PROMPT_JA_TITLE,
  DEFAULT_PROMPT_TITLE,
} from './defaultPrompt';

export interface PromptInput {
  title: string;
  description: string | null;
  content: string;
}

const DEFAULTS: Record<Language, { title: string; description: string | null; content: string }> = {
  de: { title: DEFAULT_PROMPT_TITLE, description: DEFAULT_PROMPT_DESCRIPTION, content: DEFAULT_PROMPT_CONTENT },
  ja: { title: DEFAULT_PROMPT_JA_TITLE, description: null, content: DEFAULT_PROMPT_JA_CONTENT },
};

async function listPrompts(language: Language): Promise<PromptTemplate[]> {
  const { data, error } = await supabase
    .from('prompt_templates')
    .select('*')
    .eq('language', language)
    .order('is_default', { ascending: false })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as PromptTemplate[];
}

/** Prompt của 1 ngôn ngữ. Nếu chưa có cái nào, tự nạp prompt mặc định của ngôn ngữ đó. */
export async function fetchPrompts(language: Language): Promise<PromptTemplate[]> {
  const prompts = await listPrompts(language);
  if (prompts.length > 0) return prompts;

  const { error } = await supabase
    .from('prompt_templates')
    .insert({ ...DEFAULTS[language], is_default: true, language });
  if (error) throw error;
  return listPrompts(language);
}

export async function createPrompt(input: PromptInput, language: Language): Promise<PromptTemplate> {
  const { data, error } = await supabase
    .from('prompt_templates')
    .insert({ ...input, language })
    .select('*')
    .single();
  if (error) throw error;
  return data as PromptTemplate;
}

export async function updatePrompt(id: string, input: PromptInput): Promise<PromptTemplate> {
  const { data, error } = await supabase
    .from('prompt_templates')
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as PromptTemplate;
}

export async function deletePrompt(id: string): Promise<void> {
  const { error } = await supabase.from('prompt_templates').delete().eq('id', id);
  if (error) throw error;
}
