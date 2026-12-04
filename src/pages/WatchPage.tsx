import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookOpenText, ChevronLeft, CloudOff, FileJson, Languages, Sparkles, VideoOff } from 'lucide-react';
import type { LessonGrammar, LessonSentence, LessonVocab, Video, VideoLesson } from '../types';
import { describeError, isSupabaseConfigured } from '../lib/supabase';
import { fetchVideoById } from '../lib/libraryApi';
import { fetchLesson, saveLesson } from '../lib/lessonApi';
import { vocabToCard } from '../lib/cardsApi';
import { formatDuration, progressPercent } from '../lib/format';
import { formatClock } from '../lib/date';
import { useWatchTracker } from '../hooks/useWatchTracker';
import { useSavedCards } from '../hooks/useSavedCards';
import { useToast } from '../components/Toast';
import { useLanguage } from '../hooks/useLanguage';
import { LANGUAGES } from '../lib/languages';
import Modal from '../components/Modal';
import ProgressBar from '../components/ProgressBar';
import { ConfigWarning, EmptyState, ErrorState, LoadingState } from '../components/States';
import YouTubePlayer from '../components/watch/YouTubePlayer';
import LessonImportForm from '../components/watch/LessonImportForm';
import TranscriptTab from '../components/watch/TranscriptTab';
import VocabTab from '../components/watch/VocabTab';
import GrammarTab from '../components/watch/GrammarTab';

type TabKey = 'transcript' | 'vocab' | 'grammar';
const TABS: { key: TabKey; label: string; icon: typeof BookOpenText }[] = [
  { key: 'transcript', label: 'Transcript', icon: BookOpenText },
  { key: 'vocab', label: 'Từ vựng', icon: Languages },
  { key: 'grammar', label: 'Ngữ pháp', icon: Sparkles },
];

/** Chiều cao vùng học = toàn màn hình trừ Footer (4rem) và safe-area iOS */
// Dự phòng bằng vh cho trình duyệt chưa hỗ trợ dvh (Safari iOS < 15.4, Chrome cũ, trình duyệt trong Zalo/Messenger…);
// thiếu dự phòng này thì chiều cao bị bỏ trống và khung transcript co về 0px.
const PAGE_HEIGHT =
  'h-[calc(100vh_-_4rem_-_env(safe-area-inset-bottom))] supports-[height:100dvh]:h-[calc(100dvh_-_4rem_-_env(safe-area-inset-bottom))]';

function groupBySentence<T extends { sentence_index: number }>(items: T[]): Map<number, T[]> {
  const map = new Map<number, T[]>();
  for (const item of items) {
    const list = map.get(item.sentence_index);
    if (list) list.push(item);
    else map.set(item.sentence_index, [item]);
  }
  return map;
}

/** Remount toàn bộ trang khi đổi video để bộ đếm giờ lưu xong phần của video cũ. */
export default function WatchRoute() {
  const { videoId = '' } = useParams();
  return <WatchPage key={videoId} videoId={videoId} />;
}

