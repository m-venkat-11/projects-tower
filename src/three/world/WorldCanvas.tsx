import { Component, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { isMobileViewportOrTouch } from '../../utils/mobileViewport';
import { CameraRig } from '../camera/CameraRig';
import { SpatialMarkers } from '../components/SpatialMarkers';
import { ManhattanCity } from '../environment/ManhattanCity';
import { ProceduralSkyEnv } from '../environment/ProceduralSkyEnv';
import { TowerInteriors } from '../interiors/TowerInteriors';
import { ProjectExhibition } from '../objects/ProjectExhibition';
import { CinematicPostProcessing } from '../rendering/CinematicPostProcessing';
import { ensureKtx2Loader } from '../rendering/PbrTexturePipeline';
import { VolumetricAtmosphere } from '../rendering/VolumetricAtmosphere';
import { AvengersTowerGLB } from '../tower/AvengersTowerGLB';
import { IronManSuit } from '../tower/IronManSuit';

interface CanvasErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, CanvasErrorBoundaryState> {
  state: CanvasErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#0b0e14] p-6 text-center">
          <div className="wp-glass-panel max-w-md rounded-2xl p-6">
            <h2 className="text-lg font-semibold text-white">WebGL Viewport Unavailable</h2>
            <p className="mt-2 text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => useWorldStore.getState().toggle2DFallback()}
              className="mt-4 rounded-lg bg-sky-500/20 px-4 py-2 text-xs font-medium text-sky-200 ring-1 ring-sky-400/40"
            >
              Open Accessible 2D Portfolio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function WorldCanvas() {
  const settings = useWorldStore((s) => s.settings);
  const experienceState = useWorldStore((s) => s.experienceState);
  const finishLoading = useWorldStore((s) => s.finishLoading);
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const isMobile = isMobileViewportOrTouch();
  const is2DFallback = experienceState === 'fallback_2d';
  const canvasDpr: [number, number] = isMobile
    ? [1, Math.min(quality.dpr[1], 1.25)]
    : quality.dpr;

  return (
    <CanvasErrorBoundary>
      <div className="fixed inset-0 z-0 touch-none" aria-hidden={is2DFallback}>
        <Canvas
          frameloop={is2DFallback ? 'never' : 'always'}
          shadows={quality.shadows}
          dpr={canvasDpr}
          camera={{ position: [136, 74, 178], fov: 42, near: 2.0, far: 3600 }}
          gl={{
            antialias: settings.qualityPreset === 'LITE',
            powerPreference: 'high-performance',
            stencil: false,
            toneMapping: THREE.NoToneMapping,
            toneMappingExposure: theme.exposure,
          }}
          onCreated={({ gl }) => {
            ensureKtx2Loader(gl, '/basis/');
            finishLoading();
          }}
        >
          <ProceduralSkyEnv />
          <ManhattanCity />
          <AvengersTowerGLB />
          <IronManSuit />
          <TowerInteriors />
          <ProjectExhibition />
          <VolumetricAtmosphere />
          <SpatialMarkers />
          <CameraRig />
          <CinematicPostProcessing />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
