export type QualityPreset = 'ULTRA' | 'BALANCED' | 'LITE';

export type TimeOfDay = 'golden_hour' | 'daylight' | 'blue_hour' | 'twilight';

export type WorldExperienceState =
  | 'loading'
  | 'intro'
  | 'city'
  | 'tower_approach'
  | 'tower_interior'
  | 'floor_focus'
  | 'project_inspect'
  | 'exploded'
  | 'studio'
  | 'fallback_2d';

export type CameraMode =
  | 'free'
  | 'orbit'
  | 'first_person'
  | 'focus_object'
  | 'floor_inspection'
  | 'interior_navigation'
  | 'cinematic_transition'
  | 'return_to_world';

export type ExplodedMachineState =
  | 'idle'
  | 'expanding'
  | 'expanded'
  | 'focusing_component'
  | 'collapsing';

export type ProjectCategory =
  | '3d'
  | 'mobile'
  | 'healthcare'
  | 'gaming'
  | 'music'
  | 'utility'
  | 'ai'
  | 'analytics'
  | 'verification'
  | 'learning'
  | 'navigation'
  | 'finance'
  | 'ecommerce'
  | 'education';

export type FloorKey =
  | 'ground_about'
  | 'floor_1_projects'
  | 'floor_2_skills'
  | 'floor_3_achievements'
  | 'floor_4_experience'
  | 'top_floor_contact';

export interface Vec3Tuple {
  0: number;
  1: number;
  2: number;
}

export interface TransformSpec {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: [number, number, number];
}

export interface ProjectComponentItem {
  id: string;
  projectId: string;
  name: string;
  meshGroupName: string;
  description: string;
  thumbnail: string;
  modelRef: string;
  destinationUrl: string;
  technologies: string[];
  originalTransform: TransformSpec;
  expandedTransform: TransformSpec;
  durationSec: number;
  delaySec: number;
}

export interface PortfolioProject {
  id: string;
  name: string;
  category: ProjectCategory;
  categoryLabel?: string;
  description: string;
  features?: string[];
  tier?: 'lower' | 'mezzanine';
  modelUrl: string;
  previewImage: string;
  technologies: string[];
  primaryUrl: string;
  floorIndex: number;
  anchorPosition: [number, number, number];
  anchorRotationY?: number;
  components: ProjectComponentItem[];
}

export interface TowerFloorDefinition {
  index: number;
  key: FloorKey;
  code: string;
  title: string;
  subtitle: string;
  summary: string;
  elevationY: number;
  height: number;
  radius: number;
  cantileverOffsetX: number;
  accentColor: string;
  meshGroupNames: string[];
  cameraInspectPosition: [number, number, number];
  cameraInspectTarget: [number, number, number];
  interiorCameraPosition: [number, number, number];
  interiorCameraTarget: [number, number, number];
  highlights: string[];
}

export interface OwnerProfile {
  name: string;
  role: string;
  headline: string;
  bio: string;
  location: string;
  education: string[];
  skills: { group: string; items: string[] }[];
  achievements: { title: string; year: string; detail: string }[];
  experience: { role: string; organization: string; period: string; summary: string }[];
  contact: {
    email: string;
    github: string;
    linkedin: string;
    website: string;
    resumeUrl: string;
  };
}

export interface WorldSettings {
  worldName: string;
  tagline: string;
  timeOfDay: TimeOfDay;
  qualityPreset: QualityPreset;
  published: boolean;
  cameraStartPosition: [number, number, number];
  cameraStartTarget: [number, number, number];
}

export interface TowerPartManifest {
  id: string;
  meshName: string;
  label: string;
  category: 'foundation' | 'core' | 'facade' | 'floor' | 'cantilever' | 'crown' | 'entrance' | 'crest';
  floorIndex: number | null;
  selectable: boolean;
  description: string;
  explodedOffset: [number, number, number];
  explodedRotation: [number, number, number];
  delaySec: number;
  durationSec: number;
}

export interface URLValidationResult {
  valid: boolean;
  normalizedUrl: string | null;
  reason?: string;
}

export interface NavigationInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  sprint: boolean;
  joystickX: number;
  joystickY: number;
}

export interface AssetLoadStatus {
  total: number;
  loaded: number;
  progress: number;
  activeLabel: string;
  errors: string[];
}
