import { useState } from 'react';
import { ArrowLeft, Box, ChevronDown, ChevronUp, ExternalLink, Eye, Pencil, Plus, Shield, Sparkles } from 'lucide-react';
import { TOWER_FLOORS } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';
import { ARMOR_BAY_INSPECT_POSE } from '../../three/tower/IronManSuit';
import { IRON_SPIDER_INSPECT_POSE } from '../../three/tower/IronSpiderSuit';
import { getFloorPagesInfo } from '../../utils/projectLayout';

export function FloorInspectorPanel() {
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const experienceState = useWorldStore((s) => s.experienceState);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const selectedProjectId = useWorldStore((s) => s.selectedProjectId);
  const profile = useWorldStore((s) => s.profile);
  const projects = useWorldStore((s) => s.projects);
  const floorPageByIndex = useWorldStore((s) => s.floorPageByIndex);
  const setFloorPage = useWorldStore((s) => s.setFloorPage);
  const openProjectManager = useWorldStore((s) => s.openProjectManager);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const exitTowerToCity = useWorldStore((s) => s.exitTowerToCity);
  const inspectProject = useWorldStore((s) => s.inspectProject);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);

  if (
    selectedFloorIndex === null ||
    selectedProjectId !== null ||
    experienceState === 'fallback_2d' ||
    experienceState === 'loading' ||
    experienceState === 'intro'
  ) {
    return null;
  }

  const floor = TOWER_FLOORS.find((f) => f.index === selectedFloorIndex);
  if (!floor) return null;

  const { floorProjects: activeFloorProjects, totalPages: activeFloorTotalPages } = getFloorPagesInfo(
    projects,
    floor.index
  );
  const activePage = Math.min(floorPageByIndex[floor.index] ?? 0, activeFloorTotalPages - 1);
  const isGalleryFloor = floor.index >= 1 && floor.index <= 4;

  return (
    <aside
      aria-label={`${floor.title} Floor Information`}
      className={`pointer-events-auto wp-scroll fixed bottom-[5.65rem] inset-x-2 md:inset-x-auto md:bottom-auto md:right-3 md:top-20 z-25 md:w-[274px] ${
        collapsed ? 'max-h-20' : 'max-h-[40dvh] md:max-h-[calc(100vh-12rem)] overflow-y-auto'
      } wp-glass-panel rounded-2xl p-2.5 sm:p-3.5 shadow-2xl transition-all`}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex min-w-0 flex-1 flex-col items-start text-left"
        >
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-300">
            {floor.code} · {floor.title}
          </span>
          {collapsed ? (
            <span className="mt-0.5 truncate text-[10px] text-slate-300">
              Tap to view details
            </span>
          ) : (
            <h2 className="mt-1.5 text-sm font-semibold text-white">{floor.subtitle}</h2>
          )}
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? 'Expand Floor Panel' : 'Minimize Floor Panel'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900/70 p-1.5 text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={exitTowerToCity}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300 hover:border-sky-400/40 hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" />
            City
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{floor.summary}</p>

          {isGalleryFloor && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => openProjectManager(null)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-200 ring-1 ring-emerald-400/35 hover:bg-emerald-500/30"
              >
                <Plus className="h-3 w-3" /> Add Project
              </button>
              {activeFloorTotalPages > 1 && (
                <div className="flex items-center gap-1 text-[10px]">
                  {Array.from({ length: activeFloorTotalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setFloorPage(floor.index, idx)}
                      className={`rounded-md px-1.5 py-0.5 font-semibold ${
                        idx === activePage
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Wing {idx + 1}
                    </button>
                  ))}
                </div>
              )}
              <span className="font-mono text-[10px] text-slate-400">
                {activeFloorProjects.length} total
              </span>
            </div>
          )}

          <div className="mt-2.5 flex gap-1.5">
            <button
              type="button"
              onClick={() => selectFloor(floor.index, false)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900/60 px-2 py-1 text-[10px] text-slate-200 hover:border-sky-400/40"
            >
              <Eye className="h-3 w-3 text-sky-300" />
              Exterior Frame
            </button>
            <button
              type="button"
              onClick={() => selectFloor(floor.index, true)}
              className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-[10px] font-medium text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
            >
              Interior View
            </button>
          </div>

          {/* Floor-specific real portfolio data */}
          <div className="mt-3 space-y-2.5 border-t border-slate-700/60 pt-3 text-xs">
        {floor.index === 0 && (
          <>
            <div>
              <div className="font-semibold text-white">{profile.name}</div>
              <div className="text-[11px] text-sky-300">{profile.role}</div>
              <p className="mt-1.5 text-slate-300 leading-relaxed">{profile.bio}</p>
            </div>
            <button
              type="button"
              onClick={() => useWorldStore.getState().requestCameraTransition(IRON_SPIDER_INSPECT_POSE, 'focus_object')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600/30 to-sky-500/25 px-3 py-2 text-[11px] font-semibold text-amber-100 ring-1 ring-rose-400/45 transition hover:from-rose-600/40 hover:to-sky-500/35"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              View Iron Spider Glass Showcase
            </button>
            <div className="space-y-1.5">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Project Focus Domains
              </h3>
              {profile.skills.map((grp) => (
                <div key={grp.group} className="rounded-lg bg-slate-900/60 px-2.5 py-2">
                  <div className="text-[10px] font-semibold text-sky-300">{grp.group}</div>
                  <div className="mt-1 text-[10px] text-slate-300">{grp.items.join(' · ')}</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {profile.contact.github && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.github)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-[10px] font-medium text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/25"
                >
                  GitHub <ExternalLink className="h-3 w-3" />
                </button>
              )}
              {profile.contact.website && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.website)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 text-[10px] text-slate-200 hover:border-sky-400/40"
                >
                  Digital Hub <ExternalLink className="h-3 w-3" />
                </button>
              )}
            </div>
          </>
        )}

        {floor.index === 1 ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tower Project Directory ({projects.length})
              </h3>
              <span className="rounded bg-sky-400/10 px-2 py-0.5 text-[10px] text-sky-300">
                Floors F1–F4
              </span>
            </div>

            {TOWER_FLOORS.map((tf) => {
              const items = projects.filter((p) => p.floorIndex === tf.index);
              if (items.length === 0) return null;
              return (
                <div key={tf.key} className="space-y-2">
                  <div className="flex items-center justify-between pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                    <span>
                      {tf.code} · {tf.title}
                    </span>
                    <span className="text-sky-300">{items.length} bays</span>
                  </div>
                  {items.map((proj) => {
                    const bayNumber = String(projects.findIndex((p) => p.id === proj.id) + 1).padStart(2, '0');
                    return (
                      <div
                        key={proj.id}
                        className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-3 transition hover:border-sky-400/35"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                            Bay {bayNumber} · {proj.categoryLabel ?? proj.category}
                          </span>
                        </div>
                        <div className="mt-1 font-semibold text-white">{proj.name}</div>
                        <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                          {proj.description}
                        </p>
                        {proj.features && proj.features.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {proj.features.slice(0, 3).map((feat) => (
                              <span
                                key={feat}
                                className="rounded bg-slate-800/85 px-1.5 py-0.5 text-[10px] text-slate-300"
                              >
                                {feat}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="mt-2.5 flex gap-2">
                          <button
                            type="button"
                            onClick={() => inspectProject(proj.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
                          >
                            <Sparkles className="h-3 w-3" />
                            View Project in 3D
                          </button>
                          <button
                            type="button"
                            onClick={() => launchExternalUrl(proj.primaryUrl)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-sky-400/40"
                          >
                            Open Link <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openProjectManager(proj.id)}
                            aria-label={`Edit ${proj.name}`}
                            className="inline-flex items-center justify-center rounded-lg border border-slate-700 px-2 py-1.5 text-slate-300 hover:border-sky-400/40 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : (
          projects.some((p) => p.floorIndex === floor.index) && (
            <div className="space-y-2 border-t border-slate-700/60 pt-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  3D Project Objects on {floor.code}
                </h3>
                <span className="text-[10px] text-sky-300">Click object in room</span>
              </div>
              {projects
                .filter((p) => p.floorIndex === floor.index)
                .map((proj) => {
                  const bayNumber = String(projects.findIndex((p) => p.id === proj.id) + 1).padStart(2, '0');
                  return (
                    <div
                      key={proj.id}
                      className="rounded-xl border border-slate-700/70 bg-slate-900/65 p-3 transition hover:border-sky-400/35"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                          Bay {bayNumber} · {proj.categoryLabel ?? proj.category}
                        </span>
                      </div>
                      <div className="mt-1 font-semibold text-white">{proj.name}</div>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">{proj.description}</p>
                      <div className="mt-2.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => inspectProject(proj.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1.5 text-[11px] font-medium text-sky-100 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
                        >
                          <Sparkles className="h-3 w-3" />
                          View Project in 3D
                        </button>
                        <button
                          type="button"
                          onClick={() => launchExternalUrl(proj.primaryUrl)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-sky-400/40"
                        >
                          Open Link <ExternalLink className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )
        )}

        {floor.index === 5 && (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => useWorldStore.getState().requestCameraTransition(ARMOR_BAY_INSPECT_POSE, 'focus_object')}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600/35 to-amber-500/30 px-3 py-2 text-[11px] font-semibold text-amber-100 ring-1 ring-amber-400/45 transition hover:from-rose-600/45 hover:to-amber-500/40"
            >
              <Shield className="h-3.5 w-3.5 text-amber-300" />
              View Rooftop Armor Bay (Iron Man)
            </button>
            <div className="rounded-xl bg-slate-900/65 p-3">
              <div className="text-[11px] text-slate-400">Direct Email</div>
              <div className="font-medium text-white select-all">{profile.contact.email}</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'GitHub', url: profile.contact.github },
                { label: 'LinkedIn', url: profile.contact.linkedin },
                { label: 'Digital Room', url: profile.contact.website },
                { label: 'Resume', url: profile.contact.resumeUrl },
              ]
                .filter((link) => Boolean(link.url))
                .map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    onClick={() => launchExternalUrl(link.url)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-500/15 px-3 py-2 text-[11px] font-medium text-sky-200 ring-1 ring-sky-400/35 hover:bg-sky-500/25"
                  >
                    <Box className="h-3 w-3" />
                    {link.label}
                    <ExternalLink className="h-3 w-3" />
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </aside>
  );
}
