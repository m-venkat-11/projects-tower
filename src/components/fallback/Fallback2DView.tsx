import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Cpu,
  Gamepad2,
  Globe,
  HeartPulse,
  Layers,
  Mail,
  MapPin,
  Music,
  ShieldCheck,
  Smartphone,
  Terminal,
  Wallet,
  X,
} from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';
import type { PortfolioProject, ProjectCategory } from '../../types/worldport';

type DomainFilterId = 'all' | 'f1' | 'f2' | 'f3' | 'f4';

const DOMAIN_FILTERS: Array<{
  id: DomainFilterId;
  label: string;
  floorIndex?: number;
}> = [
  { id: 'all', label: 'All' },
  { id: 'f1', label: 'Healthcare & Mobile', floorIndex: 1 },
  { id: 'f2', label: 'AI & Commerce', floorIndex: 2 },
  { id: 'f3', label: 'Dev Labs', floorIndex: 3 },
  { id: 'f4', label: 'Web & 3D', floorIndex: 4 },
];

const CATEGORY_VISUALS: Record<
  ProjectCategory,
  { icon: typeof Globe; glow: string; pill: string }
> = {
  '3d': {
    icon: Boxes,
    glow: 'from-sky-400/20 via-blue-500/5 to-transparent',
    pill: 'text-sky-300',
  },
  mobile: {
    icon: Smartphone,
    glow: 'from-indigo-400/20 via-sky-500/5 to-transparent',
    pill: 'text-indigo-300',
  },
  healthcare: {
    icon: HeartPulse,
    glow: 'from-rose-400/20 via-pink-500/5 to-transparent',
    pill: 'text-rose-300',
  },
  gaming: {
    icon: Gamepad2,
    glow: 'from-violet-400/20 via-purple-500/5 to-transparent',
    pill: 'text-violet-300',
  },
  music: {
    icon: Music,
    glow: 'from-amber-400/20 via-orange-500/5 to-transparent',
    pill: 'text-amber-300',
  },
  utility: {
    icon: Layers,
    glow: 'from-teal-400/20 via-emerald-500/5 to-transparent',
    pill: 'text-teal-300',
  },
  ai: {
    icon: Cpu,
    glow: 'from-cyan-400/20 via-sky-500/5 to-transparent',
    pill: 'text-cyan-300',
  },
  analytics: {
    icon: BarChart3,
    glow: 'from-blue-400/20 via-indigo-500/5 to-transparent',
    pill: 'text-blue-300',
  },
  verification: {
    icon: ShieldCheck,
    glow: 'from-emerald-400/20 via-teal-500/5 to-transparent',
    pill: 'text-emerald-300',
  },
  learning: {
    icon: Terminal,
    glow: 'from-amber-400/20 via-yellow-500/5 to-transparent',
    pill: 'text-amber-300',
  },
  navigation: {
    icon: MapPin,
    glow: 'from-emerald-400/20 via-cyan-500/5 to-transparent',
    pill: 'text-emerald-300',
  },
  finance: {
    icon: Wallet,
    glow: 'from-sky-400/20 via-emerald-500/5 to-transparent',
    pill: 'text-sky-300',
  },
  ecommerce: {
    icon: BarChart3,
    glow: 'from-blue-400/20 via-sky-500/5 to-transparent',
    pill: 'text-blue-300',
  },
  education: {
    icon: BookOpen,
    glow: 'from-orange-400/20 via-amber-500/5 to-transparent',
    pill: 'text-orange-300',
  },
};

const QUICK_LOOK_TITLE_CLEANUP = (raw: string) => raw.replace(/^_+/, '').trim();

