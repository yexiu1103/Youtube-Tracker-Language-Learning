import { useSearchParams } from 'react-router-dom';
import { CalendarClock, Headphones } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { ConfigWarning } from '../components/States';
import ListeningTab from '../components/timelog/ListeningTab';
import ReviewCalendarTab from '../components/timelog/ReviewCalendarTab';

type SubTab = 'listen' | 'review';

export default function TimelogPage() {
  const [params, setParams] = useSearchParams();
  const tab: SubTab = params.get('tab') === 'review' ? 'review' : 'listen';

  const tabBtn = (key: SubTab, label: string, Icon: typeof Headphones) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setParams(key === 'review' ? { tab: 'review' } : {}, { replace: true })}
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
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Timelog</h1>
      </header>

      <div role="tablist" className="mb-4 flex gap-1 rounded-xl bg-stone-200/70 p-1">
        {tabBtn('listen', 'Thời gian nghe', Headphones)}
        {tabBtn('review', 'Lịch ôn tập', CalendarClock)}
      </div>

      {!isSupabaseConfigured ? <ConfigWarning /> : tab === 'listen' ? <ListeningTab /> : <ReviewCalendarTab />}
    </div>
  );
}
