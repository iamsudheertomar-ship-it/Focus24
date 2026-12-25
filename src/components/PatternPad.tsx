import {RotateCcw} from 'lucide-react';

interface PatternPadProps {
  value: number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
  label: string;
}

const GRID_CENTERS = [
  {x: 32, y: 32},
  {x: 96, y: 32},
  {x: 160, y: 32},
  {x: 32, y: 96},
  {x: 96, y: 96},
  {x: 160, y: 96},
  {x: 32, y: 160},
  {x: 96, y: 160},
  {x: 160, y: 160},
];

export function PatternPad({value, onChange, disabled, label}: PatternPadProps) {
  const handleToggleDot = (index: number) => {
    if (disabled || value.includes(index)) return;
    onChange([...value, index]);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
        <button
          type="button"
          disabled={disabled || value.length === 0}
          onClick={() => onChange([])}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Clear
        </button>
      </div>

      <div className="relative w-48 h-48 mx-auto rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-0">
        <svg
          viewBox="0 0 192 192"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {value.slice(1).map((dotIdx, i) => {
            const from = GRID_CENTERS[value[i]];
            const to = GRID_CENTERS[dotIdx];
            return (
              <line
                key={`${value[i]}-${dotIdx}`}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                className="text-teal-600 dark:text-teal-400"
              />
            );
          })}
        </svg>

        <div className="relative z-10 grid grid-cols-3 grid-rows-3 w-full h-full">
          {GRID_CENTERS.map((_, idx) => {
            const order = value.indexOf(idx);
            const selected = order !== -1;
            return (
              <button
                key={idx}
                type="button"
                disabled={disabled}
                aria-label={`Pattern dot ${idx + 1}`}
                aria-pressed={selected}
                onClick={() => handleToggleDot(idx)}
                className="flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-full disabled:opacity-40 cursor-pointer"
              >
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs font-semibold transition-all ${
                    selected
                      ? 'bg-teal-700 dark:bg-teal-500 text-white scale-105'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {selected ? order + 1 : idx + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 tabular-nums">
        {value.length < 4 ? `Tap at least ${4 - value.length} more dot${4 - value.length === 1 ? '' : 's'}` : `${value.length} dots selected`}
      </p>
    </div>
  );
}
