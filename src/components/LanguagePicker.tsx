import { LANGUAGE_LIST, type Language } from '../lib/languages';
import Flag from './Flag';

/** Màn hình chọn ngôn ngữ hiện mỗi lần mở website. */
export default function LanguagePicker({ onPick }: { onPick: (lang: Language) => void }) {
  return (
    <div className="flex min-h-screen flex-col supports-[height:100dvh]:min-h-[100dvh] items-center justify-center bg-stone-50 px-6 pb-safe pt-safe">
      <h1 className="text-center text-2xl font-bold tracking-tight text-stone-900">Hôm nay bé muốn học gì?</h1>
      <div className="mt-8 grid w-full max-w-sm gap-3">
        {LANGUAGE_LIST.map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => onPick(l.code)}
            className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-sm ring-1 ring-stone-200 transition hover:ring-emerald-400 active:scale-[0.99]"
          >
            <Flag language={l.code} className="h-8 w-12" />
            <span>
              <span className="block text-lg font-semibold text-stone-900">{l.name}</span>
              <span className="block text-sm text-stone-500">{l.nativeName}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
