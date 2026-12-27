import type { QualityPreset, TimeOfDay } from '../types/worldport';

export interface LightingThemePreset {
  id: TimeOfDay;
  label: string;
  skyZenith: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillLightColor: string;
  fillLightIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  hemisphereSky: string;
  hemisphereGround: string;
  hemisphereIntensity: number;
  waterColor: string;
  buildingEmissiveMultiplier: number;
  towerWindowGlow: number;
  exposure: number;
  bloomIntensity: number;
  bloomThreshold: number;
  bloomRadius: number;
  aoIntensity: number;
  volumetricIntensity: number;
  volumetricColor: string;
  envMapIntensity: number;
}

export const LIGHTING_THEMES: Record<TimeOfDay, LightingThemePreset> = {
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    skyZenith: '#1a5296',
    skyMid: '#689fd6',
    skyHorizon: '#dce8f5',
    fogColor: '#d4e2f0',
    fogDensity: 0.00095,
    sunColor: '#fff5e4',
    sunIntensity: 3.4,
    sunPosition: [240, 210, 175],
    fillLightColor: '#99c4f7',
    fillLightIntensity: 1.08,
    ambientColor: '#89add4',
    ambientIntensity: 0.72,
    hemisphereSky: '#dceeff',
    hemisphereGround: '#374151',
    hemisphereIntensity: 1.0,
    waterColor: '#0d3659',
    buildingEmissiveMultiplier: 0.14,
    towerWindowGlow: 0.22,
    exposure: 1.02,
    bloomIntensity: 0.18,
    bloomThreshold: 1.15,
    bloomRadius: 0.42,
    aoIntensity: 1.15,
    volumetricIntensity: 0.16,
    volumetricColor: '#e8f1ff',
    envMapIntensity: 1.18,
  },
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Hour',
    // Natural slate-blue upper sky softening into atmospheric sunset mist
    skyZenith: '#214578',
    skyMid: '#587da8',
    skyHorizon: '#d8c5b2',
    fogColor: '#cfbfb1',
    fogDensity: 0.00118,
    sunColor: '#ffe0b8',
    sunIntensity: 3.15,
    sunPosition: [260, 120, 175],
    fillLightColor: '#98c0f0',
    fillLightIntensity: 1.15,
    ambientColor: '#7a96bd',
    ambientIntensity: 0.68,
    hemisphereSky: '#bed8fa',
    hemisphereGround: '#3c4352',
    hemisphereIntensity: 1.0,
    waterColor: '#0c2740',
    buildingEmissiveMultiplier: 0.48,
    towerWindowGlow: 0.56,
    exposure: 1.04,
    bloomIntensity: 0.24,
    bloomThreshold: 1.08,
    bloomRadius: 0.48,
    aoIntensity: 1.25,
    volumetricIntensity: 0.24,
    volumetricColor: '#ffd4a3',
    envMapIntensity: 1.22,
  },
  blue_hour: {
    id: 'blue_hour',
    label: 'Blue Hour',
    // Cool cobalt urban twilight sky contrasted with warm architectural interiors
    skyZenith: '#10254a',
    skyMid: '#244b85',
    skyHorizon: '#567cb3',
    fogColor: '#36568a',
    fogDensity: 0.00112,
    sunColor: '#ffc894',
    sunIntensity: 1.85,
    sunPosition: [230, 72, 185],
    fillLightColor: '#7aa9eb',
    fillLightIntensity: 0.96,
    ambientColor: '#5c84bf',
    ambientIntensity: 0.64,
    hemisphereSky: '#7fb0f2',
    hemisphereGround: '#29354d',
    hemisphereIntensity: 0.92,
    waterColor: '#0c2b52',
    buildingEmissiveMultiplier: 1.05,
    towerWindowGlow: 1.18,
    exposure: 1.06,
    bloomIntensity: 0.3,
    bloomThreshold: 1.02,
    bloomRadius: 0.52,
    aoIntensity: 1.28,
    volumetricIntensity: 0.22,
    volumetricColor: '#88b8ff',
    envMapIntensity: 1.14,
  },
  twilight: {
    id: 'twilight',
    label: 'Night',
    skyZenith: '#0b1833',
    skyMid: '#183261',
    skyHorizon: '#2f548c',
    fogColor: '#1d3763',
    fogDensity: 0.00105,
    sunColor: '#b7d6ff',
    sunIntensity: 1.48,
    sunPosition: [185, 220, 195],
    fillLightColor: '#6f9ce0',
    fillLightIntensity: 0.72,
    ambientColor: '#4a6ea8',
    ambientIntensity: 0.56,
    hemisphereSky: '#6893d4',
    hemisphereGround: '#24314a',
    hemisphereIntensity: 0.78,
    waterColor: '#0d2647',
    buildingEmissiveMultiplier: 1.45,
    towerWindowGlow: 1.55,
    exposure: 1.05,
    bloomIntensity: 0.34,
    bloomThreshold: 0.98,
    bloomRadius: 0.55,
    aoIntensity: 1.32,
    volumetricIntensity: 0.26,
    volumetricColor: '#7cb4ff',
    envMapIntensity: 1.08,
  },
};

