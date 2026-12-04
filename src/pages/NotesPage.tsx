import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dumbbell, NotebookPen } from 'lucide-react';
import { deleteCard, fetchAllCards, type CardWithVideo } from '../lib/cardsApi';
import type { SrsPatch } from '../lib/srs';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { useToast } from '../components/Toast';
import { useLanguage } from '../hooks/useLanguage';
import ConfirmDialog from '../components/ConfirmDialog';
import { ConfigWarning, ErrorState, LoadingState } from '../components/States';
import NoteLibrary, { groupCardsByVideo } from '../components/notes/NoteLibrary';
import PracticeRoom from '../components/notes/PracticeRoom';

type SubTab = 'library' | 'practice';

export default function NotesPage() {
  const toast = useToast();
  const { language } = useLanguage();
  const [params, setParams] = useSearchParams();
  const tab: SubTab = params.get('tab') === 'practice' ? 'practice' : 'library';

  const [cards, setCards] = useState<CardWithVideo[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CardWithVideo | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      setCards(await fetchAllCards(language));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [language]);

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => groupCardsByVideo(cards), [cards]);

  const handleCardUpdated = useCallback((id: string, patch: SrsPatch) => {
    setCards((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }, []);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteCard(pendingDelete.id);
      setCards((prev) => prev.filter((c) => c.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (err) {
      toast.error(`Không xóa được thẻ: ${describeError(err)}`);
    } finally {
      setDeleting(false);
    }
  };

  const tabBtn = (key: SubTab, label: string, Icon: typeof NotebookPen) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setParams(key === 'practice' ? { tab: 'practice' } : {}, { replace: true })}
      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
        tab === key ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'
      }`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );

  return (
    <div className="px-4 pt-6">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Ghi chú</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          {isSupabaseConfigured && !loading && !error
            ? `${cards.length} thẻ từ ${groups.length} video`
            : 'Ghi chú'}
        </p>
      </header>

      <div role="tablist" className="mb-4 flex gap-1 rounded-xl bg-stone-200/70 p-1">
        {tabBtn('library', 'Ghi chú', NotebookPen)}
        {tabBtn('practice', 'Luyện tập', Dumbbell)}
      </div>

      {!isSupabaseConfigured ? (
        <ConfigWarning />
      ) : loading ? (
        <LoadingState label="Đang tải thẻ đã lưu..." />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : tab === 'library' ? (
        <NoteLibrary groups={groups} onDelete={setPendingDelete} />
      ) : (
        <PracticeRoom cards={cards} groups={groups} onCardUpdated={handleCardUpdated} />
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Xóa thẻ?"
        message={pendingDelete ? `Thẻ “${pendingDelete.term}” và lịch sử ôn tập của nó sẽ bị xóa vĩnh viễn.` : ''}
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => !deleting && setPendingDelete(null)}
      />
    </div>
  );
}
