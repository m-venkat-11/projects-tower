import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Layers, Minimize2, Sparkles } from 'lucide-react';
import { TOWER_FLOORS, computeProjectInspectCameraPose } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';

export function ComponentInspectorPanel() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const projects = useWorldStore((s) => s.projects);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const selectedComponentId = useWorldStore((s) => s.selectedComponentId);
  const projectExplodedState = useWorldStore((s) => s.projectExplodedState);
  const setProjectExplodedState = useWorldStore((s) => s.setProjectExplodedState);
  const selectComponent = useWorldStore((s) => s.selectComponent);
  const inspectProject = useWorldStore((s) => s.inspectProject);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const exitTowerToCity = useWorldStore((s) => s.exitTowerToCity);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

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

  const activeComponent = project.components.find((c) => c.id === selectedComponentId) ?? null;
  const isBusy = projectExplodedState === 'expanding' || projectExplodedState === 'collapsing';
  const prevProject = projects[(projectIdx - 1 + projects.length) % projects.length];
  const nextProject = projects[(projectIdx + 1) % projects.length];
  const floorInfo = TOWER_FLOORS.find((f) => f.index === project.floorIndex);
  const floorCode = floorInfo?.code ?? 'F1';
  const bayCode = `BAY ${String(projectIdx + 1).padStart(2, '0')} / ${projects.length}`;

  const handleBackToComponents = () => {
    selectComponent(null);
    requestCameraTransition(
      computeProjectInspectCameraPose(project.anchorPosition, [0, 0, 0], false, project.floorIndex),
      'focus_object'
    );
  };

  return (
    <aside
      aria-label="Project deconstruction panel"
      className="pointer-events-auto fixed right-4 top-20 z-25 w-[calc(100%-2rem)] max-w-sm max-h-[calc(100vh-11rem)] overflow-y-auto wp-glass-panel rounded-2xl p-5 shadow-2xl"
    >
      {/* Header & Navigation Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded bg-sky-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-sky-300">
          {bayCode} · {floorCode} ({floorInfo?.title ?? 'Tower'})
        </span>
        <div className="flex gap-1.5 text-[11px]">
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

      <div className="mt-2.5 text-[11px] font-medium text-sky-300">
        {project.categoryLabel ?? project.category}
      </div>
      <h2 className="mt-0.5 text-lg font-semibold text-white">{project.name}</h2>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{project.description}</p>

      {/* Authentic Key Features from Project Portfolio */}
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

      {/* Primary Website Launch Button + Explode / Collapse Controls */}
      <div className="mt-3.5 space-y-2">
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
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30 disabled:opacity-50"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              Collapse Object
            </button>
          )}
        </div>
      </div>

      {/* Focused Component View OR Component List */}
      {activeComponent ? (
        <div className="mt-4 space-y-3 border-t border-slate-700/60 pt-4">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-sky-300">
              Selected Component
            </span>
            <button
              type="button"
              onClick={handleBackToComponents}
              className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to components
            </button>
          </div>

          <div className="rounded-xl border border-sky-400/35 bg-slate-900/80 p-3.5">
            <h3 className="text-base font-semibold text-white">{activeComponent.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {activeComponent.description}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {activeComponent.technologies.map((tech) => (
                <span
                  key={tech}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-sky-200"
                >
                  {tech}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => launchExternalUrl(activeComponent.destinationUrl)}
              className="mt-3.5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500/25 px-3 py-2 text-xs font-semibold text-sky-100 ring-1 ring-sky-400/45 hover:bg-sky-500/35"
            >
              LAUNCH WEBSITE
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-2 border-t border-slate-700/60 pt-4">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider">
              <Layers className="h-3.5 w-3.5 text-sky-300" />
              3D Assembly Modules ({project.components.length})
            </span>
          </div>

          {project.components.map((comp) => (
            <div
              key={comp.id}
              className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-2.5 flex items-center justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => {
                  if (projectExplodedState === 'idle') {
                    setProjectExplodedState('expanding');
                  }
                  selectComponent(comp.id);
                  requestCameraTransition(
                    computeProjectInspectCameraPose(
                      project.anchorPosition,
                      comp.expandedTransform.position,
                      true,
                      project.floorIndex
                    ),
                    'focus_object'
                  );
                }}
                className="min-w-0 flex-1 text-left"
              >
                <div className="truncate text-xs font-semibold text-white hover:text-sky-200">
                  {comp.name}
                </div>
                <div className="truncate text-[10px] text-slate-400">{comp.description}</div>
              </button>

              <button
                type="button"
                onClick={() => launchExternalUrl(comp.destinationUrl)}
                aria-label={`Launch ${comp.name}`}
                className="shrink-0 rounded-lg bg-sky-500/15 p-1.5 text-sky-300 hover:bg-sky-500/30"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {/* Smooth Bay Stepper Across All 14 Tower Projects */}
          <div className="pt-2 flex gap-2">
            <button
              type="button"
              onClick={() => inspectProject(prevProject.id)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-300 hover:border-sky-400/40 hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev Bay
            </button>
            <button
              type="button"
              onClick={() => inspectProject(nextProject.id)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-300 hover:border-sky-400/40 hover:text-white"
            >
              Next Bay
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => inspectProject(null)}
            className="mt-1 w-full rounded-lg border border-slate-700 py-1.5 text-[11px] text-slate-400 hover:text-white"
          >
            Back to {floorCode} Overview
          </button>
        </div>
      )}
    </aside>
  );
}
