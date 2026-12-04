import type { Language } from '../lib/languages';

/** Cờ vẽ bằng SVG (Windows không hiển thị được emoji cờ 🇩🇪 🇯🇵). */
export default function Flag({ language, className = 'h-6 w-9' }: { language: Language; className?: string }) {
  if (language === 'de') {
    return (
      <svg viewBox="0 0 5 3" className={`shrink-0 overflow-hidden rounded-[3px] shadow-sm ring-1 ring-black/10 ${className}`} aria-hidden="true">
        <rect width="5" height="1" y="0" fill="#000000" />
        <rect width="5" height="1" y="1" fill="#DD0000" />
        <rect width="5" height="1" y="2" fill="#FFCE00" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 3 2" className={`shrink-0 overflow-hidden rounded-[3px] shadow-sm ring-1 ring-black/10 ${className}`} aria-hidden="true">
      <rect width="3" height="2" fill="#FFFFFF" />
      <circle cx="1.5" cy="1" r="0.6" fill="#BC002D" />
    </svg>
  );
}
