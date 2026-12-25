import {X} from 'lucide-react';
import {useEffect} from 'react';

export interface FloatingIndicatorData {
  appName: string;
  usedMinutes: number;
  remainingMinutes: number;
  isFallbackNotification: boolean;
}

interface FloatingIndicatorProps {
  data: FloatingIndicatorData | null;
  onDismiss: () => void;
}

export function FloatingIndicator({data, onDismiss}: FloatingIndicatorProps) {
  useEffect(() => {
    if (!data) return;
    const timer = window.setTimeout(onDismiss, 4500);
    return () => window.clearTimeout(timer);
  }, [data, onDismiss]);

  if (!data) return null;

  const urgent = data.remainingMinutes <= 5;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,360px)] rounded-2xl bg-slate-950/95 text-slate-50 shadow-2xl border border-slate-700/80 px-4 py-3.5 backdrop-blur-md transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400">
            {data.isFallbackNotification
              ? 'Notification indicator fallback (Overlay permission off)'
              : 'Floating screen-time overlay · Auto-dismisses'}
          </p>
          <p className="text-sm font-semibold text-white mt-0.5 truncate">{data.appName}</p>
          <p className="text-xs text-slate-300 mt-1 tabular-nums">
            Used today: {data.usedMinutes} minutes
            <span className="mx-1.5 text-slate-500" aria-hidden="true">·</span>
            Remaining: {data.remainingMinutes} minutes
          </p>
          <p className={`text-xs font-medium mt-1 ${urgent ? 'text-amber-300' : 'text-teal-300'}`}>
            {urgent ? 'Almost at your daily limit. Stay focused!' : 'Stay focused!'}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss indicator"
          className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
