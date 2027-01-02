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
  Sparkles,
  Terminal,
  Wallet,
  X,
} from 'lucide-react';
import { useWorldStore } from '../../store/useWorldStore';
import type { PortfolioProject, ProjectCategory } from '../../types/worldport';

type DashboardViewTab = 'overview' | 'about' | 'projects';
type DomainFilterId = 'all' | 'f4' | 'f1' | 'f2' | 'f3';

interface DomainChapterMeta {
  id: Exclude<DomainFilterId, 'all'>;
  floorIndex: number;
  label: string;
  subtitle: string;
  dotClass: string;
  badgeClass: string;
  cardGlowClass: string;
  hoverBorderClass: string;
  barGradientClass: string;
  ctaClass: string;
}

const DOMAIN_CHAPTERS: DomainChapterMeta[] = [
  {
    id: 'f4',
    floorIndex: 4,
    label: 'Web & 3D',
    subtitle: '3D Worlds, Multiplayer & Media Apps',
    dotClass: 'bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.8)]',
    badgeClass: 'bg-sky-500/15 text-sky-300 ring-sky-400/25',
    cardGlowClass: 'from-sky-500/25 via-indigo-500/10 to-transparent',
    hoverBorderClass: 'hover:border-sky-400/45',
    barGradientClass: 'from-sky-400 to-indigo-500',
    ctaClass: 'from-sky-500 to-indigo-600 shadow-[0_10px_28px_rgba(56,189,248,0.32)]',
  },
  {
    id: 'f1',
    floorIndex: 1,
    label: 'Healthcare & Mobile',
    subtitle: 'Android Utilities, GPS & Care Accessibility',
    dotClass: 'bg-rose-400 shadow-[0_0_12px_rgba(251,113,133,0.8)]',
    badgeClass: 'bg-rose-500/15 text-rose-300 ring-rose-400/25',
    cardGlowClass: 'from-rose-500/22 via-teal-500/10 to-transparent',
    hoverBorderClass: 'hover:border-rose-400/45',
    barGradientClass: 'from-rose-400 to-teal-400',
    ctaClass: 'from-rose-500 to-pink-600 shadow-[0_10px_28px_rgba(244,63,94,0.32)]',
  },
  {
    id: 'f2',
    floorIndex: 2,
    label: 'AI & Commerce',
    subtitle: 'Intelligence Pipelines, Analytics & FinTech',
    dotClass: 'bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/25',
    cardGlowClass: 'from-emerald-500/22 via-violet-500/10 to-transparent',
    hoverBorderClass: 'hover:border-emerald-400/45',
    barGradientClass: 'from-violet-400 to-emerald-400',
    ctaClass: 'from-emerald-500 to-teal-600 shadow-[0_10px_28px_rgba(16,185,129,0.32)]',
  },
  {
    id: 'f3',
    floorIndex: 3,
    label: 'Dev Labs',
    subtitle: 'Code Execution Visualizers & Study Systems',
    dotClass: 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.8)]',
    badgeClass: 'bg-amber-500/15 text-amber-300 ring-amber-400/25',
    cardGlowClass: 'from-amber-500/22 via-orange-500/10 to-transparent',
    hoverBorderClass: 'hover:border-amber-400/45',
    barGradientClass: 'from-amber-400 to-orange-500',
    ctaClass: 'from-amber-500 to-orange-600 shadow-[0_10px_28px_rgba(245,158,11,0.32)]',
  },
];

const CHAPTER_BY_FLOOR = new Map<number, DomainChapterMeta>(
  DOMAIN_CHAPTERS.map((c) => [c.floorIndex, c])
);

const CATEGORY_APP_ICONS: Record<
  ProjectCategory,
  { icon: typeof Globe; tileGradient: string }
