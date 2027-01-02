import { create } from 'zustand';
import {
  DEFAULT_OWNER_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_WORLD_SETTINGS,
  TOWER_FLOORS,
  computeProjectInspectCameraPose,
} from '../data/defaultPortfolio';
import {
  AVAILABLE_PROJECT_MODELS,
  CUSTOM_MONOLITH_URL,
  GALLERY_FLOOR_INDICES,
  buildComponentsForModel,
  relayoutProjectsOnFloor,
} from '../utils/projectLayout';
import {
  clearPersistedProjects,
  loadPersistedProjects,
  savePersistedProjects,
} from '../utils/projectStorage';
import { getInitialQualityPreset } from '../utils/mobileViewport';
import { createWorldportRuntime, type WorldportRuntime } from '../engines';
import type { CameraPose } from '../engines/CameraController';
import type { InteractionTarget } from '../engines/ObjectInteractionEngine';
import { URLManager, type URLLaunchOutcome } from '../engines/URLManager';
import type {
  AssetLoadStatus,
  CameraMode,
  ExplodedMachineState,
  OwnerProfile,
  PortfolioProject,
  QualityPreset,
  TimeOfDay,
  WorldExperienceState,
  WorldSettings,
} from '../types/worldport';

export const worldRuntime: WorldportRuntime = createWorldportRuntime();

interface WorldStoreState {
  experienceState: WorldExperienceState;
  cameraMode: CameraMode;
  cameraPose: CameraPose;
  cameraRevision: number;
  settings: WorldSettings;
  profile: OwnerProfile;
  projects: PortfolioProject[];
  selectedFloorIndex: number | null;
  hoveredTarget: InteractionTarget | null;
  selectedTarget: InteractionTarget | null;
  selectedProjectId: string | null;
  selectedComponentId: string | null;
  floorPageByIndex: Record<number, number>;
  projectManagerOpen: boolean;
  editingProjectId: string | null;
  towerCutaway: boolean;
  towerExplodedState: ExplodedMachineState;
  projectExplodedState: ExplodedMachineState;
  assetStatus: AssetLoadStatus;
  urlToast: URLLaunchOutcome | null;
  reducedMotion: boolean;
  towerHoveredPartId: string | null;
  towerApproachPromptVisible: boolean;
  compassHeadingDeg: number;

  // Actions
  setAssetProgress: (loaded: number, total: number, label: string) => void;
  finishLoading: () => void;
  enterWorld: () => void;
  skipIntro: () => void;
  setExperienceState: (next: WorldExperienceState) => void;
  setQualityPreset: (preset: QualityPreset) => void;
  setTimeOfDay: (timeOfDay: TimeOfDay) => void;
  setCameraMode: (mode: CameraMode) => void;
  requestCameraTransition: (pose: CameraPose, mode?: CameraMode) => void;
  resetCamera: () => void;
  setHoveredTarget: (target: InteractionTarget | null) => void;
  setSelectedTarget: (target: InteractionTarget | null) => void;
  setTowerHoveredPartId: (partId: string | null) => void;
  setTowerApproachPromptVisible: (visible: boolean) => void;
  setCompassHeadingDeg: (deg: number) => void;
  selectFloor: (floorIndex: number | null, enterInterior?: boolean) => void;
  enterTower: () => void;
  exitTowerToCity: () => void;
  toggleTowerCutaway: (force?: boolean) => void;
  setTowerExplodedState: (state: ExplodedMachineState) => void;
  inspectProject: (projectId: string | null) => void;
  setFloorPage: (floorIndex: number, page: number) => void;
  openProjectManager: (editProjectId?: string | null) => void;
  closeProjectManager: () => void;
  addProject: (input: {
    name: string;
    categoryLabel: string;
    description: string;
    features: string[];
    primaryUrl: string;
    floorIndex: number;
    modelId: string;
    customModelUrl?: string;
  }) => { ok: boolean; error?: string; project?: PortfolioProject };
  updateProject: (
    id: string,
    patch: {
      name: string;
      categoryLabel: string;
      description: string;
      features: string[];
      primaryUrl: string;
      floorIndex: number;
      modelId: string;
      customModelUrl?: string;
    }
  ) => { ok: boolean; error?: string };
  deleteProject: (id: string) => void;
  importProjects: (projects: PortfolioProject[]) => void;
  resetProjectsToDefault: () => void;
  selectComponent: (componentId: string | null) => void;
  setProjectExplodedState: (state: ExplodedMachineState) => void;
  launchExternalUrl: (url: string) => URLLaunchOutcome;
  clearUrlToast: () => void;
  toggle2DFallback: () => void;
  setReducedMotion: (enabled: boolean) => void;
  handleEscape: () => void;
}

