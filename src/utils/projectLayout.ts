import type { PortfolioProject } from '../types/worldport';

export const GALLERY_FLOOR_INDICES = [1, 2, 3, 4] as const;
export const MAX_BAYS_PER_FLOOR_PAGE = 6;

export interface ModelCatalogOption {
  id: string;
  label: string;
  modelUrl: string;
  categoryHint: string;
  compNames: string[];
}

export const CUSTOM_MONOLITH_URL = '__monolith__';

export const AVAILABLE_PROJECT_MODELS: ModelCatalogOption[] = [
  { id: 'worldport-tower', label: 'Skyscraper City Diorama', modelUrl: '/models/projects/worldport-tower.glb', categoryHint: '3D / Architecture', compNames: ['Comp_CityPlinth', 'Comp_TowerSpine', 'Comp_SkyDeck', 'Comp_NavRing'] },
  { id: 'gylphpad-controller', label: 'Smartphone & Laptop Controller', modelUrl: '/models/projects/gylphpad-controller.glb', categoryHint: 'Android / Hardware', compNames: ['Comp_ChargerDock', 'Comp_PhoneBody', 'Comp_TouchGlass', 'Comp_GyroGimbal'] },
  { id: 'hospital', label: 'Hospital & Medical Wing', modelUrl: '/models/projects/hospital.glb', categoryHint: 'Healthcare', compNames: ['Comp_AdminBase', 'Comp_EmergencyWing', 'Comp_MainAtrium', 'Comp_PatientTower', 'Comp_HelipadRoof'] },
  { id: 'duelverse-arena', label: 'Gaming Arena & Arcade', modelUrl: '/models/projects/duelverse-arena.glb', categoryHint: 'Gaming / Multiplayer', compNames: ['Comp_LobbyHub', 'Comp_PlayerPods', 'Comp_ScoreboardArch', 'Comp_MiniGameHolo'] },
  { id: 'music-studio', label: 'Audio Console & Speakers', modelUrl: '/models/projects/music-studio.glb', categoryHint: 'Audio / Music', compNames: ['Comp_MixerConsole', 'Comp_SynthDeck', 'Comp_SpeakerArray'] },
  { id: 'digital-room', label: 'Furnished Digital Room', modelUrl: '/models/projects/digital-room.glb', categoryHint: 'Utility / Personal', compNames: ['Comp_IndexCore', 'Comp_RoomDesk', 'Comp_LinkVault', 'Comp_MediaWall'] },
  { id: 'meridian-news', label: 'News Broadcast & Globe', modelUrl: '/models/projects/meridian-news.glb', categoryHint: 'AI / News', compNames: ['Comp_BroadcastDesk', 'Comp_TickerWall', 'Comp_AIRadarTools', 'Comp_RefreshBeacon'] },
  { id: 'aego-emergency', label: 'Emergency Station & Drone', modelUrl: '/models/projects/aego-emergency.glb', categoryHint: 'Healthcare / Mobile', compNames: ['Comp_EmergencyBase', 'Comp_EmergencyBeacon', 'Comp_ChatGlass', 'Comp_ThemeFrame'] },
  { id: 'library-center', label: 'Library & Knowledge Archive', modelUrl: '/models/projects/library-center.glb', categoryHint: 'Education / Docs', compNames: ['Comp_KnowledgePlaza', 'Comp_LibraryAtrium', 'Comp_ArchiveStacks', 'Comp_LectureTheater'] },
  { id: 'commerce-hub', label: 'Retail Store & Analytics Robot', modelUrl: '/models/projects/commerce-hub.glb', categoryHint: 'AI / E-Commerce', compNames: ['Comp_FulfillmentHub', 'Comp_CatalogDome', 'Comp_StorefrontPavilion', 'Comp_CheckoutAtrium'] },
  { id: 'ad-evidence', label: 'Billboard & Forensic Lab', modelUrl: '/models/projects/ad-evidence.glb', categoryHint: 'AI / Verification', compNames: ['Comp_VerifyBase', 'Comp_SourcePillars', 'Comp_ClaimPrism', 'Comp_AuditLens'] },
  { id: 'v-vision-engine', label: 'AI Vision Studio & Server', modelUrl: '/models/projects/v-vision-engine.glb', categoryHint: 'Dev Tools / AI', compNames: ['Comp_TerminalBase', 'Comp_MemoryStack', 'Comp_PointerGraph', 'Comp_ExecutionHalo'] },
  { id: 'javadesk-ide', label: 'Java IDE & Coding Arena', modelUrl: '/models/projects/javadesk-ide.glb', categoryHint: 'Java / Dev Labs', compNames: ['Comp_IdeWorkstation', 'Comp_ArenaBoard', 'Comp_JvmMug', 'Comp_CompilerRing'] },
  { id: 'pathwise-gps', label: 'Vehicle, Compass & GPS Mast', modelUrl: '/models/projects/pathwise-gps.glb', categoryHint: 'Navigation / GPS', compNames: ['Comp_TerrainMap', 'Comp_RoutePath', 'Comp_LandmarkPins', 'Comp_GpsTracker'] },
  { id: 'finance-vault', label: 'ATM, Gold & Currency Scale', modelUrl: '/models/projects/finance-vault.glb', categoryHint: 'FinTech / APIs', compNames: ['Comp_TreasuryBase', 'Comp_VaultCore', 'Comp_TradingFloor', 'Comp_ClearingTower'] },
  { id: 'custom-monolith', label: 'Architectural Glass Monolith', modelUrl: CUSTOM_MONOLITH_URL, categoryHint: 'Universal Showcase', compNames: ['Comp_MonolithBase', 'Comp_MonolithCore', 'Comp_MonolithHalo'] },
];

