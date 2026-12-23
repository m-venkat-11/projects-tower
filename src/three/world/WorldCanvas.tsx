import { Component, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { CameraRig } from '../camera/CameraRig';
import { SpatialMarkers } from '../components/SpatialMarkers';
import { ManhattanCity } from '../environment/ManhattanCity';
import { ProceduralSkyEnv } from '../environment/ProceduralSkyEnv';
import { TowerInteriors } from '../interiors/TowerInteriors';
import { ProjectExhibition } from '../objects/ProjectExhibition';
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
  const finishLoading = useWorldStore((s) => s.finishLoading);
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const enableComposer = quality.preset === 'ULTRA';

  return (
    <CanvasErrorBoundary>
      <div className="fixed inset-0 z-0 touch-none">
        <Canvas
          shadows={quality.shadows}
          dpr={quality.dpr}
          camera={{ position: [136, 74, 178], fov: 42, near: 1.2, far: 3800 }}
          gl={{
            antialias: !enableComposer,
            powerPreference: 'high-performance',
            toneMapping: enableComposer ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={() => {
            finishLoading();
          }}
        >
          <ProceduralSkyEnv />
          <ManhattanCity />
          <AvengersTowerGLB />
          <IronManSuit />
          <TowerInteriors />
          <ProjectExhibition />
          <SpatialMarkers />
          <CameraRig />

          {enableComposer && (
            <EffectComposer multisampling={0}>
              <N8AO
                aoRadius={2.4}
                intensity={1.55}
                distanceFalloff={0.85}
                aoSamples={quality.preset === 'ULTRA' ? 10 : 6}
                denoiseSamples={quality.preset === 'ULTRA' ? 4 : 2}
                quality="performance"
                halfRes={quality.preset !== 'ULTRA'}
              />
              <Bloom
                mipmapBlur
                levels={4}
                luminanceThreshold={1.65}
                luminanceSmoothing={0.3}
                intensity={0.22}
              />
              <Vignette eskil={false} offset={0.22} darkness={0.36} />
              <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
            </EffectComposer>
          )}
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
