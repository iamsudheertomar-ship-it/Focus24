import {Download, ChevronLeft, ChevronRight} from 'lucide-react';
import {useState} from 'react';
import {DAILY_QUOTES, DAILY_REMINDERS, WALLPAPER_PRESETS} from '../data/seedData';
import type {GuardianState, WallpaperPreset} from '../types';

interface WallpapersViewProps {
  state: GuardianState;
  nowMs: number;
  onSelectPreset: (id: string) => void;
}

export function WallpapersView({state, nowMs, onSelectPreset}: WallpapersViewProps) {
  const [previewDay, setPreviewDay] = useState(state.challengeDay);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const activePreset: WallpaperPreset =
    WALLPAPER_PRESETS.find((p) => p.id === state.selectedWallpaperId) ?? WALLPAPER_PRESETS[0];

  const quote = DAILY_QUOTES[(previewDay - 1) % DAILY_QUOTES.length];
  const reminder = DAILY_REMINDERS[(previewDay - 1) % DAILY_REMINDERS.length];
  const nowDate = new Date(nowMs);
  const formattedTime = nowDate.toLocaleTimeString('en-US', {hour: '2-digit', minute: '2-digit', hour12: false});
  const formattedDate = nowDate
    .toLocaleDateString('en-GB', {day: '2-digit', month: 'long', year: 'numeric'})
    .toUpperCase();
  const dayLabel = String(previewDay).padStart(2, '0');

  const handleDownloadPng = async () => {
    setStatusNote('Rendering 1080×1920 wallpaper…');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Base gradient background (always drawn first as reliable backdrop)
      const grad = ctx.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, activePreset.canvasStops[0]);
      grad.addColorStop(0.55, activePreset.canvasStops[1]);
      grad.addColorStop(1, activePreset.canvasStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      if (activePreset.imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        await new Promise<void>((resolve) => {
          img.onload = () => {
            const scale = Math.max(1080 / img.width, 1920 / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            ctx.drawImage(img, (1080 - w) / 2, (1920 - h) / 2, w, h);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = activePreset.imageUrl!;
        });
      }

      // Contrast scrim for legibility
      const scrim = ctx.createLinearGradient(0, 0, 0, 1920);
      scrim.addColorStop(0, 'rgba(2, 6, 23, 0.58)');
      scrim.addColorStop(0.5, 'rgba(2, 6, 23, 0.44)');
      scrim.addColorStop(1, 'rgba(2, 6, 23, 0.78)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, 1080, 1920);

      ctx.textAlign = 'center';
      ctx.fillStyle = activePreset.accentHex;
      ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`DAY ${dayLabel} — STAY CONSISTENT`, 540, 560);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 132px "JetBrains Mono", monospace';
      ctx.fillText(formattedTime, 540, 740);

      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.font = '500 36px "DM Sans", system-ui, sans-serif';
      ctx.fillText(formattedDate, 540, 825);

      // Wrapped quote
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic 500 46px "DM Sans", system-ui, sans-serif';
      const words = `“${quote}”`.split(' ');
      let line = '';
      let y = 1140;
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (ctx.measureText(candidate).width > 820 && line) {
          ctx.fillText(line, 540, y);
          line = word;
          y += 68;
        } else {
          line = candidate;
        }
      }
      if (line) ctx.fillText(line, 540, y);

      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.font = '400 32px "DM Sans", system-ui, sans-serif';
      ctx.fillText(reminder, 540, 1560);
      ctx.fillStyle = activePreset.accentHex;
      ctx.font = '500 28px "DM Sans", system-ui, sans-serif';
      ctx.fillText(`Current streak: ${state.currentStreak} consecutive days`, 540, 1630);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `focus-guardian-day-${dayLabel}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setStatusNote(`Saved focus-guardian-day-${dayLabel}.png (1080×1920).`);
    } catch {
      setStatusNote('Could not export PNG in this browser.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Daily Wallpaper Challenge
            <span className="mx-1.5" aria-hidden="true">·</span>
            1080×1920 mobile export
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Daily Wallpapers
          </h1>
        </div>
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPreviewDay((d) => Math.max(1, d - 1))}
            aria-label="Previous day"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 w-20 text-center tabular-nums">
            Day {dayLabel}
          </span>
          <button
            type="button"
            onClick={() => setPreviewDay((d) => d + 1)}
            aria-label="Next day"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Live Wallpaper Preview */}
        <div className="lg:col-span-5 flex flex-col items-center gap-4">
          <div
            className="relative w-full max-w-[320px] aspect-[9/16] rounded-[36px] overflow-hidden shadow-2xl border border-slate-200/60 dark:border-slate-800 flex flex-col justify-between p-7 text-center"
            style={{background: activePreset.gradientCss}}
          >
            {activePreset.imageUrl && (
              <img
                src={activePreset.imageUrl}
                alt={`${activePreset.name} wallpaper backdrop`}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/60 via-slate-950/40 to-slate-950/80" />

            <div className="relative z-10 pt-10 space-y-2">
              <p className="text-[11px] font-semibold tracking-[0.14em]" style={{color: activePreset.accentHex}}>
                DAY {dayLabel} — STAY CONSISTENT
              </p>
              <p className="font-mono text-5xl font-semibold text-white tracking-tight tabular-nums">
                {formattedTime}
              </p>
              <p className="text-xs text-slate-200 tracking-wide">{formattedDate}</p>
            </div>

            <div className="relative z-10 space-y-5 pb-6">
              <p className="text-base italic font-medium text-white leading-relaxed">“{quote}”</p>
              <div className="space-y-1.5">
                <p className="text-xs text-slate-200">{reminder}</p>
                <p className="text-[11px] font-medium tabular-nums" style={{color: activePreset.accentHex}}>
                  Streak: {state.currentStreak} consecutive days
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="w-full max-w-[320px] min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download 1080×1920 PNG
          </button>
          {statusNote && (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center max-w-xs">
              {statusNote}
            </p>
          )}
        </div>

        {/* Backdrop Picker */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Background Collection
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              On Android, `DailyWallpaperGenerator` applies your selected theme directly to Home, Lock, or both screens via `WallpaperManager`.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {WALLPAPER_PRESETS.map((preset) => {
              const selected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`group text-left rounded-2xl overflow-hidden border transition-all cursor-pointer ${
                    selected
                      ? 'border-teal-600 ring-2 ring-teal-600/30'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div
                    className="relative aspect-[3/4] w-full overflow-hidden"
                    style={{background: preset.gradientCss}}
                  >
                    {preset.imageUrl && (
                      <img
                        src={preset.imageUrl}
                        alt={preset.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute bottom-2.5 left-3 right-3 text-white">
                      <p className="text-xs font-semibold">{preset.name}</p>
                      <p className="text-[11px] text-slate-200/85 truncate">{preset.subtitle}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
