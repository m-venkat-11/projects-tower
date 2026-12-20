import { DoorOpen, Layers } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';

export function TowerArrivalPrompt() {
  const visible = useWorldStore((s) => s.towerApproachPromptVisible);
  const experienceState = useWorldStore((s) => s.experienceState);
  const enterTower = useWorldStore((s) => s.enterTower);
  const selectFloor = useWorldStore((s) => s.selectFloor);

  if (!visible || experienceState !== 'city') return null;

  return (
    <div className="pointer-events-auto fixed bottom-[6.5rem] sm:bottom-24 left-1/2 z-25 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2">
      <div className="wp-glass-panel rounded-2xl p-3.5 sm:p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-sky-300">
              Central Architectural Landmark
            </p>
            <h2 className="mt-1 text-base font-semibold text-white">
              WORLDPORT Spire · Midtown Plaza
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Monumental 6-tier glass headquarters featuring interactive portfolio galleries, glass skybridge elevator, and deconstructible project structures.
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={enterTower}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500/25 px-3.5 py-2 text-xs font-semibold text-sky-100 ring-1 ring-sky-400/45 transition hover:bg-sky-500/35"
          >
            <DoorOpen className="h-3.5 w-3.5" />
            ENTER TOWER
          </button>
          <button
            type="button"
            onClick={() => selectFloor(1, true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/40"
          >
            <Layers className="h-3.5 w-3.5 text-sky-300" />
            Jump to Projects Floor
          </button>
        </div>
      </div>
    </div>
  );
}
