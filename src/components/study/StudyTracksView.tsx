import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { taskKey, type StudyTrack } from '../../lib/studyCurriculum';
import { formatShortDate } from '../../lib/videoReview';
import {
  CUSTOM_PREFIX,
  CUSTOM_TRACK_PREFIX,
  WEEKDAY_NAMES,
  groupOfTrack,
  renameTrackGroup,
  setTrackNameGroup,
  type CustomTrack,
} from '../../lib/studyPlan';
import type { StudyPlan } from '../../hooks/useStudyPlan';
import ProgressBar from '../ProgressBar';
import ConfirmDialog from '../ConfirmDialog';
import Modal from '../Modal';
import { useToast } from '../Toast';
import StudyTrackDialog from './StudyTrackDialog';
import StudyTrackMetaDialog from './StudyTrackMetaDialog';

interface StudyTracksViewProps {
  plan: StudyPlan;
  today: string;
  onOpenDate: (date: string) => void;
}

/** Danh sách giáo trình theo nhóm (đặt tên tự do): tiến độ, khoảng ngày, bài kế tiếp, đường dẫn; sửa tên / chuyển nhóm / đổi tên nhóm. */
export default function StudyTracksView({ plan, today, onOpenDate }: StudyTracksViewProps) {
  const toast = useToast();
  const schedule = plan.schedule!;
  const settings = plan.settings!;
  const [dialog, setDialog] = useState<{ editing: CustomTrack | null } | null>(null);
  const [metaTrack, setMetaTrack] = useState<StudyTrack | null>(null);
  const [deleting, setDeleting] = useState<CustomTrack | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [groupName, setGroupName] = useState('');
  const [savingGroup, setSavingGroup] = useState(false);

  const tracks = schedule.tracks.filter((t) => t.units.length > 0);
  const customOf = (track: StudyTrack) => settings.custom_tracks.find((c) => CUSTOM_TRACK_PREFIX + c.id === track.id) ?? null;
  const groupOf = (track: StudyTrack) => groupOfTrack(settings, track);
  // Tên nhóm theo thứ tự xuất hiện
  const groupNames = [...new Set(tracks.map(groupOf).filter((g): g is string => Boolean(g)))];

  const saveTrack = async (ct: CustomTrack) => {
    const exists = settings.custom_tracks.some((c) => c.id === ct.id);
    const custom_tracks = exists ? settings.custom_tracks.map((c) => (c.id === ct.id ? ct : c)) : [...settings.custom_tracks, ct];
    const ok = await plan.saveSettings({ ...settings, custom_tracks });
    if (ok) toast.success(exists ? 'Đã lưu giáo trình' : `Đã thêm giáo trình ${ct.name}`);
    return ok;
  };

  const saveMeta = async (name: string, group: string | null) => {
    if (!metaTrack) return false;
    const ok = await plan.saveSettings(setTrackNameGroup(settings, metaTrack, name, group));
    if (ok) toast.success('Đã lưu giáo trình');
    return ok;
  };

  const removeTrack = async () => {
    if (!deleting) return;
    const id = CUSTOM_TRACK_PREFIX + deleting.id;
    const ok = await plan.saveSettings({
      ...settings,
      custom_tracks: settings.custom_tracks.filter((c) => c.id !== deleting.id),
      shifts: settings.shifts.filter((x) => x.track !== id),
    });
    if (ok) {
      toast.success('Đã xóa giáo trình');
      setDeleting(null);
    }
  };

  const renameGroup = async () => {
    if (renaming === null) return;
    const next = groupName.trim() || null;
    setSavingGroup(true);
    const ok = await plan.saveSettings(renameTrackGroup(settings, tracks, renaming, next));
    setSavingGroup(false);
    if (ok) {
      toast.success(next ? `Đã đổi tên nhóm thành ${next}` : 'Đã bỏ nhóm');
      setRenaming(null);
    }
  };

  const iconBtn = 'rounded-lg p-1.5 text-stone-500 hover:bg-stone-100';

  const row = (track: StudyTrack) => {
    // Bài của giáo trình + bài thêm lẻ đã gắn vào giáo trình này, theo ngày
    const extra = settings.custom_tasks.filter((c) => c.track_id === track.id).length;
    const all = [
      ...track.units.map((_, i) => schedule.byKey.get(taskKey(track.id, i))),
      ...settings.custom_tasks.filter((c) => c.track_id === track.id).map((c) => schedule.byKey.get(CUSTOM_PREFIX + c.id)),
    ]
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .sort((a, b) => a.date.localeCompare(b.date));
    if (all.length === 0) return null;
    const keys = all.map((t) => t.key);
    const done = keys.filter((k) => plan.isDone(k)).length;
    const first = all[0];
    const last = all[all.length - 1];
    const ct = customOf(track);
    const next = all.find((t) => !plan.isDone(t.key)) ?? null;
    return (
      <li key={track.id} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-stone-200/70">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-stone-900">{track.name}</p>
            <p className="text-xs text-stone-500">
              {ct
                ? `Bài ${ct.start_unit}–${ct.end_unit} · ${ct.days_per_unit} ngày/bài · ${formatShortDate(first.date)} → ${formatShortDate(last.date)}${
                    ct.rest_weekdays.length ? ` · nghỉ ${ct.rest_weekdays.map((d) => WEEKDAY_NAMES[d]).join(', ')}` : ''
                  }`
                : `${track.group} · ${formatShortDate(first.date)} → ${formatShortDate(last.date)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (ct ? setDialog({ editing: ct }) : setMetaTrack(track))}
            className={iconBtn}
            aria-label={`Sửa ${track.name}`}
            title="Sửa tên / chuyển nhóm"
          >
            <Pencil className="h-4 w-4" />
          </button>
          {ct && (
            <button type="button" onClick={() => setDeleting(ct)} className={`${iconBtn} hover:bg-rose-50 hover:text-rose-600`} aria-label={`Xóa ${track.name}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          {track.link && (
            <a href={track.link} target="_blank" rel="noreferrer" className={iconBtn} aria-label={`Mở ${track.name}`}>
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
        <ProgressBar percent={Math.round((done / keys.length) * 100)} className="mt-2" />
        <p className="mt-1 text-xs text-stone-600">
          Xong {done}/{keys.length}
          {extra > 0 && <span className="text-stone-500"> (gồm {extra} bài thêm)</span>}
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

  const ungrouped = tracks.filter((t) => !groupOf(t));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Giáo trình{tracks.length > 0 && ` (${tracks.length})`}</h2>
        <button
          type="button"
          onClick={() => setDialog({ editing: null })}
          className="rounded-full p-1.5 text-emerald-700 hover:bg-emerald-50"
          aria-label="Thêm giáo trình"
          title="Thêm giáo trình"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {tracks.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-center text-sm text-stone-500 ring-1 ring-stone-200/70">Chưa có giáo trình nào</p>
      )}

      {ungrouped.length > 0 && <ul className="space-y-2">{ungrouped.map(row)}</ul>}

      {groupNames.map((g) => {
        const inGroup = tracks.filter((t) => groupOf(t) === g);
        return (
          <section key={g} className="rounded-2xl bg-stone-100/80 p-2">
            <div className="mb-2 flex items-center gap-1 px-1">
              <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-800">
                {g} <span className="font-normal text-stone-500">({inGroup.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setRenaming(g);
                  setGroupName(g);
                }}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-white"
                aria-label={`Đổi tên nhóm ${g}`}
                title="Đổi tên nhóm"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-2">{inGroup.map(row)}</ul>
          </section>
        );
      })}

      <StudyTrackDialog
        open={dialog !== null}
        settings={settings}
        today={today}
        editing={dialog?.editing ?? null}
        groups={groupNames}
        onSave={saveTrack}
        onClose={() => setDialog(null)}
      />
      <StudyTrackMetaDialog
        track={metaTrack}
        group={metaTrack ? groupOf(metaTrack) : null}
        groups={groupNames}
        onSave={saveMeta}
        onClose={() => setMetaTrack(null)}
      />
      <Modal open={renaming !== null} title="Đổi tên nhóm" onClose={() => setRenaming(null)} locked={savingGroup}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void renameGroup();
          }}
        >
          <input
            autoFocus
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            aria-label="Tên nhóm"
            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <p className="text-xs text-stone-500">Để trống để bỏ nhóm. Trùng tên nhóm khác thì gộp chung.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRenaming(null)} className="rounded-xl px-4 py-2 text-sm text-stone-600 hover:bg-stone-100">
              Hủy
            </button>
            <button type="submit" disabled={savingGroup} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
              Lưu
            </button>
          </div>
        </form>
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Xóa giáo trình"
        message={deleting ? `Xóa "${deleting.name}" và toàn bộ buổi học của giáo trình này khỏi lịch?` : ''}
        onConfirm={() => void removeTrack()}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
