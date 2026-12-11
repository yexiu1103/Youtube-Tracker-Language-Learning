import { useEffect, useState } from 'react';
import { insertCard } from '../../lib/cardsApi';
import { describeError } from '../../lib/supabase';
import type { ScheduledTask } from '../../lib/studyPlan';
import type { CardType } from '../../types';
import type { Language } from '../../lib/languages';
import Modal from '../Modal';
import { useToast } from '../Toast';
import FilterChips from '../watch/FilterChips';

interface StudyCardDialogProps {
  language: Language;
  /** Bài đang lưu thẻ (null = đóng) */
  task: ScheduledTask | null;
  /** Ghi chú lỗi sai đã có của bài, dùng để điền sẵn */
  note: string | null;
  onClose: () => void;
}

type Kind = 'mistake' | 'vocab' | 'grammar';

const KIND_DE: Record<Kind, { type: CardType; front: string; frontHint: string; meaning: string; explain: string }> = {
  mistake: { type: 'syntax', front: 'Câu sai / câu hỏi', frontHint: 'VD: Gestern ich bin ins Kino gegangen', meaning: 'Đáp án đúng', explain: 'Giải thích' },
  vocab: { type: 'vocab', front: 'Từ vựng', frontHint: 'VD: die Entscheidung, -en', meaning: 'Nghĩa tiếng Việt', explain: 'Ghi chú thêm' },
  grammar: { type: 'grammar', front: 'Lý thuyết', frontHint: 'VD: Konjunktiv II', meaning: 'Nghĩa tiếng Việt', explain: 'Cách dùng, sắc thái' },
};

const KIND: Record<Kind, { type: CardType; front: string; frontHint: string; meaning: string; explain: string }> = {
  mistake: { type: 'syntax', front: 'Câu sai / câu hỏi', frontHint: 'VD: 昨日は学校へ行きます', meaning: 'Đáp án đúng', explain: 'Giải thích' },
  vocab: { type: 'vocab', front: 'Từ vựng', frontHint: 'VD: 決める（きめる）', meaning: 'Nghĩa tiếng Việt', explain: 'Ghi chú thêm' },
  grammar: { type: 'grammar', front: 'Lý thuyết', frontHint: 'VD: 〜てしまう', meaning: 'Nghĩa tiếng Việt', explain: 'Cách dùng, sắc thái' },
};

const inputCls = 'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';
const labelCls = 'mb-1 block text-xs font-medium text-stone-600';
const orNull = (s: string) => (s.trim() ? s.trim() : null);

/** Lưu lỗi sai / từ vựng / lý thuyết của 1 bài trong lịch học thành thẻ ôn tập (mục Ghi chú → nhóm "Lịch học"). */
export default function StudyCardDialog({ language, task, note, onClose }: StudyCardDialogProps) {
  const toast = useToast();
  const [kind, setKind] = useState<Kind>('mistake');
  const [front, setFront] = useState('');
  const [meaning, setMeaning] = useState('');
  const [explain, setExplain] = useState('');
  const [example, setExample] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!task) return;
    setKind('mistake');
    setFront('');
    setMeaning('');
    setExplain(note ?? '');
    setExample('');
  }, [task, note]);

  if (!task) return null;
  const cfg = (language === 'de' ? KIND_DE : KIND)[kind];
  const source = `${task.track.name} – ${task.label}`;

  const save = async (keepOpen: boolean) => {
    if (!front.trim()) {
      toast.error(`Hãy nhập ${cfg.front.toLowerCase()}`);
      return;
    }
    setSaving(true);
    try {
      await insertCard(
        {
          video_id: null,
          term: front.trim(),
          target_in_sentence: null,
          card_type: cfg.type,
          meaning_en: null,
          meaning_vi: orNull(meaning),
          explanation_vi: orNull(explain),
          nuance: null,
          note: `Nguồn: ${source}`,
          context_sentence: example.trim() || source,
        },
        language,
      );
      toast.success('Đã lưu vào Ghi chú để ôn tập');
      if (keepOpen) {
        setFront('');
        setMeaning('');
        setExplain('');
        setExample('');
      } else onClose();
    } catch (err) {
      toast.error(describeError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open title="Lưu thẻ ôn tập" onClose={onClose} locked={saving}>
      <div className="space-y-3">
        <p className="text-xs text-stone-500">{source}</p>
        <FilterChips<Kind>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'mistake', label: 'Lỗi sai' },
            { value: 'vocab', label: 'Từ vựng' },
            { value: 'grammar', label: 'Lý thuyết' },
          ]}
        />
        <div>
          <label className={labelCls} htmlFor="sc-front">{cfg.front} (mặt trước thẻ)</label>
          <input id="sc-front" value={front} onChange={(e) => setFront(e.target.value)} placeholder={cfg.frontHint} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="sc-meaning">{cfg.meaning}</label>
          <input id="sc-meaning" value={meaning} onChange={(e) => setMeaning(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="sc-explain">{cfg.explain}</label>
          <textarea id="sc-explain" rows={3} value={explain} onChange={(e) => setExplain(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="sc-example">Câu ví dụ (không bắt buộc)</label>
          <input id="sc-example" value={example} onChange={(e) => setExample(e.target.value)} className={inputCls} />
        </div>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(true)}
            className="flex-1 rounded-xl py-2.5 text-sm font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
          >
            Lưu & thêm thẻ khác
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(false)}
            className="flex-1 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Lưu
          </button>
        </div>
      </div>
    </Modal>
  );
}
