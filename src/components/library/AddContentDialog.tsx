import { useEffect, useState, type FormEvent } from 'react';
import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react';
import Modal from '../Modal';
import { addPlaylist, addSingleVideo } from '../../lib/libraryApi';
import { parsePlaylistId, parseVideoId } from '../../lib/youtubeApi';
import { describeError } from '../../lib/supabase';
import { useLanguage } from '../../hooks/useLanguage';

export type AddMode = 'playlist' | 'video';

interface AddContentDialogProps {
  mode: AddMode | null;
  onClose: () => void;
  onAdded: () => void;
}

const COPY: Record<AddMode, { title: string; label: string; placeholder: string; submit: string }> = {
  playlist: {
    title: 'Thêm Playlist',
    label: 'Link hoặc ID Playlist YouTube',
    placeholder: 'https://www.youtube.com/playlist?list=PL...',
    submit: 'Thêm Playlist',
  },
  video: {
    title: 'Thêm Video',
    label: 'Link hoặc ID Video YouTube',
    placeholder: 'https://youtu.be/... hoặc dQw4w9WgXcQ',
    submit: 'Thêm Video',
  },
};

export default function AddContentDialog({ mode, onClose, onAdded }: AddContentDialogProps) {
  const { language } = useLanguage();
  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode) {
      setInput('');
      setError(null);
    }
  }, [mode]);

  if (!mode) return null;
  const copy = COPY[mode];
  const parsedId = input.trim() ? (mode === 'playlist' ? parsePlaylistId(input) : parseVideoId(input)) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!parsedId || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'playlist') await addPlaylist(input, language);
      else await addSingleVideo(input, language);
      onAdded();
      onClose();
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open title={copy.title} onClose={onClose} locked={submitting}>
      <form onSubmit={handleSubmit}>
        <label htmlFor="yt-input" className="text-sm font-medium text-stone-700">
          {copy.label}
        </label>
        <input
          id="yt-input"
          type="text"
          inputMode="url"
          autoComplete="off"
          autoFocus
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError(null);
          }}
          placeholder={copy.placeholder}
          disabled={submitting}
          className="mt-2 w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-3 text-base outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-60"
        />

        <div className="mt-2 min-h-5 text-xs">
          {input.trim() &&
            (parsedId ? (
              <p className="flex items-center gap-1 text-emerald-700">
                <CircleCheck className="h-3.5 w-3.5" />
                Nhận diện {mode === 'playlist' ? 'Playlist' : 'Video'} ID: <code className="font-mono">{parsedId}</code>
              </p>
            ) : (
              <p className="flex items-center gap-1 text-amber-700">
                <CircleAlert className="h-3.5 w-3.5" />
                Chưa nhận diện được {mode === 'playlist' ? 'Playlist' : 'Video'} ID từ nội dung này.
              </p>
            ))}
        </div>

        {mode === 'playlist' && submitting && <p className="mt-1 text-xs text-stone-500">Loading...</p>}

        {error && (
          <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={!parsedId || submitting}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? 'Đang lấy dữ liệu từ YouTube...' : copy.submit}
        </button>
      </form>
    </Modal>
  );
}
