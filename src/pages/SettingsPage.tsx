import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, MessageSquareText, Plus } from 'lucide-react';
import type { PromptTemplate } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { createPrompt, deletePrompt, fetchPrompts, updatePrompt, type PromptInput } from '../lib/promptsApi';
import { LANGUAGE_LIST, type Language } from '../lib/languages';
import { useLanguage } from '../hooks/useLanguage';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import { ConfigWarning, EmptyState, ErrorState, LoadingState } from '../components/States';
import PromptCard from '../components/prompts/PromptCard';
import PromptFormDialog from '../components/prompts/PromptFormDialog';
import Flag from '../components/Flag';

export default function SettingsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();

  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PromptTemplate | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PromptTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      setPrompts(await fetchPrompts(language));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Đổi ngôn ngữ: Thư viện, Timelog, Ghi chú và Prompt chuyển sang dữ liệu của ngôn ngữ mới */
  const switchLanguage = (lang: Language) => {
    if (lang === language) return;
    setLanguage(lang);
    navigate('/settings', { replace: true });
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p: PromptTemplate) => {
    setEditing(p);
    setFormOpen(true);
  };

  const handleSubmit = async (input: PromptInput) => {
    setSaving(true);
    try {
      if (editing) {
        const updated = await updatePrompt(editing.id, input);
        setPrompts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      } else {
        const created = await createPrompt(input, language);
        setPrompts((prev) => [...prev, created]);
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(`Không lưu được prompt: ${describeError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deletePrompt(pendingDelete.id);
      setPrompts((prev) => prev.filter((p) => p.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (err) {
      toast.error(`Không xóa được prompt: ${describeError(err)}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="px-4 pt-6">
      <h1 className="mb-5 text-2xl font-bold tracking-tight text-stone-900">Cài đặt</h1>

      {/* ===== Ngôn ngữ ===== */}
      <section className="mb-8">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Ngôn ngữ</h2>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ngôn ngữ đang học">
          {LANGUAGE_LIST.map((l) => {
            const active = l.code === language;
            return (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => switchLanguage(l.code)}
                className={`relative flex items-center gap-3 rounded-2xl p-4 text-left transition ${
                  active
                    ? 'bg-emerald-50 ring-2 ring-emerald-600'
                    : 'bg-white shadow-sm ring-1 ring-stone-200 hover:ring-emerald-300'
                }`}
              >
                <Flag language={l.code} className="h-7 w-10" />
                <span className="min-w-0">
                  <span className="block font-semibold text-stone-900">{l.name}</span>
                  <span className="block text-xs text-stone-500">{l.nativeName}</span>
                </span>
                {active && <Check className="absolute right-3 top-3 h-4 w-4 text-emerald-700" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* ===== Prompt ===== */}
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Prompt</h2>
          {isSupabaseConfigured && !loading && !error && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
              Thêm Prompt mới
            </button>
          )}
        </div>

        {!isSupabaseConfigured ? (
          <ConfigWarning />
        ) : loading ? (
          <LoadingState label="Đang tải prompt..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : prompts.length === 0 ? (
          <EmptyState icon={MessageSquareText} title="Chưa có prompt nào" description="Bấm “Thêm Prompt mới” để tạo." />
        ) : (
          <ul className="space-y-4">
            {prompts.map((p) => (
              <PromptCard key={p.id} prompt={p} onEdit={openEdit} onDelete={setPendingDelete} />
            ))}
          </ul>
        )}
      </section>

      <PromptFormDialog
        open={formOpen}
        editing={editing}
        saving={saving}
        onSubmit={(input) => void handleSubmit(input)}
        onClose={() => !saving && setFormOpen(false)}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Xóa prompt?"
        message={
          pendingDelete
            ? `Prompt “${pendingDelete.title}” sẽ bị xóa vĩnh viễn.${
                pendingDelete.is_default ? ' Nếu xóa hết, prompt mặc định sẽ được nạp lại tự động.' : ''
              }`
            : ''
        }
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => !deleting && setPendingDelete(null)}
      />
    </div>
  );
}
