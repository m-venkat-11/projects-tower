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
}

export const LIGHTING_THEMES: Record<TimeOfDay, LightingThemePreset> = {
  golden_hour: {
    id: 'golden_hour',
    label: 'Golden Sunset',
    // Natural slate-blue upper sky softening into atmospheric sunset mist
    skyZenith: '#214578',
    skyMid: '#587da8',
    skyHorizon: '#d8c5b2',
    fogColor: '#c7c2be',
    fogDensity: 0.00128,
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
    waterColor: '#12314a',
    buildingEmissiveMultiplier: 0.48,
    towerWindowGlow: 0.56,
  },
  daylight: {
    id: 'daylight',
    label: 'Midtown Daylight',
    skyZenith: '#1d569b',
    skyMid: '#6ba0d4',
    skyHorizon: '#d4e6f5',
    fogColor: '#c3d8eb',
    fogDensity: 0.00078,
    sunColor: '#fff8ee',
    sunIntensity: 3.5,
    sunPosition: [220, 310, 175],
    fillLightColor: '#99c4f7',
    fillLightIntensity: 1.1,
    ambientColor: '#89add4',
    ambientIntensity: 0.78,
    hemisphereSky: '#dceeff',
    hemisphereGround: '#374151',
    hemisphereIntensity: 1.05,
    waterColor: '#164468',
    buildingEmissiveMultiplier: 0.14,
    towerWindowGlow: 0.22,
  },
  twilight: {
    id: 'twilight',
    label: 'Manhattan Night',
    skyZenith: '#070c18',
    skyMid: '#12223d',
    skyHorizon: '#274066',
    fogColor: '#142138',
    fogDensity: 0.00115,
    sunColor: '#8ab8ff',
    sunIntensity: 1.55,
    sunPosition: [-190, 155, 180],
    fillLightColor: '#4c79b8',
    fillLightIntensity: 0.75,
    ambientColor: '#263d66',
    ambientIntensity: 0.55,
    hemisphereSky: '#4772ab',
    hemisphereGround: '#0c121e',
    hemisphereIntensity: 0.7,
    waterColor: '#0b192b',
    buildingEmissiveMultiplier: 1.35,
    towerWindowGlow: 1.45,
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
}

export const QUALITY_CONFIGS: Record<QualityPreset, QualityConfig> = {
  ULTRA: {
    preset: 'ULTRA',
    dpr: [1, 1.65],
    shadows: true,
    shadowMapSize: 1536,
    skylineDensity: 1,
    distantRingCount: 110,
    cloudCount: 18,
    envMapResolution: 256,
    enableGlassClearcoat: true,
  },
  BALANCED: {
    preset: 'BALANCED',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    skylineDensity: 0.85,
    distantRingCount: 80,
    cloudCount: 12,
    envMapResolution: 128,
    enableGlassClearcoat: true,
  },
  LITE: {
    preset: 'LITE',
    dpr: [1, 1.35],
    shadows: false,
    shadowMapSize: 512,
    skylineDensity: 0.6,
    distantRingCount: 48,
    cloudCount: 6,
    envMapResolution: 64,
    enableGlassClearcoat: false,
  },
};
