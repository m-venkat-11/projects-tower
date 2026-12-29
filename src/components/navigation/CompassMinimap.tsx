import { Compass, Eye, Layers, RotateCcw, Footprints, Building, Shield, Sparkles } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';
import { ARMOR_BAY_INSPECT_POSE } from '../../three/tower/IronManSuit';
import { IRON_SPIDER_INSPECT_POSE } from '../../three/tower/IronSpiderSuit';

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
      useWorldStore.getState().selectFloor(null, false);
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
      className="pointer-events-auto fixed bottom-2 right-2 sm:bottom-3 sm:right-3 z-20 flex max-w-[calc(100vw-5.6rem)] sm:max-w-none items-center gap-1.5 sm:gap-2"
    >
      {/* Compact Camera & Structure Actions */}
      <div className="wp-glass-panel flex h-8 sm:h-auto items-center gap-0.5 sm:gap-1 overflow-x-auto no-scrollbar sm:overflow-visible rounded-xl p-1 text-[11px]">
        <button
          type="button"
          onClick={enterTower}
          aria-label="Enter Tower"
          className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 font-medium text-sky-200 ring-1 ring-sky-400/35 transition hover:bg-sky-500/30"
          title="Enter Main Tower Entrance"
        >
          <Building className="h-3.5 w-3.5" />
          <span className="text-[10px] sm:text-[11px]">Enter</span>
        </button>

        <button
          type="button"
          onClick={() => {
            useWorldStore.getState().selectFloor(5, false);
            requestCameraTransition(ARMOR_BAY_INSPECT_POSE, 'focus_object');
          }}
          aria-label="View Rooftop Armor Bay"
          className="flex shrink-0 items-center gap-1 rounded-lg bg-rose-500/20 px-2 py-1 font-medium text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-rose-500/30"
          title="Fly to Rooftop Stark Armor Bay (Iron Man Suit)"
        >
          <Shield className="h-3.5 w-3.5 text-amber-300" />
          <span className="text-[10px] sm:text-[11px]">Suit</span>
        </button>

        <button
          type="button"
          onClick={() => {
            useWorldStore.getState().selectFloor(0, false);
            requestCameraTransition(IRON_SPIDER_INSPECT_POSE, 'focus_object');
          }}
          aria-label="View Iron Spider Glass Showcase"
          className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-500/15 px-2 py-1 font-medium text-rose-200 ring-1 ring-rose-400/40 transition hover:bg-rose-500/25"
          title="Inspect Ground Floor Iron Spider Glass Cupboard"
        >
          <Sparkles className="h-3.5 w-3.5 text-rose-300" />
          <span className="text-[10px] sm:text-[11px]">Spider</span>
        </button>

        <button
          type="button"
          onClick={toggleExplodeTower}
          disabled={towerExplodedState === 'expanding' || towerExplodedState === 'collapsing'}
          aria-label={towerExplodedState === 'idle' ? 'Explode Tower' : 'Assemble Tower'}
          className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
            towerExplodedState !== 'idle'
              ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="Toggle Tower Exploded Architectural View (E)"
        >
          <Layers className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{towerExplodedState === 'idle' ? 'Explode' : 'Assemble'}</span>
        </button>

        <button
          type="button"
          onClick={toggleExploreMode}
          aria-label="Toggle Street Walk Mode"
          className={`flex shrink-0 items-center gap-1 rounded-lg px-1.5 sm:px-2 py-1 font-medium transition ${
            cameraMode === 'first_person'
              ? 'bg-sky-400/25 text-sky-200 ring-1 ring-sky-400/40'
              : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
          }`}
          title="Switch between Orbit and Street-Level First-Person View"
        >
          {cameraMode === 'first_person' ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <Footprints className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={resetCamera}
          aria-label="Reset Camera View"
          className="flex shrink-0 items-center gap-1 rounded-lg px-1.5 py-1 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
          title="Reset Camera to Skyline Overview (R)"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Slim Circular Compass Pill */}
      <div className="wp-glass-panel hidden items-center gap-2 rounded-xl px-2.5 py-1 sm:flex">
        <div className="relative flex h-7 w-7 items-center justify-center rounded-full border border-sky-400/35 bg-slate-950/75">
          <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
          <div
            className="absolute inset-0.5 flex items-start justify-center"
            style={{ transform: `rotate(${compassHeadingDeg}deg)` }}
          >
            <span className="h-1.5 w-0.5 rounded-full bg-amber-400" />
          </div>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-medium text-slate-200">
          <Compass className="h-3 w-3 text-sky-300" />
          <span>{compassHeadingDeg}°</span>
        </div>
      </div>
    </aside>
  );
}
