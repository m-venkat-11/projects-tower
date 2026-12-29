import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, Minimize2, Pencil, Sparkles } from 'lucide-react';
import { TOWER_FLOORS, computeProjectInspectCameraPose } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';

export function ComponentInspectorPanel() {
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  );
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const projects = useWorldStore((s) => s.projects);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const projectExplodedState = useWorldStore((s) => s.projectExplodedState);
  const setProjectExplodedState = useWorldStore((s) => s.setProjectExplodedState);
  const selectComponent = useWorldStore((s) => s.selectComponent);
  const inspectProject = useWorldStore((s) => s.inspectProject);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);
  const openProjectManager = useWorldStore((s) => s.openProjectManager);
  const exitTowerToCity = useWorldStore((s) => s.exitTowerToCity);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);

  // Never expose project details outside the tower interior states
  if (
    !selectedProjectId ||
    selectedFloorIndex === null ||
    experienceState === 'city' ||
    experienceState === 'intro' ||
    experienceState === 'loading' ||
    experienceState === 'fallback_2d'
  ) {
    return null;
  }

  const projectIdx = projects.findIndex((p) => p.id === selectedProjectId);
  const project = projectIdx >= 0 ? projects[projectIdx] : null;
  if (!project) return null;

  const isBusy = projectExplodedState === 'expanding' || projectExplodedState === 'collapsing';
  const prevProject = projects[(projectIdx - 1 + projects.length) % projects.length];
  const nextProject = projects[(projectIdx + 1) % projects.length];
  const floorInfo = TOWER_FLOORS.find((f) => f.index === project.floorIndex);
  const floorCode = floorInfo?.code ?? 'F1';
  const bayCode = `BAY ${String(projectIdx + 1).padStart(2, '0')} / ${projects.length}`;

  return (
    <aside
      aria-label="Project details panel"
      className={`pointer-events-auto wp-scroll fixed bottom-[5.5rem] inset-x-2 md:inset-x-auto md:bottom-auto md:right-3 md:top-20 z-25 md:w-[282px] ${
        collapsed ? 'max-h-32' : 'max-h-[42dvh] md:max-h-[calc(100vh-12rem)] overflow-y-auto'
      } wp-glass-panel rounded-2xl p-2.5 sm:p-4 shadow-2xl transition-all`}
    >
      {/* Header & Navigation Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="rounded bg-sky-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300 text-left"
        >
          {bayCode} · {floorCode} ({floorInfo?.title ?? 'Tower'})
        </button>
        <div className="flex gap-1 text-[11px]">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expand Project Details' : 'Minimize Project Details'}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-700 px-1.5 py-1 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => openProjectManager(project.id)}
            aria-label="Edit project"
            className="rounded-lg border border-slate-700 px-1.5 py-1 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => selectFloor(project.floorIndex, true)}
            className="rounded-lg border border-slate-700 px-2 py-1 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            {floorCode}
          </button>
          <button
            type="button"
            onClick={exitTowerToCity}
            className="rounded-lg border border-slate-700 px-2 py-1 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            City
          </button>
        </div>
      </div>

      {collapsed ? (
        <div className="mt-2 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 truncate text-sm font-semibold text-white">{project.name}</h2>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => inspectProject(prevProject.id)}
                aria-label="Prev Project"
                className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-sky-400/40 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => inspectProject(nextProject.id)}
                aria-label="Next Project"
                className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-sky-400/40 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {projectExplodedState === 'idle' ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setProjectExplodedState('expanding')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Deconstruct
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  selectComponent(null);
                  setProjectExplodedState('collapsing');
                  requestCameraTransition(
                    computeProjectInspectCameraPose(
                      project.anchorPosition,
                      [0, 0, 0],
                      false,
                      project.floorIndex,
                      project.anchorRotationY ?? Math.PI / 2
                    ),
                    'focus_object'
                  );
                }}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30 disabled:opacity-50"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                Assemble
              </button>
            )}
            <button
              type="button"
              onClick={() => launchExternalUrl(project.primaryUrl)}
              className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              Open Link
              <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-2.5 text-[11px] font-medium text-sky-300">
            {project.categoryLabel ?? project.category}
          </div>
          <h2 className="mt-0.5 text-lg font-semibold text-white">{project.name}</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{project.description}</p>

      {/* Key Features from Project Portfolio */}
      {project.features && project.features.length > 0 && (
        <div className="mt-3 rounded-xl border border-slate-700/60 bg-slate-900/55 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Key Features
          </div>
          <ul className="mt-1.5 space-y-1">
            {project.features.map((feat) => (
              <li key={feat} className="flex items-start gap-1.5 text-[11px] text-slate-200">
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-sky-300" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Primary Website Launch Link + Clean 3D Inspection Controls */}
      <div className="mt-3.5 space-y-2.5">
        <div className="rounded-xl border border-sky-400/30 bg-sky-950/35 p-2.5">
          <div className="truncate px-1 pb-2 font-mono text-[10px] text-sky-200/85">
            {project.primaryUrl}
          </div>
          <button
            type="button"
            onClick={() => launchExternalUrl(project.primaryUrl)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(56,189,248,0.28)] transition hover:brightness-110"
          >
            Open Project Link
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex gap-2">
          {projectExplodedState === 'idle' ? (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setProjectExplodedState('expanding')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/25 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Deconstruct Object
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                selectComponent(null);
                setProjectExplodedState('collapsing');
                requestCameraTransition(
                  computeProjectInspectCameraPose(
                    project.anchorPosition,
                    [0, 0, 0],
                    false,
                    project.floorIndex,
                    project.anchorRotationY ?? Math.PI / 2
                  ),
                  'focus_object'
                );
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30 disabled:opacity-50"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Collapse Object
            </button>
          )}
        </div>
      </div>

      {/* Smooth Bay Navigation Footer */}
      <div className="mt-4 space-y-2 border-t border-slate-700/60 pt-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => inspectProject(prevProject.id)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev Project
          </button>
          <button
            type="button"
            onClick={() => inspectProject(nextProject.id)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            Next Project
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => inspectProject(null)}
          className="w-full rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-400 hover:text-white"
        >
          Back to {floorCode} Overview
        </button>
      </div>
        </>
      )}
    </aside>
  );
}
