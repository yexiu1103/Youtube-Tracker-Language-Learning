import { useEffect, useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import type { PromptTemplate } from '../../types';
import type { PromptInput } from '../../lib/promptsApi';
import Modal from '../Modal';

interface PromptFormDialogProps {
  open: boolean;
  /** null = thêm mới */
  editing: PromptTemplate | null;
  saving: boolean;
  onSubmit: (input: PromptInput) => void;
  onClose: () => void;
}

const inputCls =
  'mt-1 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2.5 text-base outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 sm:text-sm';

export default function PromptFormDialog({ open, editing, saving, onSubmit, onClose }: PromptFormDialogProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? '');
    setDescription(editing?.description ?? '');
    setContent(editing?.content ?? '');
  }, [open, editing]);

  const valid = title.trim() !== '' && content.trim() !== '';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || saving) return;
    onSubmit({ title: title.trim(), description: description.trim() || null, content: content.replace(/\s+$/, '') });
  };

  return (
    <Modal open={open} title={editing ? 'Sửa prompt' : 'Thêm prompt mới'} onClose={onClose} locked={saving} size="lg">
      <form onSubmit={handleSubmit} className="space-y-3">
        <label className="block text-sm font-medium text-stone-700">
          Tiêu đề *
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} required autoFocus />
        </label>
        <label className="block text-sm font-medium text-stone-700">
          Mô tả ngắn
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputCls}
            placeholder="Prompt này dùng để làm gì?"
          />
        </label>
        <label className="block text-sm font-medium text-stone-700">
          Nội dung prompt *
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={14}
            spellCheck={false}
            className={`${inputCls} resize-y font-mono text-xs leading-relaxed sm:text-xs`}
            required
          />
        </label>
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 rounded-xl border border-stone-200 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={!valid || saving}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {editing ? 'Lưu thay đổi' : 'Thêm prompt'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
