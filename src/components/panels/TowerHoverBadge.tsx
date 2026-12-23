import { Layers, Sparkles } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';

export function TowerHoverBadge() {
  const hoveredTarget = useWorldStore((s) => s.hoveredTarget);
  const experienceState = useWorldStore((s) => s.experienceState);

  // Only surface concise hover hint for genuinely interactive objects/floors — never block the tower skyline
  if (
    !hoveredTarget ||
    hoveredTarget.kind === 'tower_part' ||
    experienceState === 'loading' ||
    experienceState === 'intro' ||
    experienceState === 'fallback_2d'
  ) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-20 left-1/2 z-30 hidden max-w-[calc(100vw-2rem)] -translate-x-1/2 sm:block animate-fade-in"
    >
      <div className="wp-glass-panel flex items-center gap-2 rounded-full px-3.5 py-1.5 shadow-lg">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-400/20 text-sky-300">
          {hoveredTarget.kind === 'component' || hoveredTarget.kind === 'project' ? (
            <Sparkles className="h-3 w-3" />
          ) : (
            <Layers className="h-3 w-3" />
          )}
        </span>
        <span className="truncate text-[11px] font-semibold tracking-wide text-white">
          {hoveredTarget.label}
        </span>
        {hoveredTarget.subtitle && (
          <span className="hidden max-w-[260px] truncate text-[10px] text-slate-300 md:inline">
            · {hoveredTarget.subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
