import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import type { LessonSentence, LessonVocab, VocabType } from '../../types';
import { useLanguage } from '../../hooks/useLanguage';

interface ManualVocabFormProps {
  sentences: LessonSentence[];
  onSubmit: (item: LessonVocab) => Promise<boolean>;
  onCancel: () => void;
}

const NO_SENTENCE = -1;
const inputCls =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-base outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 sm:text-sm';

export default function ManualVocabForm({ sentences, onSubmit, onCancel }: ManualVocabFormProps) {
  const { config } = useLanguage();
  const [term, setTerm] = useState('');
  const [type, setType] = useState<VocabType>('vocab');
  const [meaningVi, setMeaningVi] = useState('');
  const [meaningEn, setMeaningEn] = useState('');
  const [sentenceIndex, setSentenceIndex] = useState<number>(NO_SENTENCE);
  const [customContext, setCustomContext] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!term.trim() || submitting) return;
    setSubmitting(true);
    const item: LessonVocab = {
      sentence_index: sentenceIndex,
      term: term.trim(),
      target_in_sentence: term.trim(),
      type,
      meaning_en: meaningEn.trim(),
      meaning_vi: meaningVi.trim(),
      manual: true,
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(sentenceIndex === NO_SENTENCE && customContext.trim() ? { context_sentence: customContext.trim() } : {}),
    };
    const ok = await onSubmit(item);
    setSubmitting(false);
    if (ok) onCancel();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-200">
      <p className="text-sm font-semibold text-stone-800">Thêm từ thủ công</p>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={config.termPlaceholder}
          className={inputCls}
          autoFocus
          required
        />
        <select value={type} onChange={(e) => setType(e.target.value as VocabType)} className={inputCls}>
          <option value="vocab">Từ vựng</option>
          <option value="phrase">Cụm từ</option>
          <option value="verb_prep">Động từ</option>
        </select>
      </div>
      <input value={meaningVi} onChange={(e) => setMeaningVi(e.target.value)} placeholder="Nghĩa tiếng Việt" className={inputCls} />
      <input value={meaningEn} onChange={(e) => setMeaningEn(e.target.value)} placeholder="Nghĩa tiếng Anh (tuỳ chọn)" className={inputCls} />
      <select
        value={sentenceIndex}
        onChange={(e) => setSentenceIndex(Number(e.target.value))}
        className={inputCls}
        aria-label="Câu gốc"
      >
        <option value={NO_SENTENCE}>— Tự nhập câu gốc —</option>
        {sentences.map((s) => (
          <option key={s.index} value={s.index}>
            {s.index + 1}. {s.de.length > 70 ? `${s.de.slice(0, 70)}…` : s.de}
          </option>
        ))}
      </select>
      {sentenceIndex === NO_SENTENCE && (
        <textarea
          value={customContext}
          onChange={(e) => setCustomContext(e.target.value)}
          placeholder="Câu gốc chứa từ này (tuỳ chọn)"
          rows={2}
          className={inputCls}
        />
      )}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú (tuỳ chọn)" className={inputCls} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="flex-1 rounded-lg border border-stone-300 bg-white py-2 text-sm font-medium text-stone-700 hover:bg-stone-100"
        >
          Hủy
        </button>
        <button
          type="submit"
          disabled={!term.trim() || submitting}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Thêm & ★ Lưu
        </button>
      </div>
    </form>
  );
}
