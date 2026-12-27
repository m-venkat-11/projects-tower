import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  DepthOfField,
  EffectComposer,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction, DepthOfFieldEffect, ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import type {
  CameraMode,
  ExplodedMachineState,
  QualityPreset,
  WorldExperienceState,
} from '../../types/worldport';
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
  projectExplodedState?: ExplodedMachineState;
  towerExplodedState?: ExplodedMachineState;
}): DepthOfFieldEvaluation {
  const quality = QUALITY_CONFIGS[params.qualityPreset];
  if (!quality.enableDoF) {
    return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
  }

  // Never blur exploded assemblies, assembling/disassembling animations, or active component splits
  if (
    params.experienceState === 'exploded' ||
    (params.projectExplodedState && params.projectExplodedState !== 'idle') ||
    (params.towerExplodedState && params.towerExplodedState !== 'idle')
  ) {
    return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
  }

  if (params.experienceState === 'intro') {
    return { enabled: true, bokehScale: 1.15, focusRange: 160, opacity: 0.56 };
  }

  if (params.cameraMode === 'focus_object' || params.experienceState === 'project_inspect') {
    if (params.isTransitioning) {
      return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
    }
    return { enabled: true, bokehScale: 0.45, focusRange: 52, opacity: 0.25 };
  }

  if (params.isTransitioning || params.cameraMode === 'cinematic_transition') {
    return { enabled: true, bokehScale: 0.68, focusRange: 80, opacity: 0.36 };
  }

  if (
    params.experienceState === 'tower_approach' ||
    (params.cameraMode === 'orbit' && params.distanceToTarget < 38)
  ) {
    return { enabled: true, bokehScale: 0.65, focusRange: 55, opacity: 0.34 };
  }

  return { enabled: false, bokehScale: 0, focusRange: 250, opacity: 0 };
}

function DepthOfFieldController({ qualityPreset }: { qualityPreset: QualityPreset }) {
  const dofRef = useRef<DepthOfFieldEffect | null>(null);
  const smoothBokehRef = useRef(0);
  const smoothRangeRef = useRef(120);
  const smoothOpacityRef = useRef(0);
  const targetVecRef = useRef(new THREE.Vector3(0, 66, 0));
  const lastSkipStateRef = useRef<boolean | null>(null);

  useFrame((_, delta) => {
    const dof = dofRef.current;
    if (!dof) return;

    const { experienceState, cameraMode, projectExplodedState, towerExplodedState } =
      useWorldStore.getState();
    const next = computeDepthOfFieldState({
      qualityPreset,
      experienceState,
      cameraMode,
      isTransitioning: cameraFocusRuntime.isTransitioning,
      distanceToTarget: cameraFocusRuntime.distanceToTarget,
      projectExplodedState,
      towerExplodedState,
    });

    const t = Math.min(1, delta * 9.5);
    smoothBokehRef.current = THREE.MathUtils.lerp(smoothBokehRef.current, next.bokehScale, t);
    smoothRangeRef.current = THREE.MathUtils.lerp(smoothRangeRef.current, next.focusRange, t);
    smoothOpacityRef.current = THREE.MathUtils.lerp(smoothOpacityRef.current, next.opacity, t);

    const isOff = !next.enabled && smoothOpacityRef.current < 0.02;
    if (lastSkipStateRef.current !== isOff) {
      lastSkipStateRef.current = isOff;
      dof.blendMode.setBlendFunction(isOff ? BlendFunction.SKIP : BlendFunction.NORMAL);
    }

    dof.bokehScale = isOff ? 0 : smoothBokehRef.current;
    dof.blendMode.opacity.value = isOff ? 0 : smoothOpacityRef.current;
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
      resolutionScale={0.75}
    />
  );
}

/**
 * Profile-calibrated post-processing pipeline (constant-pass, zero rebuild flicker):
 * - Avoids expensive per-frame N8AO / NormalPass whole-city double renders that cause stutter
 *   and square artifacts, relying instead on genuine surface cavity aoMaps & shader crevice AO.
 * - Keeps EffectComposer child tree static per qualityPreset (never tears down passes mid-transition)
 *   and uses BlendFunction.SKIP to zero out DoF overhead cleanly during free navigation.
 */
export function CinematicPostProcessing() {
  const settings = useWorldStore((s) => s.settings);
  const { gl } = useThree();

  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const useComposer = quality.enableAO || quality.enableBloom;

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
