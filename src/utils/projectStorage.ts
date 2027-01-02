import { DEFAULT_PROJECTS } from '../data/defaultPortfolio';
import { URLManager } from '../engines/URLManager';
import type { PortfolioProject, ProjectCategory } from '../types/worldport';
import { CUSTOM_MONOLITH_URL, GALLERY_FLOOR_INDICES, relayoutProjectsOnFloor } from './projectLayout';

const STORAGE_KEY = 'worldport.projects.v3';
const LEGACY_STORAGE_KEY = 'worldport.projects.v2';

const VALID_CATEGORIES = new Set<ProjectCategory>([
  '3d',
  'mobile',
  'healthcare',
  'gaming',
  'music',
  'utility',
  'ai',
  'analytics',
  'verification',
  'learning',
  'navigation',
  'finance',
  'ecommerce',
  'education',
]);

function sanitizeProject(raw: unknown): PortfolioProject | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<PortfolioProject>;
  if (!obj.id || !obj.name || !obj.primaryUrl) return null;
  if (!URLManager.validateExternalUrl(obj.primaryUrl).valid) return null;

  const rawFloor = Number(obj.floorIndex);
  const floorIndex = GALLERY_FLOOR_INDICES.includes(rawFloor as 1 | 2 | 3 | 4) ? rawFloor : 4;
  const category: ProjectCategory =
    obj.category && VALID_CATEGORIES.has(obj.category) ? obj.category : '3d';

  const modelUrl =
    typeof obj.modelUrl === 'string' &&
    (obj.modelUrl.startsWith('/models/') ||
      obj.modelUrl === CUSTOM_MONOLITH_URL ||
      URLManager.validateExternalUrl(obj.modelUrl).valid)
      ? obj.modelUrl
      : CUSTOM_MONOLITH_URL;

  return {
    id: String(obj.id).trim(),
    name: String(obj.name).trim().slice(0, 80),
    category,
    categoryLabel: obj.categoryLabel ? String(obj.categoryLabel).trim().slice(0, 80) : undefined,
    description: String(obj.description ?? '').trim().slice(0, 600),
    features: Array.isArray(obj.features)
      ? obj.features.map((f) => String(f).trim()).filter(Boolean).slice(0, 8)
      : [],
    tier: obj.tier ?? 'lower',
    modelUrl,
    previewImage: typeof obj.previewImage === 'string' ? obj.previewImage : '',
    technologies: Array.isArray(obj.technologies)
      ? obj.technologies.map((t) => String(t).trim()).filter(Boolean).slice(0, 10)
      : [],
    primaryUrl: String(obj.primaryUrl).trim(),
    floorIndex,
    anchorPosition:
      Array.isArray(obj.anchorPosition) && obj.anchorPosition.length === 3
        ? [Number(obj.anchorPosition[0]), Number(obj.anchorPosition[1]), Number(obj.anchorPosition[2])]
        : [0, 17.78, 0],
    anchorRotationY: typeof obj.anchorRotationY === 'number' ? obj.anchorRotationY : Math.PI / 2,
    components: Array.isArray(obj.components) ? obj.components : [],
  };
}

export function loadPersistedProjects(): PortfolioProject[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_PROJECTS;
  }
  try {
    const rawV3 = window.localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed.map(sanitizeProject).filter((p): p is PortfolioProject => p !== null);
        if (clean.length > 0) {
          let out = clean;
          for (const fi of GALLERY_FLOOR_INDICES) {
            out = relayoutProjectsOnFloor(out, fi);
          }
          return out;
        }
      }
    }

    // One-time seamless migration from v2: preserve any user-added custom projects alongside updated DEFAULT_PROJECTS
    const rawLegacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawLegacy) {
      const parsedLegacy = JSON.parse(rawLegacy);
      if (Array.isArray(parsedLegacy)) {
        const defaultIds = new Set(DEFAULT_PROJECTS.map((p) => p.id));
        const customEntries = parsedLegacy
          .map(sanitizeProject)
          .filter((p): p is PortfolioProject => p !== null && !defaultIds.has(p.id));
        if (customEntries.length > 0) {
          let merged = [...DEFAULT_PROJECTS, ...customEntries];
          for (const fi of GALLERY_FLOOR_INDICES) {
            merged = relayoutProjectsOnFloor(merged, fi);
          }
          return merged;
        }
      }
    }

    return DEFAULT_PROJECTS;
  } catch {
    return DEFAULT_PROJECTS;
  }
}

export function savePersistedProjects(projects: PortfolioProject[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearPersistedProjects(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}

export function exportProjectsJson(projects: PortfolioProject[]): string {
  return JSON.stringify(projects, null, 2);
}

export function parseImportedProjectsJson(jsonText: string): {
  ok: boolean;
  projects?: PortfolioProject[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const clean = list.map(sanitizeProject).filter((p): p is PortfolioProject => p !== null);
    if (clean.length === 0) {
      return { ok: false, error: 'No valid projects with name and HTTPS link found in JSON.' };
    }
    let out = clean;
    for (const fi of GALLERY_FLOOR_INDICES) {
      out = relayoutProjectsOnFloor(out, fi);
    }
    return { ok: true, projects: out };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON file.' };
  }
}
