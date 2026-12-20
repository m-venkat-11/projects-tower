import { useWorldStore } from '../../store/useWorldStore';

export function LoadingScreen() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const assetStatus = useWorldStore((s) => s.assetStatus);

  if (experienceState !== 'loading') return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#090d14] px-6 text-center"
    >
      <div className="mb-6 flex flex-col items-center gap-2">
        <div className="h-12 w-12 rounded-2xl border border-sky-400/40 bg-sky-400/10 flex items-center justify-center shadow-[0_0_40px_rgba(56,189,248,0.2)]">
          <div className="h-5 w-5 rotate-45 border-2 border-sky-300" />
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-[0.35em] text-slate-100">
          WORLDPORT
        </h1>
        <p className="text-xs tracking-[0.25em] text-sky-300/75">
          THE WORLD IS YOUR PORTFOLIO.
        </p>
      </div>

      <div className="w-full max-w-xs">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
            style={{ width: `${Math.max(8, assetStatus.progress)}%` }}
          />
        </div>
        <p className="mt-2.5 text-xs text-slate-400">{assetStatus.activeLabel}</p>
      </div>
    </div>
  );
}
