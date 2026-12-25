import {Lock} from 'lucide-react';
import {formatCountdownHms} from '../utils/format';

export interface BlockedPreviewData {
  appName: string;
  reason: string;
  remainingMs: number;
}

interface BlockedPreviewModalProps {
  data: BlockedPreviewData | null;
  onClose: () => void;
}

export function BlockedPreviewModal({data, onClose}: BlockedPreviewModalProps) {
  if (!data) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${data.appName} is paused`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/95 text-slate-100 p-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-md text-center space-y-6">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-teal-400">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold tracking-tight text-white">{data.appName} Paused</h2>
          <p className="text-sm text-slate-400">{data.reason}</p>
        </div>

        <div className="py-6 border-y border-slate-800/80 space-y-2">
          <p className="text-xs text-slate-400">Next allowance available in</p>
          <p className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums">
            {formatCountdownHms(data.remainingMs)}
          </p>
        </div>

        <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
          Manual resets and extensions are disabled for the current 24-hour cycle. Android Back routes directly to your home launcher.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          Return to Home
        </button>
      </div>
    </div>
  );
}
