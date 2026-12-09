import { ExternalLink } from 'lucide-react';
import { STUDY_TRACKS, taskKey, type StudyTrack } from '../../lib/studyCurriculum';
import { formatShortDate } from '../../lib/videoReview';
import type { StudyPlan } from '../../hooks/useStudyPlan';
import ProgressBar from '../ProgressBar';

interface StudyTracksViewProps {
  plan: StudyPlan;
  onOpenDate: (date: string) => void;
}

/** Danh sách giáo trình theo N5 / N4: tiến độ, khoảng ngày học, bài kế tiếp, đường dẫn. */
export default function StudyTracksView({ plan, onOpenDate }: StudyTracksViewProps) {
  const schedule = plan.schedule!;

  const row = (track: StudyTrack) => {
    const keys = track.units.map((_, i) => taskKey(track.id, i));
    const done = keys.filter((k) => plan.isDone(k)).length;
    const first = schedule.byKey.get(keys[0])!;
    const last = schedule.byKey.get(keys[keys.length - 1])!;
    const nextKey = keys.find((k) => !plan.isDone(k));
    const next = nextKey ? schedule.byKey.get(nextKey) : null;
    return (
      <li key={track.id} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-stone-900">{track.name}</p>
            <p className="text-xs text-stone-500">
              {track.group} · {formatShortDate(first.date)} → {formatShortDate(last.date)} · ngày học {first.day}–{last.day}
            </p>
          </div>
          {track.link ? (
            <a href={track.link} target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label={`Mở ${track.name}`}>
              <ExternalLink className="h-4 w-4" />
            </a>
          ) : (
            <span className="shrink-0 text-[11px] text-stone-400">Chưa có link</span>
          )}
        </div>
        <ProgressBar percent={Math.round((done / keys.length) * 100)} className="mt-2" />
        <p className="mt-1 text-xs text-stone-600">
          Xong {done}/{keys.length}
          {next ? (
            <>
              {' · tiếp theo: '}
              <button type="button" onClick={() => onOpenDate(next.date)} className="font-medium text-emerald-700 hover:underline">
                {next.label} ({formatShortDate(next.date)})
              </button>
            </>
          ) : (
            ' · đã hoàn thành'
          )}
        </p>
      </li>
    );
  };

  const groups: { title: string; tracks: StudyTrack[] }[] = [
    { title: 'N5', tracks: STUDY_TRACKS.filter((t) => t.level === 'N5' && t.id !== 'kanji') },
    { title: 'N4', tracks: STUDY_TRACKS.filter((t) => t.level === 'N4') },
    { title: 'Kanji (6 chữ/ngày, từ chữ 187)', tracks: STUDY_TRACKS.filter((t) => t.id === 'kanji') },
  ];

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.title}</h2>
          <ul className="space-y-2">{g.tracks.map(row)}</ul>
        </section>
      ))}
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Mốc hoàn thành</h2>
        <ul className="divide-y divide-stone-100 rounded-xl bg-white shadow-sm ring-1 ring-stone-200/70">
          {[...plan.milestones]
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((m) => (
              <li key={m.label}>
                <button type="button" onClick={() => onOpenDate(m.date)} className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-stone-50">
                  <span className="w-12 shrink-0 tabular-nums text-stone-500">{formatShortDate(m.date)}</span>
                  <span className={m.label.includes('toàn bộ') ? 'font-semibold text-emerald-700' : 'text-stone-800'}>{m.label}</span>
                </button>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
