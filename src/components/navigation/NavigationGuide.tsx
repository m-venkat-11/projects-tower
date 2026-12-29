import { useState } from 'react';
import { HelpCircle, Keyboard, ChevronDown, ChevronUp } from 'lucide-react';
import { useWorldStore, worldRuntime } from '../../store/useWorldStore';

export function NavigationGuide() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const [collapsed, setCollapsed] = useState(true);

  if (experienceState === 'loading' || experienceState === 'intro' || experienceState === 'fallback_2d') {
    return null;
  }

  return (
    <aside
      aria-label="Navigation instructions"
      className="pointer-events-auto fixed bottom-4 left-4 z-20 hidden md:block"
    >
      <div className="wp-glass-subtle rounded-xl text-xs text-slate-300 shadow-lg">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex w-full items-center justify-between gap-4 px-3.5 py-2 text-left font-medium text-slate-200 hover:text-sky-200"
        >
          <span className="flex items-center gap-2">
            <Keyboard className="h-3.5 w-3.5 text-sky-300" />
            Controls
          </span>
          {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {!collapsed && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-slate-700/60 px-3.5 py-2.5 text-[11px]">
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">WASD</kbd> Move
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">Drag</kbd> 360° Look
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">Scroll</kbd> Zoom
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">Click</kbd> Inspect
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">0–5</kbd> Floors
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">E</kbd> Explode
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">R</kbd> Reset Cam
            </div>
            <div>
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 text-sky-200">ESC</kbd> Back
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

export function MobileTouchPad() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const resetCamera = useWorldStore((s) => s.resetCamera);
  const [padOpen, setPadOpen] = useState(false);
  const [thumbOffset, setThumbOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  if (experienceState === 'loading' || experienceState === 'intro' || experienceState === 'fallback_2d') {
    return null;
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const touch = e.touches[0];
    if (!touch) return;
    const rawX = ((touch.clientX - rect.left) / rect.width) * 2 - 1;
    const rawY = -(((touch.clientY - rect.top) / rect.height) * 2 - 1);
    const len = Math.hypot(rawX, rawY);
    const clampedX = len > 1 ? rawX / len : rawX;
    const clampedY = len > 1 ? rawY / len : rawY;
    setThumbOffset({ x: clampedX * 22, y: -clampedY * 22 });
    worldRuntime.navigation.setVirtualJoystick(clampedX, clampedY);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setThumbOffset({ x: 0, y: 0 });
    worldRuntime.navigation.setVirtualJoystick(0, 0);
  };

  return (
    <div className="pointer-events-auto fixed bottom-2 left-2 z-20 flex items-end gap-2 md:hidden">
      {padOpen ? (
        <div className="wp-glass-panel fixed bottom-[5.65rem] left-2 z-35 flex flex-col items-center gap-1.5 rounded-2xl p-2 shadow-2xl">
          <div
            role="application"
            aria-label="Virtual movement joystick"
            onTouchStart={handleTouchMove}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            className="relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-sky-400/35 bg-slate-900/85"
          >
            <div
              className="h-8 w-8 rounded-full bg-sky-400/50 ring-1 ring-sky-300 shadow"
              style={{ transform: `translate(${thumbOffset.x}px, ${thumbOffset.y}px)` }}
            />
          </div>
          <div className="flex gap-1.5 text-[10px]">
            <button
              type="button"
              onClick={resetCamera}
              className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setPadOpen(false)}
              className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-400"
            >
              Close
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setPadOpen(true)}
          className="wp-glass-panel flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium text-sky-200"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Move
        </button>
      )}
    </div>
  );
}