const FLOOR_ARC_SPECS: Record<
  number,
  { surfaceY: number; centerX: number; baseZSpan: number; backX: number; frontX: number }
> = {
  1: { surfaceY: 17.78, centerX: 2.2, baseZSpan: 4.8, backX: 0.4, frontX: 3.3 },
  2: { surfaceY: 33.74, centerX: 0.0, baseZSpan: 4.5, backX: -2.0, frontX: 1.0 },
  3: { surfaceY: 48.74, centerX: -2.6, baseZSpan: 2.7, backX: -2.9, frontX: 0.35 },
  4: { surfaceY: 63.74, centerX: 0.4, baseZSpan: 4.1, backX: -1.4, frontX: 1.6 },
};

/**
 * Computes clean East-facing gallery arc slots for any number of projects on a floor.
 * Floors hold up to 6 spacious bays per wing page; additional projects automatically
 * paginate onto Wing 2, Wing 3, ... supporting unlimited projects with zero overlap.
 */
export function computeGallerySlot(
  floorIndex: number,
  slotIndexOnPage: number,
  countOnPage: number
): { anchorPosition: [number, number, number]; anchorRotationY: number } {
  const spec = FLOOR_ARC_SPECS[floorIndex] ?? FLOOR_ARC_SPECS[1];
  const n = Math.max(1, Math.min(countOnPage, MAX_BAYS_PER_FLOOR_PAGE));
  if (n === 1) {
    return {
      anchorPosition: [spec.frontX, spec.surfaceY, 0],
      anchorRotationY: Math.PI / 2,
    };
  }
  const t = slotIndexOnPage / (n - 1); // 0..1
  const s = t * 2 - 1; // -1..+1
  const zSpan = n <= 2 ? Math.min(spec.baseZSpan, 2.7) : n <= 4 ? spec.baseZSpan : spec.baseZSpan + 0.35;
  const xCurve = 1 - s * s; // 1 at center, 0 at wings
  const x = spec.backX + (spec.frontX - spec.backX) * xCurve;
  const z = s * zSpan;
  const rotY = Math.PI / 2 + s * 0.24;
  return {
    anchorPosition: [Number(x.toFixed(2)), spec.surfaceY, Number(z.toFixed(2))],
    anchorRotationY: Number(rotY.toFixed(3)),
  };
}

export function getFloorPagesInfo(projects: PortfolioProject[], floorIndex: number) {
  const floorProjects = projects.filter((p) => p.floorIndex === floorIndex);
  const totalPages = Math.max(1, Math.ceil(floorProjects.length / MAX_BAYS_PER_FLOOR_PAGE));
  return { floorProjects, totalPages };
}

export function getProjectsOnFloorPage(
  projects: PortfolioProject[],
  floorIndex: number,
  pageIndex = 0
): PortfolioProject[] {
  const { floorProjects, totalPages } = getFloorPagesInfo(projects, floorIndex);
  const clampedPage = Math.max(0, Math.min(pageIndex, totalPages - 1));
  const start = clampedPage * MAX_BAYS_PER_FLOOR_PAGE;
  return floorProjects.slice(start, start + MAX_BAYS_PER_FLOOR_PAGE);
}

/**
 * Recomputes collision-free arc anchors for every project on a dynamic floor page,
 * while preserving hand-tuned coordinates for floors with <= 4 projects if requested.
 */
export function relayoutProjectsOnFloor(
  projects: PortfolioProject[],
  floorIndex: number
): PortfolioProject[] {
  const floorItems = projects.filter((p) => p.floorIndex === floorIndex);
  const slotMap = new Map<string, { anchorPosition: [number, number, number]; anchorRotationY: number }>();

  const totalPages = Math.ceil(floorItems.length / MAX_BAYS_PER_FLOOR_PAGE);
  for (let page = 0; page < totalPages; page++) {
    const slice = floorItems.slice(page * MAX_BAYS_PER_FLOOR_PAGE, (page + 1) * MAX_BAYS_PER_FLOOR_PAGE);
    slice.forEach((proj, idx) => {
      slotMap.set(proj.id, computeGallerySlot(floorIndex, idx, slice.length));
    });
  }

  return projects.map((proj) => {
    const placed = slotMap.get(proj.id);
    if (!placed) return proj;
    return {
      ...proj,
      anchorPosition: placed.anchorPosition,
      anchorRotationY: placed.anchorRotationY,
    };
  });
}

export function buildComponentsForModel(
  projectId: string,
  modelOption: ModelCatalogOption,
  primaryUrl: string,
  projectName: string
) {
  const offsets: Array<[number, number, number]> = [
    [0, 0.02, -0.55],
    [-0.78, 0.42, 0.3],
    [0.78, 0.48, 0.32],
    [0, 0.72, 0.12],
    [0, 0.96, 0.0],
  ];
  return modelOption.compNames.map((meshName, idx) => ({
    id: `${projectId}-comp-${idx + 1}`,
    projectId,
    name: idx === 0 ? `${projectName} Base` : `Module ${idx + 1}`,
    meshGroupName: meshName,
    description: `${projectName} interactive 3D module.`,
    thumbnail: '',
    modelRef: meshName,
    destinationUrl: primaryUrl,
    technologies: [],
    originalTransform: { position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] },
    expandedTransform: {
      position: offsets[idx] ?? [0, 1.2 + idx * 0.35, 0],
      rotation: [0, idx % 2 === 0 ? 0.15 : -0.15, 0] as [number, number, number],
    },
    durationSec: 0.72,
    delaySec: idx * 0.05,
  }));
}
