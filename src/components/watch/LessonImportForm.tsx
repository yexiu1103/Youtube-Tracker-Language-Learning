import { useState } from 'react';
import { CircleAlert, CircleCheck, ClipboardPaste, FileJson, Loader2, ScanSearch } from 'lucide-react';
import type { LessonPayload, VideoLesson } from '../../types';
import { appendLesson, lessonStats, parseLessonJson, type LessonParseResult } from '../../lib/jsonParser';
import { saveLesson } from '../../lib/lessonApi';
import { describeError } from '../../lib/supabase';
import { useToast } from '../Toast';
import { useLanguage } from '../../hooks/useLanguage';

interface LessonImportFormProps {
  videoId: string;
  existing: LessonPayload | null;
  onSaved: (lesson: VideoLesson) => void;
  onCancel?: () => void;
}

type SaveMode = 'overwrite' | 'append';

export default function LessonImportForm({ videoId, existing, onSaved, onCancel }: LessonImportFormProps) {
  const toast = useToast();
  const { config } = useLanguage();
  const statsLine = (p: LessonPayload): string => {
    const s = lessonStats(p);
    return `${s.sentences} câu · ${s.vocab} từ vựng · ${s.grammar} ngữ pháp/${config.particleLabel}`;
  };
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<LessonParseResult | null>(null);
  const [saving, setSaving] = useState<SaveMode | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const hasExisting = Boolean(existing && existing.sentences.length > 0);

  const runPreview = (): LessonParseResult => {
    const result = parseLessonJson(text);
    setPreview(result);
    return result;
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setText(clip);
        setPreview(null);
        setConfirmOverwrite(false);
      }
    } catch {
      toast.info('Trình duyệt không đọc được clipboard. Hãy nhấn giữ vào ô nhập và chọn Dán.');
    }
  };

  const handleSave = async (mode: SaveMode) => {
    const result = runPreview();
    if (!result.ok) return;
    if (mode === 'overwrite' && hasExisting && !confirmOverwrite) {
      setConfirmOverwrite(true);
      return;
    }
    setSaving(mode);
    try {
      const payload =
        mode === 'append' && existing ? appendLesson(existing, result.payload).merged : result.payload;
      const saved = await saveLesson(videoId, payload);
      setText('');
      setPreview(null);
      setConfirmOverwrite(false);
      onSaved(saved);
    } catch (err) {
      toast.error(`Lưu bài học thất bại: ${describeError(err)}`);
    } finally {
      setSaving(null);
    }
  };

  /** Nạp JSON bài học đang lưu vào ô nhập để sửa trực tiếp hoặc thay bằng bản mới */
  const loadCurrent = () => {
    if (!existing) return;
    const json = JSON.stringify(
      {
        sentences: existing.sentences,
        vocabulary: existing.vocabulary,
        grammar_and_particles: existing.grammar_and_particles,
      },
      null,
      2,
    );
    setText(json);
    setPreview(null);
    setConfirmOverwrite(false);
  };

  const busy = saving !== null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        {hasExisting && (
          <button
            type="button"
            onClick={loadCurrent}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
          >
            <FileJson className="h-3.5 w-3.5" />
            Sửa JSON hiện tại
          </button>
        )}
        <button
          type="button"
          onClick={() => void handlePaste()}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
        >
          <ClipboardPaste className="h-3.5 w-3.5" />
          Dán từ clipboard
        </button>
      </div>

      <textarea
        id="lesson-json"
        aria-label="JSON bài học"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setPreview(null);
          setConfirmOverwrite(false);
        }}
        disabled={busy}
        rows={10}
        spellCheck={false}
        placeholder={'```json\n{\n  "sentences": [...],\n  "vocabulary": [...],\n  "grammar_and_particles": [...]\n}\n```'}
        className="w-full resize-y rounded-xl border border-stone-300 bg-stone-50 p-3 font-mono text-xs leading-relaxed outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
      />

      {preview &&
        (preview.ok ? (
          <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
            <p className="flex items-start gap-1.5 font-medium">
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" />
              Hợp lệ: {statsLine(preview.payload)}
            </p>
            {hasExisting && existing && (
              <p className="mt-1 pl-5 text-xs text-emerald-800">
                Hiện có: {statsLine(existing)}. Nếu nối tiếp, tổng sẽ là{' '}
                {statsLine(appendLesson(existing, preview.payload).merged)}.
              </p>
            )}
            {preview.warnings.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-9 text-xs text-amber-800">
                {preview.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">
            <p className="flex items-start gap-1.5">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="whitespace-pre-line break-words">{preview.error}</span>
            </p>
          </div>
        ))}

      {confirmOverwrite && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Cập nhật sẽ thay toàn bộ bài học hiện có ({existing ? statsLine(existing) : ''}) bằng JSON trong ô. Bấm{' '}
          <strong>“Xác nhận cập nhật”</strong> để lưu.
        </p>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={runPreview}
          disabled={!text.trim() || busy}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
        >
          <ScanSearch className="h-4 w-4" />
          Kiểm tra (Preview)
        </button>

        {hasExisting && (
          <button
            type="button"
            onClick={() => void handleSave('append')}
            disabled={!text.trim() || busy}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {saving === 'append' && <Loader2 className="h-4 w-4 animate-spin" />}
            Thêm nối tiếp
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleSave('overwrite')}
          disabled={!text.trim() || busy}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-semibold disabled:opacity-50 ${
            hasExisting
              ? confirmOverwrite
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
              : 'bg-emerald-700 text-white hover:bg-emerald-800'
          }`}
        >
          {saving === 'overwrite' && <Loader2 className="h-4 w-4 animate-spin" />}
          {hasExisting ? (confirmOverwrite ? 'Xác nhận cập nhật' : 'Cập nhật') : 'Lưu bài học'}
        </button>
      </div>

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="w-full py-2 text-sm text-stone-500 hover:text-stone-700 disabled:opacity-50"
        >
          Đóng
        </button>
      )}
    </div>
  );
}
