import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { DepthOfFieldEffect, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import type { CameraMode, QualityPreset, WorldExperienceState } from '../../types/worldport';
import { cameraFocusRuntime } from '../camera/cameraFocusRuntime';

export interface DepthOfFieldEvaluation {
  enabled: boolean;
  bokehScale: number;
  focusRange: number;
  opacity: number;
}

/**
 * Pure camera-mode-gated Depth of Field evaluator:
 * Active ONLY for intro reveal, object/component inspection, close-up architecture,
 * and cinematic camera transitions. Strictly disabled during free exploration so
 * visitors always view the environment with maximum clarity.
 */
export function computeDepthOfFieldState(params: {
  qualityPreset: QualityPreset;
  experienceState: WorldExperienceState;
  cameraMode: CameraMode;
  isTransitioning: boolean;
  distanceToTarget: number;
}): DepthOfFieldEvaluation {
  const quality = QUALITY_CONFIGS[params.qualityPreset];
  if (!quality.enableDoF) {
    return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
  }

  if (params.experienceState === 'intro') {
    return { enabled: true, bokehScale: 1.55, focusRange: 135, opacity: 0.78 };
  }

  if (
    params.cameraMode === 'focus_object' ||
    params.experienceState === 'project_inspect' ||
    params.experienceState === 'exploded'
  ) {
    return { enabled: true, bokehScale: 1.85, focusRange: 16, opacity: 0.85 };
  }

  if (params.isTransitioning || params.cameraMode === 'cinematic_transition') {
    return { enabled: true, bokehScale: 1.25, focusRange: 52, opacity: 0.65 };
  }

  if (
    params.experienceState === 'tower_approach' ||
    (params.cameraMode === 'orbit' && params.distanceToTarget < 38)
  ) {
    return { enabled: true, bokehScale: 0.95, focusRange: 38, opacity: 0.55 };
  }

  // Normal free exploration (orbit, free, first_person, interior_navigation, floor_inspection): zero blur
  return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
}

function DepthOfFieldController({ qualityPreset }: { qualityPreset: QualityPreset }) {
  const dofRef = useRef<DepthOfFieldEffect | null>(null);
  const smoothBokehRef = useRef(0);
  const smoothRangeRef = useRef(120);
  const smoothOpacityRef = useRef(0);
  const targetVecRef = useRef(new THREE.Vector3(0, 66, 0));

  useFrame((_, delta) => {
    const dof = dofRef.current;
    if (!dof) return;

    const { experienceState, cameraMode } = useWorldStore.getState();
    const next = computeDepthOfFieldState({
      qualityPreset,
      experienceState,
      cameraMode,
      isTransitioning: cameraFocusRuntime.isTransitioning,
      distanceToTarget: cameraFocusRuntime.distanceToTarget,
    });

    const t = Math.min(1, delta * 7.5);
    smoothBokehRef.current = THREE.MathUtils.lerp(smoothBokehRef.current, next.bokehScale, t);
    smoothRangeRef.current = THREE.MathUtils.lerp(smoothRangeRef.current, next.focusRange, t);
    smoothOpacityRef.current = THREE.MathUtils.lerp(smoothOpacityRef.current, next.opacity, t);

    dof.bokehScale = smoothBokehRef.current < 0.02 ? 0 : smoothBokehRef.current;
    dof.blendMode.opacity.value = smoothOpacityRef.current < 0.02 ? 0 : smoothOpacityRef.current;
    dof.cocMaterial.focusRange = smoothRangeRef.current;

    if (experienceState === 'intro') {
      targetVecRef.current.set(0, 66, 0);
    } else {
      targetVecRef.current.lerp(cameraFocusRuntime.target, Math.min(1, delta * 12));
    }
    dof.target = targetVecRef.current;
  });

  return (
    <DepthOfField
      ref={dofRef}
      target={[0, 66, 0]}
      worldFocusRange={120}
      bokehScale={0}
      opacity={0}
      resolutionScale={0.5}
    />
  );
}

/**
 * Profile-calibrated post-processing pipeline:
 * - LITE: Native Three.js ACESFilmicToneMapping (zero extra FBO overhead)
 * - BALANCED: Half-res N8AO, selective Bloom, Vignette, ACES_FILMIC ToneMapping
 * - ULTRA: N8AO, controlled HDR Bloom, camera-gated DepthOfField, Vignette, ACES_FILMIC
 */
export function CinematicPostProcessing() {
  const settings = useWorldStore((s) => s.settings);
  const { gl } = useThree();

  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const useComposer = quality.enableAO || quality.enableBloom;

  // Avoid double tone-mapping: native ACES on LITE, post-processing ACES_FILMIC on BALANCED/ULTRA
  useEffect(() => {
    gl.toneMapping = useComposer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = theme.exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
  }, [gl, theme.exposure, useComposer]);

  if (!useComposer) {
    return null;
  }

  return (
    <EffectComposer
      key={`composer_${settings.qualityPreset}`}
      multisampling={0}
    >
      <N8AO
        aoRadius={settings.qualityPreset === 'ULTRA' ? 2.4 : 1.9}
        intensity={theme.aoIntensity}
        distanceFalloff={0.85}
        aoSamples={settings.qualityPreset === 'ULTRA' ? 8 : 4}
        denoiseSamples={settings.qualityPreset === 'ULTRA' ? 4 : 2}
        quality="performance"
        halfRes
      />
      <Bloom
        mipmapBlur
        levels={settings.qualityPreset === 'ULTRA' ? 4 : 3}
        luminanceThreshold={theme.bloomThreshold}
        luminanceSmoothing={0.28}
        intensity={
          settings.qualityPreset === 'ULTRA'
            ? theme.bloomIntensity
            : theme.bloomIntensity * 0.78
        }
        radius={theme.bloomRadius}
      />
      {quality.enableDoF ? <DepthOfFieldController qualityPreset={settings.qualityPreset} /> : <></>}
      <Vignette eskil={false} offset={0.24} darkness={0.32} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
