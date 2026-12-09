import { NavLink } from 'react-router-dom';
import { CalendarDays, GraduationCap, Library, NotebookPen, Settings, type LucideIcon } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Thư viện', icon: Library, end: true },
  { to: '/timelog', label: 'Timelog', icon: CalendarDays },
  { to: '/notes', label: 'Ghi chú', icon: NotebookPen },
  { to: '/settings', label: 'Cài đặt', icon: Settings },
];

export default function FooterNav() {
  const { language } = useLanguage();
  // Lịch học N5 → N4 chỉ dành cho tiếng Nhật
  const items: NavItem[] =
    language === 'ja'
      ? [NAV_ITEMS[0], { to: '/study', label: 'Lịch học', icon: GraduationCap }, ...NAV_ITEMS.slice(1)]
      : NAV_ITEMS;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-safe backdrop-blur"
      aria-label="Điều hướng chính"
    >
      <ul className={`mx-auto grid max-w-3xl ${items.length === 5 ? 'grid-cols-5' : 'grid-cols-4'}`}>
        {items.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-emerald-700' : 'text-stone-500 hover:text-stone-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                      isActive ? 'bg-emerald-100' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 2} />
                  </span>
                  <span className="truncate px-1">{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