function WatchPage({ videoId }: { videoId: string }) {
  const toast = useToast();

  const [video, setVideo] = useState<Video | null>(null);
  const [lesson, setLesson] = useState<VideoLesson | null>(null);
  const [startSeconds, setStartSeconds] = useState(0);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('transcript');
  const [highlighted, setHighlighted] = useState<number | null>(null);

  const { language: currentLanguage } = useLanguage();
  // Thẻ và phụ đề theo ngôn ngữ của chính video (phòng khi mở link video của ngôn ngữ kia)
  const videoLanguage = video?.language ?? currentLanguage;
  const cards = useSavedCards(video?.id ?? null, videoLanguage);
  const tracker = useWatchTracker(video, (patch) => setVideo((v) => (v ? { ...v, ...patch } : v)));

  // ---------- Tải dữ liệu ----------
  const load = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    setError(null);
    try {
      const [v, l] = await Promise.all([fetchVideoById(videoId), fetchLesson(videoId)]);
      setVideo(v);
      setLesson(l);
      if (v) {
        // Tua tới vị trí dừng lần trước, trừ khi đã gần hết video
        const nearEnd = v.duration_sec > 0 && v.last_position_sec >= v.duration_sec - 10;
        setStartSeconds(nearEnd ? 0 : v.last_position_sec);
      }
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [videoId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Câu đang đánh dấu: nhớ theo từng video trên thiết bị
  useEffect(() => {
    const raw = localStorage.getItem(`highlight:${videoId}`);
    setHighlighted(raw !== null && raw !== '' ? Number(raw) : null);
  }, [videoId]);

  const handleHighlight = (index: number | null) => {
    setHighlighted(index);
    if (index === null) localStorage.removeItem(`highlight:${videoId}`);
    else localStorage.setItem(`highlight:${videoId}`, String(index));
  };

  // ---------- Giữ vị trí cuộn từng tab (tab ẩn bằng CSS hidden) ----------
  const panelRefs = useRef<Record<TabKey, HTMLDivElement | null>>({ transcript: null, vocab: null, grammar: null });
  const scrollPos = useRef<Record<TabKey, number>>({ transcript: 0, vocab: 0, grammar: 0 });
  useLayoutEffect(() => {
    const el = panelRefs.current[activeTab];
    if (el && el.scrollTop !== scrollPos.current[activeTab]) el.scrollTop = scrollPos.current[activeTab];
  }, [activeTab]);

  // ---------- Dữ liệu bài học dẫn xuất ----------
  const sentenceMap = useMemo(
    () => new Map<number, LessonSentence>((lesson?.sentences ?? []).map((s) => [s.index, s])),
    [lesson],
  );
  const vocabBySentence = useMemo(() => groupBySentence(lesson?.vocabulary ?? []), [lesson]);
  const grammarBySentence = useMemo(() => groupBySentence(lesson?.grammar_and_particles ?? []), [lesson]);

  const vocabContext = useCallback(
    (v: LessonVocab) => sentenceMap.get(v.sentence_index)?.de ?? v.context_sentence ?? '',
    [sentenceMap],
  );
  const grammarContext = useCallback(
    (g: LessonGrammar) => sentenceMap.get(g.sentence_index)?.de ?? '',
    [sentenceMap],
  );

  const handleAddManual = async (item: LessonVocab): Promise<boolean> => {
    if (!lesson || !video) return false;
    try {
      const saved = await saveLesson(video.id, { ...lesson, vocabulary: [...lesson.vocabulary, item] });
      setLesson(saved);
      await cards.save(vocabToCard(video.id, item, vocabContext(item)));
      return true;
    } catch (err) {
      toast.error(`Không thêm được từ: ${describeError(err)}`);
      return false;
    }
  };

  const handleLessonSaved = (saved: VideoLesson) => {
    setLesson(saved);
    setImportOpen(false);
  };

  // ---------- Trạng thái tải ----------
  if (!isSupabaseConfigured || loading || error || !video) {
    return (
      <div className="px-4 pt-4">
        <Link
          to="/"
          className="-ml-2 mb-3 inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-stone-100"
        >
          <ChevronLeft className="h-4 w-4" />
          Thư viện
        </Link>
        {!isSupabaseConfigured ? (
          <ConfigWarning />
        ) : loading ? (
          <LoadingState label="Đang tải video..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : (
          <EmptyState icon={VideoOff} title="Không tìm thấy video" description="Video có thể đã bị xóa." />
        )}
      </div>
    );
  }

  const backTo = video.playlist_id ? `/playlist/${video.playlist_id}` : '/';
  const percent = progressPercent(video.watched_sec, video.duration_sec);
  const tabCounts: Record<TabKey, number> = {
    transcript: lesson?.sentences.length ?? 0,
    vocab: lesson?.vocabulary.length ?? 0,
    grammar: lesson?.grammar_and_particles.length ?? 0,
  };

  return (
    <div
      className={`flex flex-col ${PAGE_HEIGHT} lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-4 lg:p-4`}
    >
      {/* ===== Cột trái: Player + trạng thái ===== */}
      <div className="sticky top-0 z-20 shrink-0 bg-stone-50 lg:static lg:min-h-0 lg:overflow-y-auto">
        <div className="flex justify-center bg-black lg:overflow-hidden lg:rounded-2xl lg:shadow-sm">
          {/* Giới hạn video ~40% chiều cao màn hình (ngoài desktop 2 cột) để luôn chừa chỗ cho 3 tab
              — tránh trường hợp cửa sổ rộng nhưng thấp làm khung transcript cao 0px */}
          <div className="w-full max-lg:max-w-[calc(40vh*16/9)] max-lg:supports-[height:100dvh]:max-w-[calc(40dvh*16/9)]">
            <YouTubePlayer
              youtubeVideoId={video.youtube_video_id}
              startSeconds={startSeconds}
              ccLang={LANGUAGES[videoLanguage].ccLang}
              onReady={tracker.registerPlayer}
              onStateChange={tracker.handleStateChange}
            />
          </div>
        </div>

        <div className="border-b border-stone-200 px-3 py-2 lg:mt-3 lg:rounded-2xl lg:border lg:bg-white lg:p-4 lg:shadow-sm">
          <div className="flex items-center gap-2">
            <Link
              to={backTo}
              className="-ml-1 shrink-0 rounded-full p-1.5 text-stone-500 hover:bg-stone-200/60"
              aria-label="Quay lại"
            >
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <h1 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900 lg:whitespace-normal lg:text-lg lg:leading-snug">
              {video.title}
            </h1>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-50"
            >
              <FileJson className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{lesson ? 'Cập nhật JSON' : 'Nhập JSON'}</span>
              <span className="sm:hidden">JSON</span>
            </button>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1.5" aria-live="polite">
              <span
                className={`h-2 w-2 rounded-full ${tracker.isPlaying ? 'animate-pulse bg-emerald-500' : 'bg-stone-300'}`}
              />
              {tracker.isPlaying ? 'Đang đếm' : 'Tạm dừng'} · phiên này {formatDuration(tracker.sessionSec)}
            </span>
            {tracker.saveError ? (
              <span className="inline-flex items-center gap-1 text-rose-600" title={tracker.saveError}>
                <CloudOff className="h-3 w-3" />
                Lỗi lưu, sẽ thử lại
              </span>
            ) : (
              tracker.lastSavedAt && <span>Đã lưu {formatClock(tracker.lastSavedAt)}</span>
            )}
          </div>
          <ProgressBar percent={percent} showLabel className="mt-1.5" />
          <p className="mt-2 hidden text-xs text-stone-500 lg:block">
            Đã nghe {formatDuration(video.watched_sec)} / {formatDuration(video.duration_sec)} · ★ đã lưu {cards.count} thẻ
          </p>
        </div>
      </div>

      {/* ===== Cột phải: 3 Tab ===== */}
      {/* min-h-[16rem]: dù chiều cao trang tính sai, khung tab vẫn đủ chỗ hiện transcript */}
      <div className="flex min-h-[16rem] flex-1 flex-col bg-white lg:min-h-0 lg:overflow-hidden lg:rounded-2xl lg:shadow-sm lg:ring-1 lg:ring-stone-200">
        {!lesson ? (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            <LessonImportForm videoId={video.id} existing={null} onSaved={handleLessonSaved} />
          </div>
        ) : (
          <>
            <div role="tablist" className="grid shrink-0 grid-cols-3 border-b border-stone-200">
              {TABS.map(({ key, label, icon: Icon }) => {
                const active = key === activeTab;
                return (
                  <button
                    key={key}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(key)}
                    className={`flex items-center justify-center gap-1.5 border-b-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
                      active ? 'border-emerald-600 text-emerald-800' : 'border-transparent text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    <span className="rounded-full bg-stone-100 px-1.5 text-[10px] tabular-nums text-stone-600">
                      {tabCounts[key]}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="relative min-h-0 flex-1">
              {TABS.map(({ key }) => (
                <div
                  key={key}
                  ref={(el) => {
                    panelRefs.current[key] = el;
                  }}
                  role="tabpanel"
                  onScroll={(e) => {
                    scrollPos.current[key] = e.currentTarget.scrollTop;
                  }}
                  className={`absolute inset-0 overflow-y-auto overscroll-contain ${key === activeTab ? '' : 'hidden'}`}
                >
                  {key === 'transcript' && (
                    <TranscriptTab
                      videoId={video.id}
                      sentences={lesson.sentences}
                      vocabBySentence={vocabBySentence}
                      grammarBySentence={grammarBySentence}
                      highlighted={highlighted}
                      onHighlight={handleHighlight}
                      cards={cards}
                    />
                  )}
                  {key === 'vocab' && (
                    <VocabTab
                      videoId={video.id}
                      vocabulary={lesson.vocabulary}
                      sentences={lesson.sentences}
                      contextFor={vocabContext}
                      cards={cards}
                      onAddManual={handleAddManual}
                    />
                  )}
                  {key === 'grammar' && (
                    <GrammarTab
                      videoId={video.id}
                      grammar={lesson.grammar_and_particles}
                      contextFor={grammarContext}
                      cards={cards}
                    />
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <Modal open={importOpen} title="Cập nhật JSON bài học" onClose={() => setImportOpen(false)} size="lg">
        <LessonImportForm videoId={video.id} existing={lesson} onSaved={handleLessonSaved} />
      </Modal>
    </div>
  );
}
