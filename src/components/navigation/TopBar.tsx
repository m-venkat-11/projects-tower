import { Building2, Compass, Layers, Moon, Sun, Sunrise, Accessibility } from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';
import type { QualityPreset, TimeOfDay } from '../../types/worldport';

export function TopBar() {
  const settings = useWorldStore((s) => s.settings);
  const profile = useWorldStore((s) => s.profile);
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const setTimeOfDay = useWorldStore((s) => s.setTimeOfDay);
  const setQualityPreset = useWorldStore((s) => s.setQualityPreset);
  const toggle2DFallback = useWorldStore((s) => s.toggle2DFallback);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);
  const resetCamera = useWorldStore((s) => s.resetCamera);

  const timeOptions: { id: TimeOfDay; label: string; icon: typeof Sun }[] = [
    { id: 'golden_hour', label: 'Sunset', icon: Sunrise },
    { id: 'daylight', label: 'Day', icon: Sun },
    { id: 'twilight', label: 'Night', icon: Moon },
  ];

  const qualityOptions: QualityPreset[] = ['ULTRA', 'BALANCED', 'LITE'];

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-3 p-4 md:px-6">
      {/* TOP LEFT: WORLDPORT LOGO */}
      <button
        type="button"
        onClick={resetCamera}
        className="pointer-events-auto wp-glass-panel group flex items-center gap-3 rounded-xl px-4 py-2.5 text-left transition hover:border-sky-300/40"
        title="Return to WORLDPORT Skyline Overview"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400/25 to-blue-600/30 text-sky-300 ring-1 ring-sky-400/35">
          <Building2 className="h-5 w-5" />
        </span>
        <div>
          <div className="text-sm font-semibold tracking-[0.24em] text-slate-100">
            {settings.worldName}
          </div>
          <div className="text-[10px] font-medium tracking-[0.18em] text-sky-300/80">
            {settings.tagline}
          </div>
        </div>
      </button>

      {/* TOP RIGHT: NAVIGATION + ENVIRONMENT CONTROLS */}
      <nav
        aria-label="Primary portfolio navigation"
        className="pointer-events-auto wp-glass-panel flex flex-wrap items-center gap-1.5 rounded-xl p-1.5 text-xs"
      >
        <button
          type="button"
          onClick={() => selectFloor(0, true)}
          className="rounded-lg px-3 py-1.5 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          About
        </button>
        <button
          type="button"
          onClick={() => selectFloor(1, true)}
          className="rounded-lg px-3 py-1.5 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          Projects
        </button>
        <button
          type="button"
          onClick={() => selectFloor(5, true)}
          className="rounded-lg px-3 py-1.5 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          Contact
        </button>
        <button
          type="button"
          onClick={() => launchExternalUrl(profile.contact.resumeUrl)}
          className="rounded-lg bg-sky-400/15 px-3 py-1.5 font-medium text-sky-200 ring-1 ring-sky-400/30 transition hover:bg-sky-400/25"
        >
          Resume
        </button>

        <span className="mx-1 h-4 w-px bg-slate-700/80" aria-hidden="true" />

        {/* Time of Day switcher */}
        <div className="hidden items-center gap-1 sm:flex" role="group" aria-label="Atmosphere lighting">
          {timeOptions.map(({ id, label, icon: Icon }) => {
            const active = settings.timeOfDay === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTimeOfDay(id)}
                className={`flex items-center gap-1 rounded-lg px-2 py-1.5 transition ${
                  active
                    ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                }`}
                title={`Switch lighting to ${label}`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Quality switcher */}
        <label className="hidden items-center gap-1.5 rounded-lg px-2 py-1 text-slate-300 md:flex">
          <Layers className="h-3.5 w-3.5 text-sky-300" />
          <select
            aria-label="Rendering quality preset"
            value={settings.qualityPreset}
            onChange={(e) => setQualityPreset(e.target.value as QualityPreset)}
            className="bg-transparent text-xs font-medium text-slate-200 outline-none cursor-pointer"
          >
            {qualityOptions.map((q) => (
              <option key={q} value={q} className="bg-[#0e1726] text-slate-100">
                {q}
              </option>
            ))}
          </select>
        </label>

        {/* Accessible 2D Portfolio Toggle */}
        <button
          type="button"
          onClick={toggle2DFallback}
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium transition ${
            experienceState === 'fallback_2d'
              ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
          title="Switch between 3D World and 2D Accessible Portfolio"
        >
          {experienceState === 'fallback_2d' ? (
            <>
              <Compass className="h-3.5 w-3.5" />
              <span>3D World</span>
            </>
          ) : (
            <>
              <Accessibility className="h-3.5 w-3.5" />
              <span>2D View</span>
            </>
          )}
        </button>
      </nav>
    </header>
  );
}