export interface QualityConfig {
  preset: QualityPreset;
  dpr: [number, number];
  shadows: boolean;
  shadowMapSize: number;
  skylineDensity: number;
  distantRingCount: number;
  cloudCount: number;
  envMapResolution: number;
  enableGlassClearcoat: boolean;
  textureSize: number;
  anisotropy: number;
  enableNormalMaps: boolean;
  enableAO: boolean;
  enableBloom: boolean;
  enablePlanarReflections: boolean;
  planarReflectorResolution: number;
  enableVolumetric: boolean;
  enableDoF: boolean;
  enableSubsurfaceScattering: boolean;
  enableWetRoads: boolean;
}

export const QUALITY_CONFIGS: Record<QualityPreset, QualityConfig> = {
  ULTRA: {
    preset: 'ULTRA',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 2048,
    skylineDensity: 1,
    distantRingCount: 110,
    cloudCount: 18,
    envMapResolution: 256,
    enableGlassClearcoat: true,
    textureSize: 1024,
    anisotropy: 8,
    enableNormalMaps: true,
    enableAO: true,
    enableBloom: true,
    enablePlanarReflections: true,
    planarReflectorResolution: 512,
    enableVolumetric: true,
    enableDoF: true,
    enableSubsurfaceScattering: true,
    enableWetRoads: true,
  },
  BALANCED: {
    preset: 'BALANCED',
    dpr: [1, 1.35],
    shadows: true,
    shadowMapSize: 1024,
    skylineDensity: 0.85,
    distantRingCount: 80,
    cloudCount: 12,
    envMapResolution: 128,
    enableGlassClearcoat: true,
    textureSize: 512,
    anisotropy: 4,
    enableNormalMaps: true,
    enableAO: true,
    enableBloom: true,
    enablePlanarReflections: true,
    planarReflectorResolution: 256,
    enableVolumetric: true,
    enableDoF: false,
    enableSubsurfaceScattering: true,
    enableWetRoads: true,
  },
  LITE: {
    preset: 'LITE',
    dpr: [1, 1.15],
    shadows: false,
    shadowMapSize: 512,
    skylineDensity: 0.6,
    distantRingCount: 48,
    cloudCount: 6,
    envMapResolution: 64,
    enableGlassClearcoat: false,
    textureSize: 256,
    anisotropy: 1,
    enableNormalMaps: false,
    enableAO: false,
    enableBloom: false,
    enablePlanarReflections: false,
    planarReflectorResolution: 128,
    enableVolumetric: false,
    enableDoF: false,
    enableSubsurfaceScattering: false,
    enableWetRoads: false,
  },
};
