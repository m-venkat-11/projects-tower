import { ExternalLink, Layers, Compass } from 'lucide-react';
import { TOWER_FLOORS } from '../../data/defaultPortfolio';
import { useWorldStore } from '../../store/useWorldStore';

export function Fallback2DView() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const profile = useWorldStore((s) => s.profile);
  const projects = useWorldStore((s) => s.projects);
  const toggle2DFallback = useWorldStore((s) => s.toggle2DFallback);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);

  if (experienceState !== 'fallback_2d') return null;

  return (
    <main
      aria-label="Accessible 2D Portfolio View"
      className="fixed inset-0 z-20 overflow-y-auto bg-[#0b0e14]/98 px-6 pb-20 pt-24 text-slate-100"
    >
      <div className="mx-auto max-w-5xl space-y-10">
        <section className="wp-glass-panel rounded-2xl p-6 md:p-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-300">
              Accessible Portfolio Index
            </p>
            <h1 className="mt-2 text-3xl font-bold text-white">{profile.name}</h1>
            <p className="mt-1 text-base text-slate-300">{profile.role}</p>
            <p className="mt-3 max-w-2xl text-sm text-slate-400">{profile.bio}</p>
          </div>
          <button
            type="button"
            onClick={toggle2DFallback}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-sky-400/20 px-4 py-2.5 text-sm font-medium text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-400/30"
          >
            <Compass className="h-4 w-4" />
            Return to 3D Environment
          </button>
        </section>

        {/* Floor Index */}
        <section aria-labelledby="floors-heading" className="space-y-4">
          <h2 id="floors-heading" className="flex items-center gap-2 text-lg font-semibold text-white">
            <Layers className="h-5 w-5 text-sky-300" />
            Tower Floors
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {TOWER_FLOORS.map((floor) => (
              <article key={floor.key} className="wp-glass-subtle rounded-xl p-4">
                <div className="flex items-center justify-between text-xs text-sky-300">
                  <span className="font-mono font-semibold">{floor.code}</span>
                  <span>{floor.subtitle}</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-white">{floor.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{floor.summary}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Projects & Components */}
        <section aria-labelledby="projects-heading" className="space-y-4">
          <h2 id="projects-heading" className="text-lg font-semibold text-white">
            Projects & Deconstructed Components
          </h2>
          <div className="space-y-4">
            {projects.map((project) => (
              <article key={project.id} className="wp-glass-panel rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="rounded bg-sky-400/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-sky-300">
                      {project.categoryLabel ?? project.category}
                    </span>
                    <h3 className="mt-2 text-xl font-semibold text-white">{project.name}</h3>
                    <p className="mt-1 max-w-2xl text-sm text-slate-300">{project.description}</p>
                    {project.features && project.features.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {project.features.map((feat) => (
                          <span
                            key={feat}
                            className="rounded-md border border-slate-700/70 bg-slate-900/75 px-2 py-0.5 text-[11px] text-slate-300"
                          >
                            {feat}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => launchExternalUrl(project.primaryUrl)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-200 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
                  >
                    Launch Project <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {project.components.map((comp) => (
                    <div
                      key={comp.id}
                      className="rounded-xl border border-slate-700/60 bg-slate-900/60 p-3 flex flex-col justify-between"
                    >
                      <div>
                        <h4 className="text-sm font-medium text-slate-100">{comp.name}</h4>
                        <p className="mt-1 text-xs text-slate-400">{comp.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => launchExternalUrl(comp.destinationUrl)}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
                      >
                        Launch Module <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Contact & Links */}
        <section className="wp-glass-subtle rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white">Direct Contact</h2>
            <p className="text-xs text-slate-400">{profile.contact.email} · {profile.location}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'GitHub', url: profile.contact.github },
              { label: 'LinkedIn', url: profile.contact.linkedin },
              { label: 'Website', url: profile.contact.website },
              { label: 'Resume', url: profile.contact.resumeUrl },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => launchExternalUrl(item.url)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-200 hover:border-sky-400/40"
              >
                {item.label} <ExternalLink className="h-3 w-3" />
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