> = {
  '3d': {
    icon: Boxes,
    tileGradient: 'from-sky-400 via-blue-500 to-indigo-600',
  },
  mobile: {
    icon: Smartphone,
    tileGradient: 'from-indigo-400 via-blue-500 to-cyan-500',
  },
  healthcare: {
    icon: HeartPulse,
    tileGradient: 'from-rose-400 via-pink-500 to-red-500',
  },
  gaming: {
    icon: Gamepad2,
    tileGradient: 'from-violet-400 via-purple-500 to-fuchsia-600',
  },
  music: {
    icon: Music,
    tileGradient: 'from-amber-400 via-orange-500 to-rose-500',
  },
  utility: {
    icon: Layers,
    tileGradient: 'from-teal-400 via-cyan-500 to-blue-500',
  },
  ai: {
    icon: Cpu,
    tileGradient: 'from-cyan-400 via-sky-500 to-indigo-600',
  },
  analytics: {
    icon: BarChart3,
    tileGradient: 'from-violet-400 via-indigo-500 to-blue-600',
  },
  verification: {
    icon: ShieldCheck,
    tileGradient: 'from-emerald-400 via-teal-500 to-cyan-600',
  },
  learning: {
    icon: Terminal,
    tileGradient: 'from-amber-400 via-orange-500 to-red-500',
  },
  navigation: {
    icon: MapPin,
    tileGradient: 'from-emerald-400 via-green-500 to-teal-600',
  },
  finance: {
    icon: Wallet,
    tileGradient: 'from-teal-400 via-emerald-500 to-sky-600',
  },
  ecommerce: {
    icon: BarChart3,
    tileGradient: 'from-blue-400 via-indigo-500 to-violet-600',
  },
  education: {
    icon: BookOpen,
    tileGradient: 'from-orange-400 via-amber-500 to-yellow-500',
  },
};

function cleanTitle(raw: string): string {
  return raw.replace(/^_+/, '').trim();
}

