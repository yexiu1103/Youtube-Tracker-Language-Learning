import { useEffect, useState } from 'react';

interface GroupSelectProps {
  id: string;
  /** Nhóm đang chọn ('' = không có nhóm) */
  value: string;
  onChange: (group: string) => void;
  /** Các nhóm đang có */
  groups: string[];
}

const NEW = '__new__';
const inputCls = 'w-full rounded-lg border border-stone-300 px-3 py-2 text-sm';

/** Chọn nhóm có sẵn, "Không có nhóm", hoặc gõ tên nhóm mới. */
export default function GroupSelect({ id, value, onChange, groups }: GroupSelectProps) {
  const [creating, setCreating] = useState(false);

  // Mở lại form với nhóm chưa có trong danh sách → hiện ô nhập
  useEffect(() => {
    if (value && !groups.includes(value)) setCreating(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-2">
      <select
        id={id}
        value={creating ? NEW : value}
        onChange={(e) => {
          if (e.target.value === NEW) {
            setCreating(true);
            onChange('');
          } else {
            setCreating(false);
            onChange(e.target.value);
          }
        }}
        className={inputCls}
      >
        <option value="">Không có nhóm</option>
        {groups.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
        <option value={NEW}>+ Nhóm mới…</option>
      </select>
      {creating && (
        <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} placeholder="Tên nhóm mới" aria-label="Tên nhóm mới" className={inputCls} />
      )}
    </div>
  );
}
