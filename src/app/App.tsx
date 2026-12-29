import { useEffect } from 'react';
import { X } from 'lucide-react';
import { Fallback2DView } from '../components/fallback/Fallback2DView';
import { CompassMinimap } from '../components/navigation/CompassMinimap';
import { ElevatorPanel } from '../components/navigation/ElevatorPanel';
import { MobileTouchPad, NavigationGuide } from '../components/navigation/NavigationGuide';
import { TopBar } from '../components/navigation/TopBar';
import { ComponentInspectorPanel } from '../components/panels/ComponentInspectorPanel';
import { FloorInspectorPanel } from '../components/panels/FloorInspectorPanel';
import { ProjectManagerModal } from '../components/panels/ProjectManagerModal';
import { TowerArrivalPrompt } from '../components/panels/TowerArrivalPrompt';
import { TowerHoverBadge } from '../components/panels/TowerHoverBadge';
import { IntroOverlay } from '../components/ui/IntroOverlay';
import { LoadingScreen } from '../components/ui/LoadingScreen';
import { useWorldStore } from '../store/useWorldStore';
import { WorldCanvas } from '../three/world/WorldCanvas';

export function App() {
  const urlToast = useWorldStore((s) => s.urlToast);
  const clearUrlToast = useWorldStore((s) => s.clearUrlToast);
  const setReducedMotion = useWorldStore((s) => s.setReducedMotion);
  const handleEscape = useWorldStore((s) => s.handleEscape);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(media.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    media.addEventListener('change', onChange);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleEscape();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      media.removeEventListener('change', onChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleEscape, setReducedMotion]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden overscroll-none bg-[#0b0e14] text-slate-100 select-none">
      <WorldCanvas />
      <TopBar />
      <IntroOverlay />
      <TowerHoverBadge />
      <TowerArrivalPrompt />
      <ElevatorPanel />
      <FloorInspectorPanel />
      <ComponentInspectorPanel />
      <NavigationGuide />
      <MobileTouchPad />
      <CompassMinimap />
      <ProjectManagerModal />
      <Fallback2DView />
      <LoadingScreen />

      {urlToast && (
        <div
          role="status"
          className={`fixed top-14 sm:top-auto sm:bottom-6 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5 text-xs shadow-2xl ${
            urlToast.ok
              ? 'wp-glass-panel border-sky-400/40 text-sky-100'
              : 'wp-glass-panel border-rose-400/50 text-rose-200'
          }`}
        >
          <span>{urlToast.message}</span>
          <button
            type="button"
            onClick={clearUrlToast}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
