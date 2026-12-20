import { Layers, Sparkles } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';

export function TowerHoverBadge() {
  const hoveredTarget = useWorldStore((s) => s.hoveredTarget);
  const experienceState = useWorldStore((s) => s.experienceState);

  if (!hoveredTarget || experienceState === 'loading' || experienceState === 'intro' || experienceState === 'fallback_2d') {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-20 z-30 hidden sm:block w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-fade-in"
    >
      <div className="wp-glass-panel flex items-center gap-2.5 sm:gap-3 rounded-xl px-3 sm:px-4 py-2 shadow-xl max-w-md">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-400/20 text-sky-300">
          {hoveredTarget.kind === 'component' || hoveredTarget.kind === 'project' ? (
            <Sparkles className="h-4 w-4" />
          ) : (
            <Layers className="h-4 w-4" />
          )}
        </span>
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold tracking-wide text-white">
            {hoveredTarget.label}
          </div>
          {hoveredTarget.subtitle && (
            <div className="line-clamp-1 text-[11px] text-slate-300">
              {hoveredTarget.subtitle}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
