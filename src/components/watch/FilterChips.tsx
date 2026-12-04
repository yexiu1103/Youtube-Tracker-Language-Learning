interface FilterChipsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; accent?: boolean }[];
}

export default function FilterChips<T extends string>({ value, onChange, options }: FilterChipsProps<T>) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              active
                ? o.accent
                  ? 'bg-amber-400 text-amber-950'
                  : 'bg-stone-800 text-white'
                : o.accent
                  ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  : 'bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
