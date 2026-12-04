import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import LanguagePicker from './components/LanguagePicker';
import { ToastProvider } from './components/Toast';
import { LanguageProvider, useLanguageChoice } from './hooks/useLanguage';
import LibraryPage from './pages/LibraryPage';

// Các trang còn lại tải theo nhu cầu để gói JS ban đầu nhẹ hơn
const PlaylistPage = lazy(() => import('./pages/PlaylistPage'));
const WatchPage = lazy(() => import('./pages/WatchPage'));
const TimelogPage = lazy(() => import('./pages/TimelogPage'));
const NotesPage = lazy(() => import('./pages/NotesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function AppRoutes() {
  const { language, setLanguage } = useLanguageChoice();

  // Mỗi lần mở website: hỏi học tiếng Đức hay tiếng Nhật trước
  if (!language) return <LanguagePicker onPick={setLanguage} />;

  return (
    // key={language}: đổi ngôn ngữ thì mọi trang tải lại dữ liệu của ngôn ngữ mới
    <Routes key={language}>
      <Route element={<Layout />}>
        <Route index element={<LibraryPage />} />
        <Route path="playlist/:id" element={<PlaylistPage />} />
        <Route path="watch/:videoId" element={<WatchPage />} />
        <Route path="timelog" element={<TimelogPage />} />
        <Route path="notes" element={<NotesPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="prompts" element={<Navigate to="/settings" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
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