export const useWorldStore = create<WorldStoreState>((set, get) => ({
  experienceState: 'loading',
  cameraMode: 'cinematic_transition',
  cameraPose: worldRuntime.camera.getPose(),
  cameraRevision: 0,
  settings: {
    ...DEFAULT_WORLD_SETTINGS,
    qualityPreset: getInitialQualityPreset(DEFAULT_WORLD_SETTINGS.qualityPreset),
  },
  profile: DEFAULT_OWNER_PROFILE,
  projects: loadPersistedProjects(),
  selectedFloorIndex: null,
  hoveredTarget: null,
  selectedTarget: null,
  selectedProjectId: null,
  selectedComponentId: null,
  floorPageByIndex: { 1: 0, 2: 0, 3: 0, 4: 0 },
  projectManagerOpen: false,
  editingProjectId: null,
  towerCutaway: false,
  towerExplodedState: 'idle',
  projectExplodedState: 'idle',
  assetStatus: worldRuntime.assets.getStatus(),
  urlToast: null,
  reducedMotion: false,
  towerHoveredPartId: null,
  towerApproachPromptVisible: false,
  compassHeadingDeg: 0,

  setAssetProgress: (loaded, total, label) => {
    const status = worldRuntime.assets.updateProgress(loaded, total, label);
    set({ assetStatus: status });
  },

  finishLoading: () => {
    const current = get().experienceState;
    if (current !== 'loading') return;
    worldRuntime.world.transitionTo('intro');
    set({
      experienceState: 'intro',
      assetStatus: worldRuntime.assets.updateProgress(1, 1, 'WORLDPORT Ready'),
    });
  },

  enterWorld: () => {
    const { settings } = get();
    const pose: CameraPose = {
      position: settings.cameraStartPosition,
      target: settings.cameraStartTarget,
    };
    worldRuntime.world.transitionTo('city');
    worldRuntime.camera.setMode('orbit');
    worldRuntime.camera.setPose(pose);
    set((s) => ({
      experienceState: 'city',
      cameraMode: 'orbit',
      cameraPose: pose,
      cameraRevision: s.cameraRevision + 1,
    }));
  },

  skipIntro: () => {
    get().enterWorld();
  },

  setExperienceState: (next) => {
    worldRuntime.world.transitionTo(next);
    set({ experienceState: next });
  },

  setQualityPreset: (preset) => {
    worldRuntime.world.setQuality(preset);
    worldRuntime.environment.setQuality(preset);
    set((s) => ({
      settings: { ...s.settings, qualityPreset: preset },
    }));
  },

  setTimeOfDay: (timeOfDay) => {
    worldRuntime.environment.setTimeOfDay(timeOfDay);
    set((s) => ({
      settings: { ...s.settings, timeOfDay },
    }));
  },

  setCameraMode: (mode) => {
    worldRuntime.camera.setMode(mode);
    set({ cameraMode: mode });
  },

  requestCameraTransition: (pose, mode) => {
    if (mode) {
      worldRuntime.camera.setMode(mode);
    }
    const clamped = worldRuntime.camera.setPose(pose);
    set((s) => ({
      cameraMode: mode ?? s.cameraMode,
      cameraPose: clamped,
      cameraRevision: s.cameraRevision + 1,
    }));
  },

  resetCamera: () => {
    const def = worldRuntime.camera.getDefaultPose();
    worldRuntime.camera.setMode('orbit');
    worldRuntime.camera.setPose(def);
    worldRuntime.tower.selectFloor(null);
    worldRuntime.tower.setCutawayEnabled(false);
    worldRuntime.interaction.setHovered(null);
    if (typeof document !== 'undefined') document.body.style.cursor = 'auto';
    set((s) => ({
      experienceState: 'city',
      cameraMode: 'orbit',
      cameraPose: def,
      cameraRevision: s.cameraRevision + 1,
      selectedFloorIndex: null,
      selectedProjectId: null,
      selectedComponentId: null,
      hoveredTarget: null,
      towerHoveredPartId: null,
      projectExplodedState: 'idle',
      towerExplodedState: 'idle',
      towerCutaway: false,
      towerApproachPromptVisible: false,
    }));
  },

  setHoveredTarget: (target) => {
    worldRuntime.interaction.setHovered(target);
    set({ hoveredTarget: target });
  },

  setSelectedTarget: (target) => {
    worldRuntime.interaction.select(target);
    set({ selectedTarget: target });
  },

  setTowerHoveredPartId: (partId) => {
    worldRuntime.tower.setHoveredPartId(partId);
    set({ towerHoveredPartId: partId });
  },

  setTowerApproachPromptVisible: (visible) => {
    set({ towerApproachPromptVisible: visible });
  },

  setCompassHeadingDeg: (deg) => {
    set({ compassHeadingDeg: deg });
  },

  selectFloor: (floorIndex, enterInterior = false) => {
    if (floorIndex === null) {
      worldRuntime.tower.selectFloor(null);
      worldRuntime.tower.setCutawayEnabled(false);
      set({ selectedFloorIndex: null, towerCutaway: false, selectedProjectId: null, selectedComponentId: null });
      return;
    }

    const floor = TOWER_FLOORS.find((f) => f.index === floorIndex);
    if (!floor) return;

    worldRuntime.tower.selectFloor(floorIndex);
    worldRuntime.tower.setCutawayEnabled(true);
    const mode: CameraMode = enterInterior ? 'interior_navigation' : 'floor_inspection';
    const pose: CameraPose = enterInterior
      ? { position: floor.interiorCameraPosition, target: floor.interiorCameraTarget }
      : { position: floor.cameraInspectPosition, target: floor.cameraInspectTarget };

    worldRuntime.camera.setMode(mode);
    worldRuntime.camera.setPose(pose);
    worldRuntime.interaction.setHovered(null);
    if (typeof document !== 'undefined') document.body.style.cursor = 'auto';
    worldRuntime.world.transitionTo(enterInterior ? 'tower_interior' : 'floor_focus');

    set((s) => ({
      experienceState: enterInterior ? 'tower_interior' : 'floor_focus',
      selectedFloorIndex: floorIndex,
      towerCutaway: true,
      towerExplodedState: 'idle',
      cameraMode: mode,
      cameraPose: pose,
      cameraRevision: s.cameraRevision + 1,
      selectedProjectId: null,
      selectedComponentId: null,
      hoveredTarget: null,
      projectExplodedState: 'idle',
      towerApproachPromptVisible: false,
    }));
  },

  enterTower: () => {
    get().selectFloor(0, true);
  },

  exitTowerToCity: () => {
    get().resetCamera();
  },

  toggleTowerCutaway: (force) => {
    const next = force ?? !get().towerCutaway;
    worldRuntime.tower.setCutawayEnabled(next);
    set({ towerCutaway: next });
  },

  setTowerExplodedState: (state) => {
    set({
      towerExplodedState: state,
      experienceState: state === 'idle' ? (get().selectedFloorIndex !== null ? 'floor_focus' : 'city') : 'exploded',
    });
  },

  inspectProject: (projectId) => {
    if (!projectId) {
      get().selectFloor(get().selectedFloorIndex ?? 1, true);
      return;
    }
    const project = get().projects.find((p) => p.id === projectId);
    if (!project) return;
    const floorIdx = project.floorIndex;
    const floorList = get().projects.filter((p) => p.floorIndex === floorIdx);
    const localIdx = floorList.findIndex((p) => p.id === projectId);
    const targetPage = localIdx >= 0 ? Math.floor(localIdx / 6) : 0;
    worldRuntime.tower.selectFloor(floorIdx);
    worldRuntime.tower.setCutawayEnabled(true);
    worldRuntime.world.transitionTo('project_inspect');
    worldRuntime.camera.setMode('focus_object');
    const pose = computeProjectInspectCameraPose(
      project.anchorPosition,
      [0, 0, 0],
      false,
      floorIdx,
      project.anchorRotationY ?? Math.PI / 2
    );
    worldRuntime.camera.setPose(pose);
    worldRuntime.interaction.setHovered(null);
    if (typeof document !== 'undefined') document.body.style.cursor = 'auto';
    set((s) => ({
      experienceState: 'project_inspect',
      selectedFloorIndex: floorIdx,
      floorPageByIndex: { ...s.floorPageByIndex, [floorIdx]: targetPage },
      towerCutaway: true,
      towerExplodedState: 'idle',
      selectedProjectId: projectId,
      selectedComponentId: null,
      hoveredTarget: null,
      projectExplodedState: 'idle',
      cameraMode: 'focus_object',
      cameraPose: pose,
      cameraRevision: s.cameraRevision + 1,
    }));
  },

  setFloorPage: (floorIndex, page) => {
    set((s) => ({
      floorPageByIndex: { ...s.floorPageByIndex, [floorIndex]: Math.max(0, page) },
      selectedProjectId: null,
      selectedComponentId: null,
    }));
  },

  openProjectManager: (editProjectId = null) => {
    set({ projectManagerOpen: true, editingProjectId: editProjectId });
  },

  closeProjectManager: () => {
    set({ projectManagerOpen: false, editingProjectId: null });
  },

  addProject: (input) => {
    const check = URLManager.validateExternalUrl(input.primaryUrl);
    if (!check.valid) return { ok: false, error: check.reason ?? 'Please enter a valid https:// URL.' };
    const cleanName = input.name.trim();
    if (!cleanName) return { ok: false, error: 'Project name is required.' };
    const floorIndex = GALLERY_FLOOR_INDICES.includes(input.floorIndex as 1 | 2 | 3 | 4)
      ? input.floorIndex
      : 4;
    const modelOption =
      AVAILABLE_PROJECT_MODELS.find((m) => m.id === input.modelId) ??
      AVAILABLE_PROJECT_MODELS[AVAILABLE_PROJECT_MODELS.length - 1];
    const customUrl = input.customModelUrl?.trim();
    const resolvedModelUrl =
      customUrl && (customUrl.startsWith('/models/') || URLManager.validateExternalUrl(customUrl).valid)
        ? customUrl
        : modelOption.modelUrl || CUSTOM_MONOLITH_URL;
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'project';
    const id = `proj-${slug}-${Date.now().toString(36).slice(-4)}`;
    const newProj: PortfolioProject = {
      id,
      name: cleanName,
      category: floorIndex === 1 ? 'mobile' : floorIndex === 2 ? 'ai' : floorIndex === 3 ? 'education' : '3d',
      categoryLabel: input.categoryLabel.trim() || modelOption.categoryHint,
      description: input.description.trim() || 'Interactive portfolio project showcase.',
      features: input.features.filter(Boolean).slice(0, 6),
      modelUrl: resolvedModelUrl,
      previewImage: '',
      technologies: input.features.filter(Boolean).slice(0, 5),
      primaryUrl: check.normalizedUrl ?? input.primaryUrl.trim(),
      floorIndex,
      anchorPosition: [0, 17.78, 0],
      anchorRotationY: Math.PI / 2,
      components: buildComponentsForModel(id, modelOption, check.normalizedUrl ?? input.primaryUrl.trim(), cleanName),
    };
    const nextList = relayoutProjectsOnFloor([...get().projects, newProj], floorIndex);
    savePersistedProjects(nextList);
    const floorItems = nextList.filter((p) => p.floorIndex === floorIndex);
    const targetPage = Math.max(0, Math.floor((floorItems.length - 1) / 6));
    set((s) => ({
      projects: nextList,
      floorPageByIndex: { ...s.floorPageByIndex, [floorIndex]: targetPage },
      urlToast: { ok: true, url: null, message: `Added "${cleanName}" to F${floorIndex} (Wing ${targetPage + 1}).` },
    }));
    return { ok: true, project: nextList.find((p) => p.id === id) ?? newProj };
  },

  updateProject: (id, patch) => {
    const check = URLManager.validateExternalUrl(patch.primaryUrl);
    if (!check.valid) return { ok: false, error: check.reason ?? 'Please enter a valid https:// URL.' };
    const cleanName = patch.name.trim();
    if (!cleanName) return { ok: false, error: 'Project name is required.' };
    const floorIndex = GALLERY_FLOOR_INDICES.includes(patch.floorIndex as 1 | 2 | 3 | 4)
      ? patch.floorIndex
      : 4;
    const existing = get().projects.find((p) => p.id === id);
    if (!existing) return { ok: false, error: 'Project not found.' };
    const modelOption =
      AVAILABLE_PROJECT_MODELS.find((m) => m.id === patch.modelId) ??
      AVAILABLE_PROJECT_MODELS.find((m) => m.modelUrl === existing.modelUrl) ??
      AVAILABLE_PROJECT_MODELS[AVAILABLE_PROJECT_MODELS.length - 1];
    const customUrl = patch.customModelUrl?.trim();
    const resolvedModelUrl =
      customUrl && (customUrl.startsWith('/models/') || URLManager.validateExternalUrl(customUrl).valid)
        ? customUrl
        : modelOption.modelUrl;
    const updated: PortfolioProject = {
      ...existing,
      name: cleanName,
      categoryLabel: patch.categoryLabel.trim() || modelOption.categoryHint,
      description: patch.description.trim(),
      features: patch.features.filter(Boolean).slice(0, 6),
      primaryUrl: check.normalizedUrl ?? patch.primaryUrl.trim(),
      floorIndex,
      modelUrl: resolvedModelUrl,
      components:
        resolvedModelUrl !== existing.modelUrl
          ? buildComponentsForModel(id, modelOption, check.normalizedUrl ?? patch.primaryUrl.trim(), cleanName)
          : existing.components.map((c) => ({ ...c, destinationUrl: check.normalizedUrl ?? patch.primaryUrl.trim() })),
    };
    let nextList = get().projects.map((p) => (p.id === id ? updated : p));
    nextList = relayoutProjectsOnFloor(nextList, existing.floorIndex);
    if (floorIndex !== existing.floorIndex) {
      nextList = relayoutProjectsOnFloor(nextList, floorIndex);
    }
    savePersistedProjects(nextList);
    set({
      projects: nextList,
      urlToast: { ok: true, url: null, message: `Updated "${cleanName}".` },
    });
    return { ok: true };
  },

  deleteProject: (id) => {
    const target = get().projects.find((p) => p.id === id);
    if (!target) return;
    let nextList = get().projects.filter((p) => p.id !== id);
    nextList = relayoutProjectsOnFloor(nextList, target.floorIndex);
    savePersistedProjects(nextList);
    set((s) => ({
      projects: nextList,
      selectedProjectId: s.selectedProjectId === id ? null : s.selectedProjectId,
      selectedComponentId: s.selectedProjectId === id ? null : s.selectedComponentId,
      urlToast: { ok: true, url: null, message: `Removed "${target.name}" from F${target.floorIndex}.` },
    }));
  },

  importProjects: (imported) => {
    savePersistedProjects(imported);
    set({
      projects: imported,
      floorPageByIndex: { 1: 0, 2: 0, 3: 0, 4: 0 },
      selectedProjectId: null,
      selectedComponentId: null,
      urlToast: { ok: true, url: null, message: `Imported ${imported.length} projects cleanly.` },
    });
  },

  resetProjectsToDefault: () => {
    clearPersistedProjects();
    set({
      projects: DEFAULT_PROJECTS,
      floorPageByIndex: { 1: 0, 2: 0, 3: 0, 4: 0 },
      selectedProjectId: null,
      selectedComponentId: null,
      urlToast: { ok: true, url: null, message: 'Restored original 15 portfolio projects.' },
    });
  },

  selectComponent: (componentId) => {
    set({ selectedComponentId: componentId });
  },

  setProjectExplodedState: (state) => {
    set({ projectExplodedState: state });
  },

  launchExternalUrl: (url) => {
    const outcome = URLManager.launchExternalUrl(url);
    set({ urlToast: outcome });
    return outcome;
  },

  clearUrlToast: () => set({ urlToast: null }),

  toggle2DFallback: () => {
    const current = get().experienceState;
    const next: WorldExperienceState = current === 'fallback_2d' ? 'city' : 'fallback_2d';
    worldRuntime.world.transitionTo(next);
    worldRuntime.interaction.setHovered(null);
    if (typeof document !== 'undefined') document.body.style.cursor = 'auto';
    set({ experienceState: next, hoveredTarget: null });
  },

  setReducedMotion: (enabled) => {
    worldRuntime.animations.setReducedMotion(enabled);
    set({ reducedMotion: enabled });
  },

  handleEscape: () => {
    const state = get();
    if (state.selectedComponentId) {
      set({ selectedComponentId: null });
      return;
    }
    if (state.projectExplodedState !== 'idle') {
      set({ projectExplodedState: 'collapsing' });
      return;
    }
    if (state.selectedProjectId) {
      get().selectFloor(state.selectedFloorIndex ?? 1, true);
      return;
    }
    if (state.towerExplodedState !== 'idle') {
      set({ towerExplodedState: 'collapsing' });
      return;
    }
    if (state.selectedFloorIndex !== null || state.towerCutaway) {
      get().exitTowerToCity();
      return;
    }
    if (state.experienceState === 'fallback_2d') {
      get().toggle2DFallback();
    }
  },
}));
