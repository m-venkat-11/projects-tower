import { create } from 'zustand';
import {
  DEFAULT_OWNER_PROFILE,
  DEFAULT_PROJECTS,
  DEFAULT_WORLD_SETTINGS,
  TOWER_FLOORS,
  computeProjectInspectCameraPose,
} from '../data/defaultPortfolio';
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
  settings: DEFAULT_WORLD_SETTINGS,
  profile: DEFAULT_OWNER_PROFILE,
  projects: DEFAULT_PROJECTS,
  selectedFloorIndex: null,
  hoveredTarget: null,
  selectedTarget: null,
  selectedProjectId: null,
  selectedComponentId: null,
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
