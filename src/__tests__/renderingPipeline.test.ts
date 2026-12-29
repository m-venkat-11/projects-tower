import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../themes/tokens';
import { computeDepthOfFieldState } from '../three/rendering/CinematicPostProcessing';
import { applyFoliageSubsurfaceScattering } from '../three/rendering/FoliageSubsurface';
import {
  getQualityTextureParams,
  synthesizeNormalAndAOBuffers,
} from '../three/rendering/PbrTexturePipeline';
import { getInitialQualityPreset } from '../utils/mobileViewport';
import type { QualityPreset, TimeOfDay } from '../types/worldport';

describe('WORLDPORT Ultra-Realistic Rendering Pipeline', () => {
  it('supports all four calibrated lighting themes (daylight, golden_hour, blue_hour, twilight)', () => {
    const modes: TimeOfDay[] = ['daylight', 'golden_hour', 'blue_hour', 'twilight'];
    for (const mode of modes) {
      const t = LIGHTING_THEMES[mode];
      expect(t).toBeDefined();
      expect(t.sunIntensity).toBeGreaterThan(0.5);
      expect(t.exposure).toBeGreaterThan(0.9);
      expect(t.exposure).toBeLessThan(1.2);
      expect(t.bloomIntensity).toBeGreaterThan(0);
      expect(t.bloomIntensity).toBeLessThan(0.45);
      expect(t.bloomThreshold).toBeGreaterThanOrEqual(0.95);
    }
    expect(LIGHTING_THEMES.blue_hour.buildingEmissiveMultiplier).toBeGreaterThan(
      LIGHTING_THEMES.golden_hour.buildingEmissiveMultiplier
    );
    expect(LIGHTING_THEMES.twilight.buildingEmissiveMultiplier).toBeGreaterThan(
      LIGHTING_THEMES.blue_hour.buildingEmissiveMultiplier
    );
  });

  it('scales PBR textures, planar reflections, AO, bloom, DoF, and SSS cleanly across ULTRA, BALANCED, LITE', () => {
    const presets: QualityPreset[] = ['ULTRA', 'BALANCED', 'LITE'];
    for (const preset of presets) {
      expect(QUALITY_CONFIGS[preset]).toBeDefined();
    }

    const u = getQualityTextureParams('ULTRA');
    const b = getQualityTextureParams('BALANCED');
    const l = getQualityTextureParams('LITE');

    expect(u.resolutionScale).toBe(1);
    expect(b.resolutionScale).toBe(0.5);
    expect(l.resolutionScale).toBe(0.25);

    expect(u.anisotropy).toBeGreaterThan(b.anisotropy);
    expect(b.anisotropy).toBeGreaterThan(l.anisotropy);
    expect(QUALITY_CONFIGS.ULTRA.enablePlanarReflections).toBe(true);
    expect(QUALITY_CONFIGS.ULTRA.enableDoF).toBe(true);
    expect(QUALITY_CONFIGS.BALANCED.enablePlanarReflections).toBe(true);
    expect(QUALITY_CONFIGS.BALANCED.enableDoF).toBe(false);
    expect(QUALITY_CONFIGS.LITE.enablePlanarReflections).toBe(false);
    expect(QUALITY_CONFIGS.LITE.enableSubsurfaceScattering).toBe(false);
    expect(QUALITY_CONFIGS.LITE.enableVolumetric).toBe(false);
  });

  it('synthesizes tangent-space normals and cavity ambient occlusion from surface height fields', () => {
    const w = 16;
    const h = 16;
    const height = new Uint8Array(w * h);
    height.fill(210);
    // Carve a vertical joint groove down column x = 8
    for (let y = 0; y < h; y++) {
      height[y * w + 8] = 50;
    }

    const { normalData, aoData } = synthesizeNormalAndAOBuffers(height, w, h, {
      normalStrength: 2.0,
      aoStrength: 1.5,
      aoMin: 0.5,
    });

    // Groove center should be more occluded than flat slab plateau
    const flatAo = aoData[(4 * w + 2) * 4];
    const grooveAo = aoData[(4 * w + 8) * 4];
    expect(grooveAo).toBeLessThan(flatAo);
    expect(grooveAo).toBeGreaterThanOrEqual(127); // Respects subtle aoMin floor (~0.5)

    // Left bevel into groove tilts +X normal outward/right; flat center tilts neutral (128,128,255)
    const flatNz = normalData[(4 * w + 2) * 4 + 2];
    const edgeNx = normalData[(4 * w + 7) * 4];
    expect(flatNz).toBeGreaterThan(245);
    expect(edgeNx).not.toBe(128);
  });

  it('activates Depth of Field only for intro, object inspection, and cinematic transitions — never free navigation', () => {
    expect(
      computeDepthOfFieldState({
        qualityPreset: 'ULTRA',
        experienceState: 'intro',
        cameraMode: 'cinematic_transition',
        isTransitioning: false,
        distanceToTarget: 210,
      }).enabled
    ).toBe(true);

    expect(
      computeDepthOfFieldState({
        qualityPreset: 'ULTRA',
        experienceState: 'project_inspect',
        cameraMode: 'focus_object',
        isTransitioning: false,
        distanceToTarget: 4.5,
      }).enabled
    ).toBe(true);

    // Normal free orbit & interior navigation MUST disable Depth of Field
    const freeOrbit = computeDepthOfFieldState({
      qualityPreset: 'ULTRA',
      experienceState: 'city',
      cameraMode: 'orbit',
      isTransitioning: false,
      distanceToTarget: 160,
    });
    expect(freeOrbit.enabled).toBe(false);
    expect(freeOrbit.bokehScale).toBe(0);

    const interiorWalk = computeDepthOfFieldState({
      qualityPreset: 'ULTRA',
      experienceState: 'tower_interior',
      cameraMode: 'interior_navigation',
      isTransitioning: false,
      distanceToTarget: 8,
    });
    expect(interiorWalk.enabled).toBe(false);
    expect(interiorWalk.bokehScale).toBe(0);

    // BALANCED & LITE always disable DoF
    expect(
      computeDepthOfFieldState({
        qualityPreset: 'BALANCED',
        experienceState: 'project_inspect',
        cameraMode: 'focus_object',
        isTransitioning: false,
        distanceToTarget: 4.5,
      }).enabled
    ).toBe(false);

    // Assembling, disassembling, and exploded assemblies NEVER blur components
    for (const st of ['expanding', 'expanded', 'focusing_component', 'collapsing'] as const) {
      const res = computeDepthOfFieldState({
        qualityPreset: 'ULTRA',
        experienceState: 'project_inspect',
        cameraMode: 'focus_object',
        isTransitioning: false,
        distanceToTarget: 2.5,
        projectExplodedState: st,
      });
      expect(res.enabled).toBe(false);
      expect(res.bokehScale).toBe(0);
    }

    expect(
      computeDepthOfFieldState({
        qualityPreset: 'ULTRA',
        experienceState: 'exploded',
        cameraMode: 'orbit',
        isTransitioning: false,
        distanceToTarget: 95,
        towerExplodedState: 'expanded',
      }).enabled
    ).toBe(false);
  });

  it('applies selective subsurface scattering only to foliage materials', () => {
    const foliageMat = new THREE.MeshStandardMaterial({ color: '#4d7c3f' });
    const concreteMat = new THREE.MeshStandardMaterial({ color: '#7a7d82' });

    applyFoliageSubsurfaceScattering(foliageMat, { intensity: 0.5 });

    expect(foliageMat.userData.wpFoliageSSS).toBe(true);
    expect(foliageMat.customProgramCacheKey()).toBe('wp_foliage_sss_v1');
    expect(concreteMat.userData.wpFoliageSSS).toBeUndefined();

    foliageMat.dispose();
    concreteMat.dispose();
  });

  it('auto-selects mobile-optimized BALANCED or LITE defaults on compact touch viewports while keeping ULTRA on desktop', () => {
    const origWidth = window.innerWidth;
    const origCores = navigator.hardwareConcurrency;

    try {
      Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
      expect(getInitialQualityPreset('ULTRA')).toBe('ULTRA');

      Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8, configurable: true });
      expect(getInitialQualityPreset('ULTRA')).toBe('BALANCED');

      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4, configurable: true });
      expect(getInitialQualityPreset('ULTRA')).toBe('LITE');
    } finally {
      Object.defineProperty(window, 'innerWidth', { value: origWidth, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: origCores, configurable: true });
    }
  });
});
