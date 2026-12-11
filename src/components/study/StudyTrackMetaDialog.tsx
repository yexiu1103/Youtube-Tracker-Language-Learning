import { useEffect, useState } from 'react';
import type { StudyTrack } from '../../lib/studyCurriculum';
import Modal from '../Modal';
import GroupSelect from './GroupSelect';

interface StudyTrackMetaDialogProps {
  /** Giáo trình có sẵn đang sửa (null = đóng) */
  track: StudyTrack | null;
  /** Nhóm hiện tại của giáo trình (null = không có nhóm) */
  group: string | null;
  groups: string[];
  onSave: (name: string, group: string | null) => Promise<boolean>;
  onClose: () => void;
}

/** Sửa tên + chuyển nhóm cho giáo trình có sẵn (bài và lịch giữ nguyên). */
export default function StudyTrackMetaDialog({ track, group, groups, onSave, onClose }: StudyTrackMetaDialogProps) {
  const [name, setName] = useState('');
  const [grp, setGrp] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!track) return;
    setName(track.name);
    setGrp(group ?? '');
  }, [track, group]);

  if (!track) return null;

  const submit = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const ok = await onSave(name.trim(), grp.trim() || null);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal open title="Sửa giáo trình" onClose={onClose} locked={saving}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="meta-name">Tên giáo trình</label>
          <input id="meta-name" value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-stone-600" htmlFor="meta-group">Nhóm</label>
          <GroupSelect key={track.id} id="meta-group" value={grp} onChange={setGrp} groups={groups} />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm text-stone-600 hover:bg-stone-100">
            Hủy
          </button>
          <button type="submit" disabled={!name.trim() || saving} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            Lưu
          </button>
        </div>
      </form>
    </Modal>
  );
}
