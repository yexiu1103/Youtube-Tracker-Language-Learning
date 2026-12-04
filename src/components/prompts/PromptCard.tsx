import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, Pencil, Trash2 } from 'lucide-react';
import type { PromptTemplate } from '../../types';
import { copyText } from '../../lib/clipboard';
import { useToast } from '../Toast';

interface PromptCardProps {
  prompt: PromptTemplate;
  onEdit: (prompt: PromptTemplate) => void;
  onDelete: (prompt: PromptTemplate) => void;
}

export default function PromptCard({ prompt, onEdit, onDelete }: PromptCardProps) {
  const toast = useToast();
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const handleCopy = async () => {
    const ok = await copyText(prompt.content);
    if (!ok) {
      toast.error('Không copy được. Hãy mở rộng prompt, bôi đen và copy thủ công.');
      setExpanded(true);
      return;
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 2000);
  };

  const lineCount = prompt.content.split('\n').length;

  return (
    <li className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/70">
      <div className="p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold leading-snug text-stone-900">{prompt.title}</h2>
            {prompt.description && <p className="mt-1 text-sm text-stone-500">{prompt.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => onDelete(prompt)}
            className="shrink-0 rounded-full p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
            aria-label={`Xóa prompt ${prompt.title}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold shadow-sm transition-colors active:scale-[0.99] ${
              copied ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
            aria-live="polite"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Đã copy!' : 'Copy Prompt'}
          </button>
          <button
            type="button"
            onClick={() => onEdit(prompt)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50"
            aria-label={`Sửa prompt ${prompt.title}`}
          >
            <Pencil className="h-4 w-4" />
            Sửa
          </button>
        </div>
      </div>

      <div className="border-t border-stone-100 bg-stone-50">
        <div className="relative">
          <pre
            className={`whitespace-pre-wrap break-words px-4 py-3 font-mono text-xs leading-relaxed text-stone-700 ${
              expanded ? 'max-h-[60vh] select-text overflow-y-auto' : 'max-h-28 overflow-hidden'
            }`}
          >
            {prompt.content}
          </pre>
          {!expanded && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-stone-50 to-transparent" />
          )}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-center gap-1 border-t border-stone-100 py-2 text-xs font-medium text-stone-500 hover:text-stone-800"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          {expanded ? 'Thu gọn' : `Xem toàn bộ (${lineCount} dòng)`}
        </button>
      </div>
    </li>
  );
}
