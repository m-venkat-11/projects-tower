import { ArrowRight, FastForward } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';

export function IntroOverlay() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const settings = useWorldStore((s) => s.settings);
  const enterWorld = useWorldStore((s) => s.enterWorld);
  const skipIntro = useWorldStore((s) => s.skipIntro);

  if (experienceState !== 'intro') return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-6 md:p-10">
      <div className="h-12" />

      <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
        <div className="pointer-events-auto wp-glass-panel rounded-3xl px-8 py-7 md:px-12 md:py-9">
          <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-sky-300">
            Interactive 3D Portfolio District
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-[0.22em] text-white md:text-5xl">
            {settings.worldName}
          </h1>
          <p className="mt-2.5 text-xs font-medium tracking-[0.26em] text-sky-200/85 md:text-sm">
            {settings.tagline}
          </p>
          <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-slate-300">
            Explore a 360-degree Manhattan skyline, approach the central architectural tower, tour its glass floors, and deconstruct live projects into interactive modules.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={enterWorld}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white shadow-[0_0_30px_rgba(56,189,248,0.35)] transition hover:brightness-110"
            >
              ENTER WORLD
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={skipIntro}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-900/70 px-4 py-3 text-xs font-medium text-slate-300 transition hover:border-sky-400/50 hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5" />
              Skip Intro
            </button>
          </div>
        </div>
      </div>

      <div className="text-center text-[11px] tracking-[0.18em] text-slate-400/90">
        MIDTOWN SECTOR · 360° REAL-TIME WEBGL ARCHITECTURE
      </div>
    </div>
  );
}
