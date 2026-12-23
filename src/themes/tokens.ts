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
    fogColor: '#cfbfb1',
    fogDensity: 0.00125,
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
  },
  daylight: {
    id: 'daylight',
    label: 'Midtown Daylight',
    skyZenith: '#1d569b',
    skyMid: '#6ba0d4',
    skyHorizon: '#d4e6f5',
    fogColor: '#cee0f0',
    fogDensity: 0.00102,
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
    waterColor: '#0d3659',
    buildingEmissiveMultiplier: 0.14,
    towerWindowGlow: 0.22,
  },
  twilight: {
    id: 'twilight',
    label: 'Manhattan Night',
    skyZenith: '#03060f',
    skyMid: '#070f21',
    skyHorizon: '#122240',
    fogColor: '#0c182e',
    fogDensity: 0.00112,
    sunColor: '#4c6fa8',
    sunIntensity: 0.42,
    sunPosition: [-190, 155, 180],
    fillLightColor: '#294878',
    fillLightIntensity: 0.2,
    ambientColor: '#13213d',
    ambientIntensity: 0.16,
    hemisphereSky: '#243c66',
    hemisphereGround: '#05080f',
    hemisphereIntensity: 0.22,
    waterColor: '#06111f',
    buildingEmissiveMultiplier: 1.72,
    towerWindowGlow: 1.65,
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
