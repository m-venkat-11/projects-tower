import { useState } from 'react';
import {
  Accessibility,
  Building2,
  Compass,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';
import type { QualityPreset, TimeOfDay } from '../../types/worldport';

export function TopBar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const settings = useWorldStore((s) => s.settings);
  const profile = useWorldStore((s) => s.profile);
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const setTimeOfDay = useWorldStore((s) => s.setTimeOfDay);
  const setQualityPreset = useWorldStore((s) => s.setQualityPreset);
  const toggle2DFallback = useWorldStore((s) => s.toggle2DFallback);
  const openProjectManager = useWorldStore((s) => s.openProjectManager);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);
  const resetCamera = useWorldStore((s) => s.resetCamera);

  const timeOptions: { id: TimeOfDay; label: string; icon: typeof Sun }[] = [
    { id: 'daylight', label: 'Daylight', icon: Sun },
    { id: 'golden_hour', label: 'Golden', icon: Sunrise },
    { id: 'blue_hour', label: 'Blue Hour', icon: Sunset },
    { id: 'twilight', label: 'Night', icon: Moon },
  ];

  const qualityOptions: { id: QualityPreset; label: string }[] = [
    { id: 'ULTRA', label: 'Ultra' },
    { id: 'BALANCED', label: 'Balanced' },
    { id: 'LITE', label: 'Lite' },
  ];

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 p-2 sm:p-2.5 md:px-4">
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="pointer-events-auto fixed inset-0 z-30 md:hidden"
        />
      )}

      {/* TOP LEFT: COMPACT WORLDPORT MARK */}
      <button
        type="button"
        onClick={() => {
          setMobileMenuOpen(false);
          resetCamera();
        }}
        className="pointer-events-auto relative z-40 wp-glass-panel group flex shrink-0 items-center gap-1.5 sm:gap-2 rounded-xl px-2 sm:px-2.5 py-1.5 text-left transition hover:border-sky-300/40"
        title="Return to WORLDPORT Skyline Overview"
      >
        <span className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400/25 to-blue-600/30 text-sky-300 ring-1 ring-sky-400/35">
          <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        </span>
        <span className="text-[10px] sm:text-xs font-semibold tracking-[0.14em] sm:tracking-[0.22em] text-slate-100">
          {settings.worldName}
        </span>
      </button>

      {/* TOP RIGHT: SINGLE-ROW RESPONSIVE NAVIGATION + ENVIRONMENT CONTROLS */}
      <nav
        aria-label="Primary portfolio navigation"
        className="pointer-events-auto wp-glass-panel relative z-40 flex items-center gap-0.5 sm:gap-1 rounded-xl p-1 text-[11px]"
      >
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            selectFloor(0, true);
          }}
          className="hidden sm:inline-flex rounded-lg px-2.5 py-1 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          About
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            selectFloor(1, true);
          }}
          className="rounded-lg px-2 sm:px-2.5 py-1 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          Projects
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            selectFloor(5, true);
          }}
          className="hidden sm:inline-flex rounded-lg px-2.5 py-1 font-medium text-slate-200 transition hover:bg-sky-400/15 hover:text-sky-200"
        >
          Contact
        </button>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            launchExternalUrl(profile.contact.resumeUrl || profile.contact.github);
          }}
          className="rounded-lg bg-sky-400/15 px-2 sm:px-2.5 py-1 font-medium text-sky-200 ring-1 ring-sky-400/30 transition hover:bg-sky-400/25"
        >
          {profile.contact.resumeUrl ? 'Resume' : 'GitHub'}
        </button>

        <span className="mx-0.5 sm:mx-1 h-4 w-px bg-slate-700/80" aria-hidden="true" />

        {/* Desktop Time of Day switcher */}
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
                <span className="hidden xl:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Desktop Rendering Quality Profile switcher */}
        <div
          className="hidden items-center gap-0.5 rounded-lg bg-slate-950/45 p-0.5 md:flex"
          role="group"
          aria-label="Rendering quality preset"
        >
          <Sparkles className="mx-1 h-3 w-3 text-sky-300/80" aria-hidden="true" />
          {qualityOptions.map(({ id, label }) => {
            const active = settings.qualityPreset === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setQualityPreset(id)}
                className={`rounded-md px-1.5 py-1 text-[10px] font-medium transition ${
                  active
                    ? 'bg-sky-400/25 text-sky-100 ring-1 ring-sky-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title={`${label} rendering profile`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            openProjectManager(null);
          }}
          aria-label="Manage and add projects"
          title="Add or Manage Dynamic Tower Projects"
          className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 font-medium text-emerald-200 ring-1 ring-emerald-400/35 transition hover:bg-emerald-500/25"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Add</span>
        </button>

        {/* Accessible 2D Portfolio Toggle */}
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            toggle2DFallback();
          }}
          aria-label={experienceState === 'fallback_2d' ? '3D World' : '2D View'}
          className={`flex items-center gap-1 rounded-lg px-2 sm:px-2.5 py-1 sm:py-1.5 font-medium transition ${
            experienceState === 'fallback_2d'
              ? 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
          }`}
          title="Switch between 3D World and 2D Accessible Portfolio"
        >
          {experienceState === 'fallback_2d' ? (
            <>
              <Compass className="h-3.5 w-3.5" />
              <span>
                3D{' '}
                <span className="hidden md:inline">World</span>
              </span>
            </>
          ) : (
            <>
              <Accessibility className="h-3.5 w-3.5" />
              <span>
                2D{' '}
                <span className="hidden md:inline">View</span>
              </span>
            </>
          )}
        </button>

        {/* Mobile Quick Navigation Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-expanded={mobileMenuOpen}
          aria-label="Quick menu and lighting settings"
          className={`inline-flex sm:hidden items-center justify-center rounded-lg p-1.5 transition ${
            mobileMenuOpen
              ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40'
              : 'text-slate-300 hover:bg-slate-800/70'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>

        {mobileMenuOpen && (
          <div className="wp-glass-panel absolute right-0 top-12 z-40 w-60 rounded-2xl p-3 shadow-2xl sm:hidden">
            <div className="grid grid-cols-2 gap-1.5 sm:hidden mb-2.5 pb-2.5 border-b border-slate-700/60">
              <button
                type="button"
                onClick={() => {
                  selectFloor(0, true);
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-200"
              >
                About (GF)
              </button>
              <button
                type="button"
                onClick={() => {
                  selectFloor(5, true);
                  setMobileMenuOpen(false);
                }}
                className="rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-200"
              >
                Contact (TF)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openProjectManager(null);
                }}
                className="col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35"
              >
                <Plus className="h-3.5 w-3.5" /> Add / Manage Projects
              </button>
            </div>

            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Lighting
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {timeOptions.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTimeOfDay(id)}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-medium ${
                    settings.timeOfDay === id
                      ? 'bg-sky-400/25 text-sky-100 ring-1 ring-sky-400/45'
                      : 'bg-slate-900/70 text-slate-300'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Render Quality
            </div>
            <div className="mt-1 grid grid-cols-3 gap-1" role="group" aria-label="Mobile rendering quality preset">
              {qualityOptions.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setQualityPreset(id)}
                  className={`rounded-lg py-1.5 text-[10px] font-medium ${
                    settings.qualityPreset === id
                      ? 'bg-sky-400/25 text-sky-100 ring-1 ring-sky-400/45'
                      : 'bg-slate-900/70 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
