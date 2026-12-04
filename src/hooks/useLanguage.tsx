import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isLanguage, LANGUAGES, type Language, type LanguageConfig } from '../lib/languages';

// sessionStorage: mỗi lần mở website (tab mới) đều hỏi lại; F5 trong cùng tab thì giữ lựa chọn
const STORAGE_KEY = 'study-language';

interface LanguageContextValue {
  /** null = chưa chọn (hiện màn hình chọn ngôn ngữ) */
  language: Language | null;
  setLanguage: (lang: Language) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readStored(): Language | null {
  try {
    const v = sessionStorage.getItem(STORAGE_KEY);
    return isLanguage(v) ? v : null;
  } catch {
    return null;
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language | null>(readStored);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      sessionStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // bỏ qua (chế độ riêng tư chặn storage)
    }
  }, []);

  useEffect(() => {
    document.title = language ? LANGUAGES[language].appTitle : 'Học ngoại ngữ qua YouTube';
    document.documentElement.lang = 'vi';
  }, [language]);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

function useLanguageContext(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage phải được dùng bên trong <LanguageProvider>');
  return ctx;
}

/** Ngôn ngữ đang học (chỉ dùng bên trong app sau khi đã chọn). */
export function useLanguage(): { language: Language; config: LanguageConfig; setLanguage: (l: Language) => void } {
  const { language, setLanguage } = useLanguageContext();
  const lang = language ?? 'de';
  return { language: lang, config: LANGUAGES[lang], setLanguage };
}

/** Dùng ở cấp App để biết đã chọn ngôn ngữ chưa. */
export function useLanguageChoice(): LanguageContextValue {
  return useLanguageContext();
}
