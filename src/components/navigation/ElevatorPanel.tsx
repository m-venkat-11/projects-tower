import { ArrowUpDown, Eye, EyeOff, LogOut } from 'lucide-react';
import { TOWER_FLOORS } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';

export function ElevatorPanel() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const towerCutaway = useWorldStore((s) => s.towerCutaway);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const toggleTowerCutaway = useWorldStore((s) => s.toggleTowerCutaway);
  const exitTowerToCity = useWorldStore((s) => s.exitTowerToCity);

  if (
    experienceState === 'loading' ||
    experienceState === 'intro' ||
    experienceState === 'fallback_2d'
  ) {
    return null;
  }

  return (
    <aside
      aria-label="Tower elevator floor selector"
      className="group/elev pointer-events-auto fixed left-3 top-1/2 z-20 -translate-y-1/2 hidden sm:flex flex-col gap-1 wp-glass-panel rounded-xl p-1.5 transition-all"
    >
      <div className="flex items-center justify-center gap-1 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-sky-300">
        <ArrowUpDown className="h-3 w-3" />
        <span className="hidden group-hover/elev:inline">Floors</span>
      </div>

      {/* Render Top Floor down to Ground Floor as a slim unobtrusive elevator rail (expands on hover) */}
      {[...TOWER_FLOORS].reverse().map((floor) => {
        const active = selectedFloorIndex === floor.index;
        return (
          <button
            key={floor.key}
            type="button"
            onClick={() => selectFloor(floor.index, true)}
            className={`group flex items-center gap-2 rounded-lg p-1 text-left transition ${
              active
                ? 'bg-sky-500/25 text-white ring-1 ring-sky-400/50'
                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
            }`}
            title={`${floor.code} — ${floor.title}`}
          >
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-[10px] font-bold ${
                active ? 'bg-sky-400 text-slate-950' : 'bg-slate-800/90 text-sky-300'
              }`}
            >
              {floor.code}
            </span>
            <span className="hidden group-hover/elev:inline pr-1.5 text-[11px] font-medium whitespace-nowrap">
              {floor.title}
            </span>
          </button>
        );
      })}

      <div className="my-0.5 h-px bg-slate-700/70" />

      <button
        type="button"
        onClick={() => toggleTowerCutaway()}
        className={`flex items-center justify-center group-hover/elev:justify-start gap-2 rounded-lg p-1.5 text-[11px] font-medium transition ${
          towerCutaway
            ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
            : 'text-slate-300 hover:bg-slate-800/80'
        }`}
        title="Toggle X-Ray Glass Cutaway to view interiors"
      >
        {towerCutaway ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        <span className="hidden group-hover/elev:inline whitespace-nowrap">
          {towerCutaway ? 'Solid Glass' : 'Cutaway'}
        </span>
      </button>

      {selectedFloorIndex !== null && (
        <button
          type="button"
          onClick={exitTowerToCity}
          className="flex items-center justify-center group-hover/elev:justify-start gap-2 rounded-lg p-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 transition"
          title="Return to New York City Skyline"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden group-hover/elev:inline whitespace-nowrap">Exit Tower</span>
        </button>
      )}
    </aside>
  );
}
