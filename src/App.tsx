import { lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import LanguagePicker from './components/LanguagePicker';
import { ToastProvider, useToast } from './components/Toast';
import { isSupabaseConfigured } from './lib/supabase';
import { ensureOverdueSynced } from './lib/videoReview';
import type { Language } from './lib/languages';
import { LanguageProvider, useLanguageChoice } from './hooks/useLanguage';
import LibraryPage from './pages/LibraryPage';

// Các trang còn lại tải theo nhu cầu để gói JS ban đầu nhẹ hơn
const PlaylistPage = lazy(() => import('./pages/PlaylistPage'));
const LessonVideosPage = lazy(() => import('./pages/LessonVideosPage'));
const WatchPage = lazy(() => import('./pages/WatchPage'));
const TimelogPage = lazy(() => import('./pages/TimelogPage'));
const StudyPage = lazy(() => import('./pages/StudyPage'));
const NotesPage = lazy(() => import('./pages/NotesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const overdueNotified = new Set<Language>();

/** Mỗi lần mở app: dồn video ôn bị trễ về hôm nay và báo nhẹ nếu có. */
function OverdueReviewNotice({ language }: { language: Language }) {
  const toast = useToast();
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void ensureOverdueSynced(language).then((count) => {
      if (cancelled || count === 0 || overdueNotified.has(language)) return;
      overdueNotified.add(language);
      toast.info(`Đã chuyển ${count} video ôn tập bị trễ sang hôm nay`);
    });
    return () => {
      cancelled = true;
    };
  }, [language, toast]);
  return null;
}

function AppRoutes() {
  const { language, setLanguage } = useLanguageChoice();

  // Mỗi lần mở website: hỏi học tiếng Đức hay tiếng Nhật trước
  if (!language) return <LanguagePicker onPick={setLanguage} />;

  return (
    // key={language}: đổi ngôn ngữ thì mọi trang tải lại dữ liệu của ngôn ngữ mới
    <>
      <OverdueReviewNotice language={language} />
      <Routes key={language}>
      <Route element={<Layout />}>
        <Route index element={<LibraryPage />} />
        <Route path="playlist/:id" element={<PlaylistPage />} />
        <Route path="lessons" element={<LessonVideosPage />} />
        <Route path="watch/:videoId" element={<WatchPage />} />
        <Route path="timelog" element={<TimelogPage />} />
        {/* Lịch học N5 → N4 chỉ dành cho tiếng Nhật */}
        <Route path="study" element={language === 'ja' ? <StudyPage /> : <Navigate to="/" replace />} />
        <Route path="notes" element={<NotesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="prompts" element={<Navigate to="/settings" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <LanguageProvider>
          <AppRoutes />
        </LanguageProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