export function Fallback2DView() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const profile = useWorldStore((s) => s.profile);
  const projects = useWorldStore((s) => s.projects);
  const toggle2DFallback = useWorldStore((s) => s.toggle2DFallback);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);

  const [domainFilter, setDomainFilter] = useState<DomainFilterId>('all');
  const [activeNav, setActiveNav] = useState<'about' | 'projects' | 'contact'>('about');
  const [quickLookId, setQuickLookId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const scrollRef = useRef<HTMLElement | null>(null);
  const aboutRef = useRef<HTMLElement | null>(null);
  const projectsRef = useRef<HTMLElement | null>(null);
  const contactRef = useRef<HTMLElement | null>(null);

  const filteredProjects = useMemo(() => {
    const filterObj = DOMAIN_FILTERS.find((d) => d.id === domainFilter);
    if (!filterObj || filterObj.floorIndex === undefined) return projects;
    return projects.filter((p) => p.floorIndex === filterObj.floorIndex);
  }, [domainFilter, projects]);

  const quickLookProject: PortfolioProject | null = useMemo(
    () => (quickLookId ? projects.find((p) => p.id === quickLookId) ?? null : null),
    [projects, quickLookId]
  );

  // Intercept Escape & Arrow keys while the Quick Look modal is open without exiting 2D view
  useEffect(() => {
    if (experienceState !== 'fallback_2d' || !quickLookProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        setQuickLookId(null);
      } else if (e.key === 'ArrowRight' && filteredProjects.length > 1) {
        const idx = filteredProjects.findIndex((p) => p.id === quickLookProject.id);
        if (idx >= 0) {
          setQuickLookId(filteredProjects[(idx + 1) % filteredProjects.length].id);
        }
      } else if (e.key === 'ArrowLeft' && filteredProjects.length > 1) {
        const idx = filteredProjects.findIndex((p) => p.id === quickLookProject.id);
        if (idx >= 0) {
          setQuickLookId(
            filteredProjects[(idx - 1 + filteredProjects.length) % filteredProjects.length].id
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [experienceState, filteredProjects, quickLookProject]);

  // Reset copied badge automatically
  useEffect(() => {
    if (!copiedEmail) return;
    const timer = window.setTimeout(() => setCopiedEmail(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedEmail]);

  // Track active nav pill smoothly as visitor scrolls
  useEffect(() => {
    const el = scrollRef.current;
    if (experienceState !== 'fallback_2d' || !el) return;
    const onScroll = () => {
      const top = el.scrollTop + 140;
      const contactTop = contactRef.current?.offsetTop ?? Infinity;
      const projectsTop = projectsRef.current?.offsetTop ?? Infinity;
      if (top >= contactTop - 120) {
        setActiveNav('contact');
      } else if (top >= projectsTop - 80) {
        setActiveNav('projects');
      } else {
        setActiveNav('about');
      }
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [experienceState]);

  if (experienceState !== 'fallback_2d') return null;

  const scrollToSection = (section: 'about' | 'projects' | 'contact') => {
    setActiveNav(section);
    const target =
      section === 'about'
        ? aboutRef.current
        : section === 'projects'
          ? projectsRef.current
          : contactRef.current;
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard?.writeText(profile.contact.email);
      setCopiedEmail(true);
    } catch {
      window.location.href = `mailto:${profile.contact.email}`;
    }
  };

  const findProjectByName = (label: string) => {
    const clean = label.trim().toLowerCase();
    return projects.find((p) => p.name.trim().toLowerCase() === clean);
  };

  const quickLookIdx = quickLookProject
    ? filteredProjects.findIndex((p) => p.id === quickLookProject.id)
    : -1;

  return (
    <main
      ref={scrollRef}
      aria-label="Accessible 2D Portfolio View"
      className="wp-scroll fixed inset-0 z-30 overflow-y-auto bg-[#050507] text-[#f5f5f7]"
    >
      <span className="sr-only">Accessible Portfolio Index</span>

      {/* Ambient Subtle Top Glow (Apple Dark Product Page Atmosphere) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_75%_60%_at_50%_-10%,rgba(56,189,248,0.12),transparent_70%)]"
      />

      {/* Sticky Frosted Unified Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#08080b]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between gap-2 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="flex shrink-0 items-center gap-2 text-left transition hover:opacity-85"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[11px] font-bold tracking-tight text-black">
                MV
              </span>
              <span className="hidden min-[380px]:inline text-[13px] font-semibold tracking-[-0.01em] text-[#f5f5f7]">
                {profile.name}
              </span>
            </button>

            {/* Apple Segmented Section Control */}
            <nav
              aria-label="Dashboard sections"
              className="flex items-center rounded-full border border-white/[0.08] bg-white/[0.04] p-0.5 text-[11.5px] sm:text-[12px]"
            >
              {(
                [
                  { id: 'about', label: 'About' },
                  { id: 'projects', label: 'Projects' },
                  { id: 'contact', label: 'Contact' },
                ] as const
              ).map((tab) => {
                const active = activeNav === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => scrollToSection(tab.id)}
                    className={`rounded-full px-2.5 sm:px-4 py-1 font-medium transition-all duration-200 ${
                      active
                        ? 'bg-[#f5f5f7] text-[#050507] shadow-sm'
                        : 'text-[#a1a1aa] hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

          {/* Single Clean Exit Back to 3D World */}
          <button
            type="button"
            onClick={toggle2DFallback}
            aria-label="3D World"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.06] px-3 sm:px-3.5 py-1.5 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.12]"
          >
            <Compass className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden sm:inline">3D World</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <div className="relative mx-auto max-w-[1080px] px-4 sm:px-6 pb-20 pt-8 sm:pt-14 space-y-14 sm:space-y-20">
        {/* =============================================================== */}
        {/* SECTION 1: ABOUT ME — EDITORIAL HERO & COMPLETE BENTO DASHBOARD */}
        {/* =============================================================== */}
        <section ref={aboutRef} id="about" aria-labelledby="about-heading" className="scroll-mt-20 space-y-8 wp-apple-enter">
          {/* Editorial Hero Header */}
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.04] px-3 py-1 text-[12px] text-[#a1a1aa]">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
              <span>{profile.location}</span>
            </div>

            <h1
              id="about-heading"
              className="text-4xl sm:text-6xl font-semibold tracking-[-0.035em] text-[#f5f5f7] leading-[1.06]"
            >
              {profile.name}
            </h1>

            <p className="text-lg sm:text-2xl font-medium tracking-[-0.015em] text-[#a1a1aa]">
              {profile.role}
            </p>

            <p className="max-w-2xl text-[15px] sm:text-[17px] leading-relaxed text-[#8e8e93]">
              {profile.bio}
            </p>

            {/* Primary Minimal Action Strip */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {profile.contact.github && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.github)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#f5f5f7] px-4 py-2 text-[13px] font-medium text-[#050507] transition hover:bg-white active:scale-[0.98]"
                >
                  GitHub
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              {profile.contact.website && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.website)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1] active:scale-[0.98]"
                >
                  Digital Room
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
                </button>
              )}

              {profile.contact.linkedin && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.linkedin)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1]"
                >
                  LinkedIn
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
                </button>
              )}

              {profile.contact.resumeUrl && (
                <button
                  type="button"
                  onClick={() => launchExternalUrl(profile.contact.resumeUrl)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-4 py-2 text-[13px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1]"
                >
                  Resume
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
                </button>
              )}
            </div>
          </div>

          {/* Bento Row 1: Focus Overview + Direct Spec Sheet */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Large Overview Bento Card */}
            <article className="lg:col-span-2 rounded-[26px] border border-white/[0.08] bg-[#111115] p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-[12px] font-medium text-sky-400">About Me</p>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7] leading-snug">
                  {profile.headline}
                </h2>
              </div>

              {/* Clean Verified Summary Metrics Strip (100% derived from live portfolio data) */}
              <div className="grid grid-cols-3 gap-4 border-t border-white/[0.07] pt-5">
                <div>
                  <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#f5f5f7]">
                    {projects.length}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#8e8e93]">Applications</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#f5f5f7]">
                    {profile.skills.length}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#8e8e93]">Focus Domains</div>
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#f5f5f7]">
                    Web · AI
                  </div>
                  <div className="mt-0.5 text-[12px] text-[#8e8e93]">Android · 3D</div>
                </div>
              </div>
            </article>

            {/* Identity & Direct Info Bento Card (Apple System Settings list style) */}
            <article className="rounded-[26px] border border-white/[0.08] bg-[#111115] p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] flex flex-col justify-between">
              <div className="space-y-4">
                <p className="text-[12px] font-medium text-sky-400">Profile Details</p>

                <dl className="divide-y divide-white/[0.07] text-[13px]">
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#8e8e93]">Developer</dt>
                    <dd className="font-medium text-[#f5f5f7]">{profile.name}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#8e8e93]">Alias</dt>
                    <dd className="font-medium text-[#f5f5f7]">theycallhimV</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-[#8e8e93]">GitHub</dt>
                    <dd>
                      <button
                        type="button"
                        onClick={() => launchExternalUrl(profile.contact.github)}
                        className="inline-flex items-center gap-1 font-medium text-sky-400 hover:text-sky-300"
                      >
                        m-venkat-11
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2.5">
                    <dt className="text-[#8e8e93]">Email</dt>
                    <dd className="min-w-0">
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        title="Copy email address"
                        className="inline-flex max-w-full items-center gap-1.5 font-medium text-[#f5f5f7] hover:text-sky-300 transition"
                      >
                        <span className="truncate">{profile.contact.email}</span>
                        {copiedEmail ? (
                          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 shrink-0 text-[#8e8e93]" />
                        )}
                      </button>
                    </dd>
                  </div>
                </dl>
              </div>
            </article>
          </div>

          {/* Bento Row 2: Complete Focus Areas & Shipped Apps Directory */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {profile.skills.map((group) => (
              <article
                key={group.group}
                className="rounded-[24px] border border-white/[0.08] bg-[#111115] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
              >
                <h3 className="text-[13px] font-semibold tracking-[-0.01em] text-[#f5f5f7]">
                  {group.group}
                </h3>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {group.items.map((itemName) => {
                    const matched = findProjectByName(itemName);
                    if (matched) {
                      return (
                        <li key={itemName}>
                          <button
                            type="button"
                            onClick={() => setQuickLookId(matched.id)}
                            className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[12px] text-[#d4d4d8] transition hover:border-sky-400/50 hover:bg-sky-400/10 hover:text-white"
                          >
                            {itemName}
                          </button>
                        </li>
                      );
                    }
                    return (
                      <li
                        key={itemName}
                        className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[12px] text-[#d4d4d8]"
                      >
                        {itemName}
                      </li>
                    );
                  })}
                </ul>
              </article>
            ))}
          </div>

          {/* Optional Profile Sections (rendered cleanly only when populated) */}
          {(profile.education.length > 0 || profile.experience.length > 0 || profile.achievements.length > 0) && (
            <div className="grid gap-4 md:grid-cols-2">
              {profile.experience.length > 0 && (
                <article className="rounded-[24px] border border-white/[0.08] bg-[#111115] p-6">
                  <p className="text-[12px] font-medium text-sky-400">Experience</p>
                  <div className="mt-4 space-y-4">
                    {profile.experience.map((exp, i) => (
                      <div key={i} className="border-t border-white/[0.06] pt-3 first:border-0 first:pt-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-[14px] font-semibold text-[#f5f5f7]">{exp.role}</h3>
                          <span className="text-[12px] text-[#8e8e93]">{exp.period}</span>
                        </div>
                        <div className="text-[13px] text-sky-300/90">{exp.organization}</div>
                        <p className="mt-1 text-[13px] leading-relaxed text-[#a1a1aa]">{exp.summary}</p>
                      </div>
                    ))}
                  </div>
                </article>
              )}

              {(profile.education.length > 0 || profile.achievements.length > 0) && (
                <article className="rounded-[24px] border border-white/[0.08] bg-[#111115] p-6 space-y-5">
                  {profile.education.length > 0 && (
                    <div>
                      <p className="text-[12px] font-medium text-sky-400">Education</p>
                      <ul className="mt-2.5 space-y-2 text-[13px] text-[#d4d4d8]">
                        {profile.education.map((edu, i) => (
                          <li key={i}>{edu}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profile.achievements.length > 0 && (
                    <div>
                      <p className="text-[12px] font-medium text-sky-400">Achievements</p>
                      <ul className="mt-2.5 space-y-2.5">
                        {profile.achievements.map((ach, i) => (
                          <li key={i} className="text-[13px]">
                            <span className="font-medium text-[#f5f5f7]">{ach.title}</span>
                            {ach.year && <span className="ml-2 text-[#8e8e93]">{ach.year}</span>}
                            <p className="text-[#a1a1aa]">{ach.detail}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              )}
            </div>
          )}
        </section>

        {/* =============================================================== */}
        {/* SECTION 2: SELECTED PROJECTS — APPLE BENTO SHOWCASE GALLERY     */}
        {/* =============================================================== */}
        <section ref={projectsRef} id="projects" aria-labelledby="projects-heading" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2
                id="projects-heading"
                className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-[#f5f5f7]"
              >
                Projects
                <span className="ml-2.5 text-lg font-normal text-[#6e6e73]">
                  {filteredProjects.length}
                </span>
              </h2>
              <p className="mt-1.5 text-[14px] text-[#8e8e93]">
                Select any card for complete details or open the live application.
              </p>
            </div>

            {/* Horizontal Segmented Domain Filter */}
            <div
              role="tablist"
              aria-label="Filter projects by domain"
              className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full border border-white/[0.08] bg-[#111115] p-1"
            >
              {DOMAIN_FILTERS.map((filter) => {
                const selected = domainFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setDomainFilter(filter.id)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all duration-200 ${
                      selected
                        ? 'bg-[#f5f5f7] text-[#050507] shadow-sm'
                        : 'text-[#a1a1aa] hover:text-white'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minimal High-Craft Project Bento Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            {filteredProjects.map((project) => {
              const globalNum = String(
                projects.findIndex((p) => p.id === project.id) + 1
              ).padStart(2, '0');
              const visual = CATEGORY_VISUALS[project.category] ?? CATEGORY_VISUALS['3d'];
              const Icon = visual.icon;
              const cleanName = QUICK_LOOK_TITLE_CLEANUP(project.name);

              return (
                <article
                  key={project.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#111115] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-all duration-300 hover:border-white/[0.18] hover:bg-[#16161b]"
                >
                  {/* Subtle Top Domain Luminance Wash */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${visual.glow} opacity-60 transition-opacity duration-300 group-hover:opacity-100`}
                  />

                  <button
                    type="button"
                    onClick={() => setQuickLookId(project.id)}
                    aria-label={`${cleanName} — View details`}
                    className="relative flex-1 p-6 pb-4 text-left focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.05]">
                          <Icon className={`h-4 w-4 ${visual.pill}`} />
                        </span>
                        <span className="truncate text-[12px] font-medium text-[#8e8e93]">
                          {project.categoryLabel ?? project.category}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#6e6e73]">{globalNum}</span>
                    </div>

                    <h3 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[#f5f5f7] transition-colors group-hover:text-white">
                      {cleanName}
                    </h3>

                    <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-[#a1a1aa]">
                      {project.description}
                    </p>
                  </button>

                  <div className="relative mx-6 mb-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                    <span className="truncate text-[12px] text-[#8e8e93]">
                      {project.features && project.features.length > 0
                        ? project.features.slice(0, 2).join(' · ')
                        : 'Select card for overview'}
                    </span>

                    <button
                      type="button"
                      onClick={() => launchExternalUrl(project.primaryUrl)}
                      aria-label={`Open ${cleanName}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-3 py-1 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white hover:text-[#050507]"
                    >
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* =============================================================== */}
        {/* SECTION 3: MINIMAL DIRECT CONTACT FOOTER                        */}
        {/* =============================================================== */}
        <footer
          ref={contactRef}
          id="contact"
          aria-labelledby="contact-heading"
          className="scroll-mt-20 border-t border-white/[0.08] pt-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <h2 id="contact-heading" className="text-xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
              Direct Contact
            </h2>
            <p className="text-[13px] text-[#8e8e93]">
              {profile.name} · {profile.location}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmail}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1]"
            >
              {copiedEmail ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Mail className="h-3.5 w-3.5 text-sky-400" />
              )}
              {copiedEmail ? 'Email Copied' : profile.contact.email}
            </button>

            {profile.contact.github && (
              <button
                type="button"
                onClick={() => launchExternalUrl(profile.contact.github)}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1]"
              >
                GitHub
                <ArrowUpRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
              </button>
            )}

            {profile.contact.website && (
              <button
                type="button"
                onClick={() => launchExternalUrl(profile.contact.website)}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-3.5 py-2 text-[12px] font-medium text-[#f5f5f7] transition hover:bg-white/[0.1]"
              >
                Digital Room
                <ArrowUpRight className="h-3.5 w-3.5 text-[#a1a1aa]" />
              </button>
            )}
          </div>
        </footer>
      </div>

      {/* ================================================================= */}
      {/* APPLE QUICK LOOK PROJECT DETAIL MODAL SHEET                       */}
      {/* ================================================================= */}
      {quickLookProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quicklook-title"
          onClick={() => setQuickLookId(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-2 sm:p-6 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="wp-apple-enter wp-scroll relative max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-[28px] border border-white/[0.12] bg-[#141418] p-6 sm:p-8 shadow-[0_30px_90px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[12px] font-medium text-sky-400">
                  {quickLookProject.categoryLabel ?? quickLookProject.category}
                </p>
                <h2
                  id="quicklook-title"
                  className="mt-1 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[#f5f5f7]"
                >
                  {QUICK_LOOK_TITLE_CLEANUP(quickLookProject.name)}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setQuickLookId(null)}
                aria-label="Close project details"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-[#a1a1aa] transition hover:bg-white/[0.14] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-4 text-[15px] leading-relaxed text-[#d4d4d8]">
              {quickLookProject.description}
            </p>

            {quickLookProject.features && quickLookProject.features.length > 0 && (
              <div className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 sm:p-5">
                <div className="text-[12px] font-medium text-[#8e8e93]">Key Highlights</div>
                <ul className="mt-3 space-y-2">
                  {quickLookProject.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-[13px] text-[#e4e4e7]"
                    >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-5">
              {filteredProjects.length > 1 && quickLookIdx >= 0 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous project"
                    onClick={() =>
                      setQuickLookId(
                        filteredProjects[
                          (quickLookIdx - 1 + filteredProjects.length) % filteredProjects.length
                        ].id
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-[#d4d4d8] transition hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next project"
                    onClick={() =>
                      setQuickLookId(
                        filteredProjects[(quickLookIdx + 1) % filteredProjects.length].id
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-[#d4d4d8] transition hover:bg-white/[0.12] hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="ml-1.5 font-mono text-[11px] text-[#8e8e93]">
                    {quickLookIdx + 1} / {filteredProjects.length}
                  </span>
                </div>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => launchExternalUrl(quickLookProject.primaryUrl)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0a84ff] px-5 py-2.5 text-[13px] font-medium text-white shadow-[0_6px_24px_rgba(10,132,255,0.35)] transition hover:brightness-110 active:scale-[0.98]"
              >
                Visit Project
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
