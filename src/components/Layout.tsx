import { Suspense } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import FooterNav from './FooterNav';
import { LoadingState } from './States';

export default function Layout() {
  // Trang học tập tự quản lý chiều cao (100dvh) và dùng toàn bộ bề ngang cho layout 2 cột
  const isWatch = useMatch('/watch/:videoId') !== null;

  // Suspense nằm trong Layout để Footer vẫn hiện khi trang con đang tải (lazy load)
  const content = (
    <Suspense fallback={<LoadingState />}>
      <Outlet />
    </Suspense>
  );

  return (
    <div className="min-h-screen bg-stone-50 supports-[height:100dvh]:min-h-[100dvh]">
      {isWatch ? (
        <main className="mx-auto w-full max-w-7xl">{content}</main>
      ) : (
        // padding-bottom = chiều cao Footer (4rem) + khoảng thở + safe-area iOS
        <main className="mx-auto w-full max-w-3xl pb-[calc(6rem_+_env(safe-area-inset-bottom))]">{content}</main>
      )}
      <FooterNav />
    </div>
  );
}