export function Fallback2DView() {
  const experienceState = useWorldStore((s) => s.experienceState);
  const profile = useWorldStore((s) => s.profile);
  const projects = useWorldStore((s) => s.projects);
  const toggle2DFallback = useWorldStore((s) => s.toggle2DFallback);
  const launchExternalUrl = useWorldStore((s) => s.launchExternalUrl);

  const [viewTab, setViewTab] = useState<DashboardViewTab>('overview');
  const [domainFilter, setDomainFilter] = useState<DomainFilterId>('all');
  const [quickLookId, setQuickLookId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const scrollRef = useRef<HTMLElement | null>(null);

  // Ordered chapters matching current projects (keeps dynamic projects cleanly grouped)
  const groupedChapters = useMemo(() => {
    const activeChapters =
      domainFilter === 'all'
        ? DOMAIN_CHAPTERS
        : DOMAIN_CHAPTERS.filter((c) => c.id === domainFilter);

    return activeChapters
      .map((chapter) => ({
        chapter,
        items: projects.filter((p) => p.floorIndex === chapter.floorIndex),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [domainFilter, projects]);

  const orderedVisibleProjects = useMemo(
    () => groupedChapters.flatMap((g) => g.items),
    [groupedChapters]
  );

  const quickLookProject: PortfolioProject | null = useMemo(
    () => (quickLookId ? projects.find((p) => p.id === quickLookId) ?? null : null),
    [projects, quickLookId]
  );

  // Smoothly scroll back to top when switching segmented dashboard views
  const handleSelectViewTab = (next: DashboardViewTab) => {
    setViewTab(next);
    scrollRef.current?.scrollTo?.({ top: 0, behavior: 'smooth' });
  };

  // Intercept Escape & Arrow keys while the Quick Look modal is open without exiting 2D view
  useEffect(() => {
    if (experienceState !== 'fallback_2d' || !quickLookProject) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        setQuickLookId(null);
      } else if (e.key === 'ArrowRight' && orderedVisibleProjects.length > 1) {
        const idx = orderedVisibleProjects.findIndex((p) => p.id === quickLookProject.id);
        if (idx >= 0) {
          setQuickLookId(orderedVisibleProjects[(idx + 1) % orderedVisibleProjects.length].id);
        }
      } else if (e.key === 'ArrowLeft' && orderedVisibleProjects.length > 1) {
        const idx = orderedVisibleProjects.findIndex((p) => p.id === quickLookProject.id);
        if (idx >= 0) {
          setQuickLookId(
            orderedVisibleProjects[
              (idx - 1 + orderedVisibleProjects.length) % orderedVisibleProjects.length
            ].id
          );
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [experienceState, orderedVisibleProjects, quickLookProject]);

  useEffect(() => {
    if (!copiedEmail) return;
    const timer = window.setTimeout(() => setCopiedEmail(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedEmail]);

  if (experienceState !== 'fallback_2d') return null;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard?.writeText(profile.contact.email);
      setCopiedEmail(true);
    } catch {
      window.location.href = `mailto:${profile.contact.email}`;
    }
  };

  const quickLookIdx = quickLookProject
    ? orderedVisibleProjects.findIndex((p) => p.id === quickLookProject.id)
    : -1;
  const quickLookChapter = quickLookProject
    ? CHAPTER_BY_FLOOR.get(quickLookProject.floorIndex) ?? DOMAIN_CHAPTERS[0]
    : DOMAIN_CHAPTERS[0];
  const QuickLookVisual = quickLookProject
    ? CATEGORY_APP_ICONS[quickLookProject.category] ?? CATEGORY_APP_ICONS['3d']
    : CATEGORY_APP_ICONS['3d'];
  const QuickLookIcon = QuickLookVisual.icon;

  return (
    <main
      ref={scrollRef}
      aria-label="Accessible 2D Portfolio View"
      className="wp-scroll fixed inset-0 z-30 overflow-y-auto bg-[#060913] text-[#f5f5f7]"
    >
      <span className="sr-only">Accessible Portfolio Index</span>

      {/* Multi-Hue Ambient Atmospheric Backdrop (visionOS / Apple Keynote depth) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-44 left-1/2 h-[480px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-tr from-sky-500/20 via-indigo-500/18 to-violet-500/16 blur-3xl" />
        <div className="hidden sm:block absolute top-[38%] -left-32 h-[380px] w-[420px] rounded-full bg-rose-500/10 blur-3xl" />
        <div className="hidden sm:block absolute bottom-[-120px] right-[-80px] h-[420px] w-[520px] rounded-full bg-emerald-500/12 blur-3xl" />
      </div>

      {/* Unified Sticky Frosted Apple Top Bar */}
      <header className="sticky top-0 z-40 border-b border-white/[0.09] bg-[#080c17]/82 sm:backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center justify-between gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => handleSelectViewTab('overview')}
            className="flex shrink-0 items-center gap-2.5 text-left transition hover:opacity-90"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 text-[11px] font-bold tracking-tight text-white shadow-[0_4px_14px_rgba(56,189,248,0.4)]">
              MV
            </span>
            <span className="hidden min-[380px]:inline text-[13.5px] font-semibold tracking-[-0.01em] text-white">
              {profile.name}
            </span>
          </button>

          {/* Apple Segmented Control Switcher */}
          <nav
            aria-label="Dashboard sections"
            className="flex items-center rounded-full border border-white/[0.1] bg-white/[0.05] p-0.5 text-[11.5px] sm:text-[12.5px]"
          >
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'about', label: 'About Me' },
                { id: 'projects', label: 'Projects' },
              ] as const
            ).map((tab) => {
              const active = viewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectViewTab(tab.id)}
                  className={`rounded-full px-3 sm:px-4 py-1 font-medium transition-all duration-200 ${
                    active
                      ? 'bg-gradient-to-r from-white to-slate-100 text-[#070a12] shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Single Clean Exit Back to 3D Tower */}
          <button
            type="button"
            onClick={toggle2DFallback}
            aria-label="3D World"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-3 sm:px-3.5 py-1.5 text-[12px] font-medium text-sky-200 transition hover:bg-sky-500/25 hover:text-white"
          >
            <Compass className="h-3.5 w-3.5 text-sky-300" />
            <span className="hidden sm:inline">3D World</span>
          </button>
        </div>
      </header>

      {/* Main Centered Apple Bento Container */}
      <div className="relative mx-auto max-w-[1120px] px-4 sm:px-6 pb-20 pt-7 sm:pt-10 space-y-12 sm:space-y-16">
        {/* =============================================================== */}
        {/* ABOUT ME DASHBOARD SECTION (Hero Spotlight + Structured Info)   */}
        {/* =============================================================== */}
        {(viewTab === 'overview' || viewTab === 'about') && (
          <section aria-labelledby="about-heading" className="space-y-5 wp-apple-enter">
            {/* Balanced Asymmetric Bento Identity Stage */}
            <div className="grid gap-4 lg:grid-cols-12">
              {/* Left Hero Spotlight Card (7 cols) */}
              <div className="lg:col-span-7 relative overflow-hidden rounded-[28px] border border-white/[0.1] bg-gradient-to-br from-[#12182b]/95 via-[#0e1322]/95 to-[#0b0f1b]/95 p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col justify-between gap-7">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gradient-to-br from-sky-400/25 via-indigo-500/20 to-violet-500/15 blur-2xl"
                />

                <div className="relative space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 text-[12px] font-medium text-sky-200">
                    <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                    <span>theycallhimV · Portfolio</span>
                  </div>

                  <div>
                    <h1
                      id="about-heading"
                      className="text-4xl sm:text-5xl font-semibold tracking-[-0.035em] text-white leading-[1.08]"
                    >
                      {profile.name}
                    </h1>
                    <p className="mt-1.5 bg-gradient-to-r from-sky-300 via-indigo-300 to-emerald-300 bg-clip-text text-lg sm:text-xl font-semibold tracking-[-0.015em] text-transparent">
                      {profile.role}
                    </p>
                  </div>

                  <p className="text-[14.5px] sm:text-[15.5px] leading-relaxed text-slate-300">
                    {profile.bio}
                  </p>
                </div>

                {/* Crisp Primary Action Strip */}
                <div className="relative flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-[0_8px_24px_rgba(56,189,248,0.3)] transition hover:brightness-110 active:scale-[0.98]"
                  >
                    {copiedEmail ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Mail className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedEmail ? 'Email Copied' : profile.contact.email}</span>
                  </button>

                  {profile.contact.github && (
                    <button
                      type="button"
                      onClick={() => launchExternalUrl(profile.contact.github)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[12.5px] font-medium text-white transition hover:bg-white/[0.12]"
                    >
                      GitHub
                      <ArrowUpRight className="h-3.5 w-3.5 text-sky-300" />
                    </button>
                  )}

                  {profile.contact.website && (
                    <button
                      type="button"
                      onClick={() => launchExternalUrl(profile.contact.website)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[12.5px] font-medium text-slate-200 transition hover:bg-white/[0.12] hover:text-white"
                    >
                      Digital Hub
                      <ArrowUpRight className="h-3.5 w-3.5 text-emerald-300" />
                    </button>
                  )}

                  {profile.contact.linkedin && (
                    <button
                      type="button"
                      onClick={() => launchExternalUrl(profile.contact.linkedin)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[12.5px] font-medium text-slate-200 transition hover:bg-white/[0.12]"
                    >
                      LinkedIn
                      <ArrowUpRight className="h-3.5 w-3.5 text-sky-300" />
                    </button>
                  )}

                  {profile.contact.resumeUrl && (
                    <button
                      type="button"
                      onClick={() => launchExternalUrl(profile.contact.resumeUrl)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-2 text-[12.5px] font-medium text-slate-200 transition hover:bg-white/[0.12]"
                    >
                      Resume
                      <ArrowUpRight className="h-3.5 w-3.5 text-amber-300" />
                    </button>
                  )}
                </div>
              </div>

              {/* Right Structured Snapshot & Domain Breakdown Card (5 cols) */}
              <div className="lg:col-span-5 rounded-[28px] border border-white/[0.1] bg-gradient-to-br from-[#141a2e]/90 via-[#101526]/95 to-[#0b0f1b]/95 p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col justify-between gap-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11.5px] font-semibold uppercase tracking-[0.14em] text-sky-300">
                      Craft & Focus
                    </p>
                    <h2 className="mt-0.5 text-lg font-semibold tracking-[-0.015em] text-white">
                      {projects.length} Applications Across {DOMAIN_CHAPTERS.length} Domains
                    </h2>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/25 to-sky-500/25 ring-1 ring-white/[0.14]">
                    <Layers className="h-5 w-5 text-sky-300" />
                  </div>
                </div>

                {/* Color-coded proportional domain breakdown bars (100% live counts, interactive filter triggers!) */}
                <div className="space-y-3">
                  {DOMAIN_CHAPTERS.map((chapter) => {
                    const count = projects.filter((p) => p.floorIndex === chapter.floorIndex).length;
                    const pct = Math.max(12, Math.round((count / Math.max(1, projects.length)) * 100));
                    return (
                      <button
                        key={chapter.id}
                        type="button"
                        onClick={() => {
                          setDomainFilter(chapter.id);
                          setViewTab('projects');
                        }}
                        className="group w-full rounded-2xl border border-white/[0.06] bg-white/[0.03] px-3.5 py-2.5 text-left transition hover:border-white/[0.16] hover:bg-white/[0.06]"
                      >
                        <div className="flex items-center justify-between gap-2 text-[12.5px]">
                          <span className="flex items-center gap-2 font-medium text-slate-100">
                            <span className={`h-2 w-2 rounded-full ${chapter.dotClass}`} />
                            {chapter.label}
                          </span>
                          <span className="font-mono text-[11.5px] text-slate-400 group-hover:text-white">
                            {count} apps
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${chapter.barGradientClass} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Clean 2-Item Identity Spec Strip */}
                <div className="flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5 text-[12px] text-slate-400">
                  <span>
                    Handle: <strong className="font-medium text-slate-200">theycallhimV</strong>
                  </span>
                  <span>
                    GitHub: <strong className="font-medium text-sky-300">@m-venkat-11</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Extended About Me Focus & Optional Experience/Education Details (dedicated in 'about' tab, concise in 'overview') */}
            {viewTab === 'about' && (
              <div className="grid gap-4 md:grid-cols-2">
                <article className="md:col-span-2 rounded-[26px] border border-white/[0.09] bg-[#101524]/90 p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-indigo-300">
                    Vision & Direction
                  </p>
                  <p className="mt-2 text-lg sm:text-xl font-medium leading-relaxed text-white">
                    {profile.headline}
                  </p>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {profile.skills.map((grp, idx) => {
                      const lower = grp.group.toLowerCase();
                      const ch =
                        (lower.includes('health') || lower.includes('mobile')
                          ? CHAPTER_BY_FLOOR.get(1)
                          : lower.includes('ai') || lower.includes('commerce')
                            ? CHAPTER_BY_FLOOR.get(2)
                            : lower.includes('learn') || lower.includes('lab')
                              ? CHAPTER_BY_FLOOR.get(3)
                              : CHAPTER_BY_FLOOR.get(4)) ??
                        DOMAIN_CHAPTERS[idx % DOMAIN_CHAPTERS.length];
                      return (
                        <div
                          key={grp.group}
                          className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 space-y-2.5"
                        >
                          <div className="flex items-center gap-2 text-[13px] font-semibold text-white">
                            <span className={`h-2 w-2 rounded-full ${ch.dotClass}`} />
                            {grp.group}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {grp.items.map((item) => {
                              const match = projects.find(
                                (p) => cleanTitle(p.name).toLowerCase() === item.trim().toLowerCase()
                              );
                              return match ? (
                                <button
                                  key={item}
                                  type="button"
                                  onClick={() => setQuickLookId(match.id)}
                                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-medium ring-1 transition hover:brightness-125 ${ch.badgeClass}`}
                                >
                                  {item}
                                </button>
                              ) : (
                                <span
                                  key={item}
                                  className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-[11.5px] text-slate-300"
                                >
                                  {item}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>

                {profile.experience.length > 0 && (
                  <article className="rounded-[26px] border border-white/[0.09] bg-[#101524]/90 p-6">
                    <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-sky-300">
                      Experience
                    </p>
                    <div className="mt-4 space-y-4">
                      {profile.experience.map((exp, i) => (
                        <div key={i} className="border-t border-white/[0.07] pt-3 first:border-0 first:pt-0">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-[14px] font-semibold text-white">{exp.role}</h3>
                            <span className="text-[12px] text-slate-400">{exp.period}</span>
                          </div>
                          <div className="text-[13px] text-sky-300">{exp.organization}</div>
                          <p className="mt-1 text-[13px] text-slate-300">{exp.summary}</p>
                        </div>
                      ))}
                    </div>
                  </article>
                )}

                {(profile.education.length > 0 || profile.achievements.length > 0) && (
                  <article className="rounded-[26px] border border-white/[0.09] bg-[#101524]/90 p-6 space-y-5">
                    {profile.education.length > 0 && (
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                          Education
                        </p>
                        <ul className="mt-2.5 space-y-2 text-[13px] text-slate-200">
                          {profile.education.map((edu, i) => (
                            <li key={i}>{edu}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {profile.achievements.length > 0 && (
                      <div>
                        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-amber-300">
                          Achievements
                        </p>
                        <ul className="mt-2.5 space-y-2">
                          {profile.achievements.map((ach, i) => (
                            <li key={i} className="text-[13px]">
                              <span className="font-medium text-white">{ach.title}</span>
                              {ach.year && <span className="ml-2 text-slate-400">{ach.year}</span>}
                              <p className="text-slate-300">{ach.detail}</p>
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
        )}

        {/* =============================================================== */}
        {/* ORGANIZED DOMAIN-GROUPED PROJECTS GALLERY                       */}
        {/* =============================================================== */}
        {(viewTab === 'overview' || viewTab === 'projects') && (
          <section aria-labelledby="projects-heading" className="space-y-8 wp-apple-enter">
            {/* Projects Bar + Filter Tabs */}
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h2
                  id="projects-heading"
                  className="text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-white"
                >
                  Projects
                  <span className="ml-2.5 text-lg font-medium text-sky-400">
                    {orderedVisibleProjects.length}
                  </span>
                </h2>
                <p className="mt-1 text-[14px] text-slate-400">
                  Organized by discipline across web, mobile, healthcare, and AI.
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Filter projects by domain"
                className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-full border border-white/[0.1] bg-white/[0.04] p-1"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    ...DOMAIN_CHAPTERS.map((c) => ({ id: c.id, label: c.label })),
                  ] as Array<{ id: DomainFilterId; label: string }>
                ).map((filter) => {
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
                          ? 'bg-gradient-to-r from-sky-400 to-blue-500 text-white shadow-sm'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Domain Chapters — Cleanly Organizes All 14 Projects by Discipline */}
            <div className="space-y-10">
              {groupedChapters.map(({ chapter, items }) => (
                <div key={chapter.id} className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className={`h-2.5 w-2.5 rounded-full ${chapter.dotClass}`} />
                      <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-white">
                        {chapter.label}
                      </h3>
                    </div>
                    <span className="text-[12.5px] text-slate-400">{chapter.subtitle}</span>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {items.map((project) => {
                      const cleanName = cleanTitle(project.name);
                      const appVisual =
                        CATEGORY_APP_ICONS[project.category] ?? CATEGORY_APP_ICONS['3d'];
                      const Icon = appVisual.icon;

                      return (
                        <article
                          key={project.id}
                          className={`group relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-white/[0.09] bg-[#101524]/92 shadow-[0_14px_38px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] transition-all duration-300 ${chapter.hoverBorderClass} hover:bg-[#141b2e]`}
                        >
                          {/* Soft Colored Chromatic Wash */}
                          <div
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${chapter.cardGlowClass} opacity-65 transition-opacity duration-300 group-hover:opacity-100`}
                          />

                          <button
                            type="button"
                            onClick={() => setQuickLookId(project.id)}
                            aria-label={`${cleanName} — View details`}
                            className="relative flex-1 p-5 sm:p-6 pb-3 text-left focus-visible:outline-2 focus-visible:outline-sky-400"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3.5 min-w-0">
                                {/* Vibrant iOS / macOS Squircle App Emblem */}
                                <span
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br ${appVisual.tileGradient} text-white shadow-[0_6px_18px_rgba(0,0,0,0.35),inset_0_1px_1px_rgba(255,255,255,0.45)]`}
                                >
                                  <Icon className="h-5 w-5" />
                                </span>
                                <div className="min-w-0">
                                  <h4 className="truncate text-[17px] font-semibold tracking-[-0.015em] text-white">
                                    {cleanName}
                                  </h4>
                                  <p className="truncate text-[12px] text-slate-400">
                                    {project.categoryLabel ?? project.category}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <p className="mt-4 line-clamp-2 text-[13.5px] leading-relaxed text-slate-300">
                              {project.description}
                            </p>
                          </button>

                          <div className="relative mx-5 sm:mx-6 mb-4 sm:mb-5 mt-2 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
                            <div className="flex min-w-0 flex-wrap gap-1.5">
                              {(project.features && project.features.length > 0
                                ? project.features.slice(0, 2)
                                : [chapter.label]
                              ).map((tag) => (
                                <span
                                  key={tag}
                                  className={`truncate max-w-[165px] rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ${chapter.badgeClass}`}
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => launchExternalUrl(project.primaryUrl)}
                              aria-label={`Open ${cleanName}`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.14] bg-white/[0.07] px-3 py-1 text-[12px] font-medium text-white transition hover:bg-white hover:text-[#070a12]"
                            >
                              Open
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* =============================================================== */}
        {/* CLEAN CLOSING SIGNATURE FOOTER                                  */}
        {/* =============================================================== */}
        <footer className="border-t border-white/[0.09] pt-8 flex flex-wrap items-center justify-between gap-4 text-[12.5px] text-slate-400">
          <div>
            <span className="font-semibold text-white">{profile.name}</span>
            <span className="mx-2 text-slate-600">·</span>
            <span>{profile.location}</span>
          </div>
          <button
            type="button"
            onClick={toggle2DFallback}
            className="inline-flex items-center gap-1.5 font-medium text-sky-300 transition hover:text-sky-200"
          >
            <Compass className="h-3.5 w-3.5" />
            Explore in 3D Tower
          </button>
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#04060d]/80 p-2 sm:p-6 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="wp-apple-enter wp-scroll relative max-h-[88dvh] w-full max-w-xl overflow-hidden overflow-y-auto rounded-[30px] border border-white/[0.14] bg-[#0f1422] p-6 sm:p-8 shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b ${quickLookChapter.cardGlowClass}`}
            />

            <div className="relative flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${QuickLookVisual.tileGradient} text-white shadow-lg`}
                >
                  <QuickLookIcon className="h-6 w-6" />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-medium text-sky-300">
                    {quickLookProject.categoryLabel ?? quickLookProject.category}
                  </p>
                  <h2
                    id="quicklook-title"
                    className="mt-0.5 text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-white"
                  >
                    {cleanTitle(quickLookProject.name)}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQuickLookId(null)}
                aria-label="Close project details"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.08] text-slate-300 transition hover:bg-white/[0.16] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="relative mt-5 text-[15px] leading-relaxed text-slate-200">
              {quickLookProject.description}
            </p>

            {quickLookProject.features && quickLookProject.features.length > 0 && (
              <div className="relative mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.04] p-4 sm:p-5">
                <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Key Highlights
                </div>
                <ul className="mt-3 space-y-2">
                  {quickLookProject.features.map((feat) => (
                    <li
                      key={feat}
                      className="flex items-start gap-2.5 text-[13.5px] text-slate-100"
                    >
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="relative mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-5">
              {orderedVisibleProjects.length > 1 && quickLookIdx >= 0 ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Previous project"
                    onClick={() =>
                      setQuickLookId(
                        orderedVisibleProjects[
                          (quickLookIdx - 1 + orderedVisibleProjects.length) %
                            orderedVisibleProjects.length
                        ].id
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] text-slate-200 transition hover:bg-white/[0.14] hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next project"
                    onClick={() =>
                      setQuickLookId(
                        orderedVisibleProjects[
                          (quickLookIdx + 1) % orderedVisibleProjects.length
                        ].id
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.06] text-slate-200 transition hover:bg-white/[0.14] hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                    {quickLookIdx + 1} / {orderedVisibleProjects.length}
                  </span>
                </div>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => launchExternalUrl(quickLookProject.primaryUrl)}
                className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${quickLookChapter.ctaClass} px-5 py-2.5 text-[13px] font-semibold text-white transition hover:brightness-110 active:scale-[0.98]`}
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
