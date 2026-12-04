// ============================================================================
// Cấu hình ngôn ngữ học: tiếng Đức (de) và tiếng Nhật (ja)
// ============================================================================

export type Language = 'de' | 'ja';

export interface LanguageConfig {
  code: Language;
  /** Tên hiển thị */
  name: string;
  /** Tên bản địa hiển thị phụ trên màn hình chọn */
  nativeName: string;
  flag: string;
  /** Ngôn ngữ phụ đề YouTube ưu tiên */
  ccLang: string;
  /** Nhãn cho loại 'modalpartikel' (Đức: Modalpartikel, Nhật: trợ từ cuối câu) */
  particleLabel: string;
  /** Chữ mờ ví dụ trong form thêm từ thủ công */
  termPlaceholder: string;
  /** Tiêu đề tab trình duyệt */
  appTitle: string;
}

export const LANGUAGES: Record<Language, LanguageConfig> = {
  de: {
    code: 'de',
    name: 'Tiếng Đức',
    nativeName: 'Deutsch',
    flag: '🇩🇪',
    ccLang: 'de',
    particleLabel: 'Modalpartikel',
    termPlaceholder: 'Từ / cụm từ (vd. die Entscheidung, -en)',
    appTitle: 'Học tiếng Đức qua YouTube',
  },
  ja: {
    code: 'ja',
    name: 'Tiếng Nhật',
    nativeName: '日本語',
    flag: '🇯🇵',
    ccLang: 'ja',
    particleLabel: 'Trợ từ',
    termPlaceholder: 'Từ / cụm từ (vd. 決断（けつだん）)',
    appTitle: 'Học tiếng Nhật qua YouTube',
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = [LANGUAGES.de, LANGUAGES.ja];

export function isLanguage(v: unknown): v is Language {
  return v === 'de' || v === 'ja';
}
