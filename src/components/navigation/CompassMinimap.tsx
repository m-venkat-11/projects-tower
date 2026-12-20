import { Compass, Eye, Layers, RotateCcw, Footprints, Building } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';

export function CompassMinimap() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const cameraMode = useWorldStore((s) => s.cameraMode);
  const compassHeadingDeg = useWorldStore((s) => s.compassHeadingDeg);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const setCameraMode = useWorldStore((s) => s.setCameraMode);
  const resetCamera = useWorldStore((s) => s.resetCamera);
  const enterTower = useWorldStore((s) => s.enterTower);
  const setTowerExplodedState = useWorldStore((s) => s.setTowerExplodedState);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

  if (experienceState === 'loading' || experienceState === 'intro' || experienceState === 'fallback_2d') {
    return null;
  }

  const toggleExploreMode = () => {
    if (cameraMode === 'first_person') {
      setCameraMode('orbit');
    } else {
      requestCameraTransition(
        {
          position: [0, 5.2, 46],
          target: [0, 12, 0],
        },
        'first_person'
      );
    }
  };

  const toggleExplodeTower = () => {
    if (towerExplodedState === 'idle') {
      requestCameraTransition(
        {
          position: [135, 92, 145],
          target: [0, 68, 0],
        },
        'orbit'
      );
      setTowerExplodedState('expanding');
    } else if (towerExplodedState === 'expanded') {
      setTowerExplodedState('collapsing');
    }
  };

  return (
    <aside
      aria-label="Camera controls and minimap"
      className="pointer-events-auto fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2"
    >
      {/* Quick Camera & Structure Actions */}
      <div className="wp-glass-panel flex flex-wrap items-center gap-1 rounded-xl p-1.5 text-[11px]">
        <button
          type="button"
          onClick={enterTower}
          className="flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-2.5 py-1.5 font-medium text-sky-200 ring-1 ring-sky-400/35 transition hover:bg-sky-500/30"
          title="Enter Main Tower Entrance"
        >
          <Building className="h-3.5 w-3.5" />
          <span>Enter Tower</span>
        </button>

        <button
          type="button"
          onClick={toggleExplodeTower}
          disabled={towerExplodedState === 'expanding' || towerExplodedState === 'collapsing'}
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
            towerExplodedState !== 'idle'
              ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="Toggle Tower Exploded Architectural View (E)"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>{towerExplodedState === 'idle' ? 'Explode Tower' : 'Assemble Tower'}</span>
        </button>

        <button
          type="button"
          onClick={toggleExploreMode}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium transition ${
            cameraMode === 'first_person'
              ? 'bg-sky-400/25 text-sky-200 ring-1 ring-sky-400/40'
              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="Switch between Orbit and Street-Level First-Person View"
        >
          {cameraMode === 'first_person' ? (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Orbit</span>
            </>
          ) : (
            <>
              <Footprints className="h-3.5 w-3.5" />
              <span>Street View</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={resetCamera}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
          title="Reset Camera to Skyline Overview (R)"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Circular 360° Minimap / Compass Radar */}
      <div className="wp-glass-panel hidden items-center gap-3 rounded-2xl px-3.5 py-2.5 sm:flex">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-full border border-sky-400/35 bg-slate-950/75">
          <span className="absolute top-0.5 text-[8px] font-bold text-sky-300">N</span>
          {/* Central tower beacon */}
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_10px_#38bdf8]" />
          {/* Rotating camera bearing indicator */}
          <div
            className="absolute inset-1 flex items-start justify-center transition-transform duration-100"
            style={{ transform: `rotate(${compassHeadingDeg}deg)` }}
          >
            <span className="h-2 w-1 rounded-full bg-amber-400" />
          </div>
        </div>
        <div className="text-[11px]">
          <div className="flex items-center gap-1 font-semibold text-slate-200">
            <Compass className="h-3.5 w-3.5 text-sky-300" />
            <span>{compassHeadingDeg}°</span>
          </div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">
            {cameraMode.replace('_', ' ')}
          </div>
        </div>
      </div>
    </aside>
  );
}
