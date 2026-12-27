import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';

export interface PlanarReflectiveSurfaceProps {
  color: string;
  roughness?: number;
  metalness?: number;
  mirror?: number;
  mixBlur?: number;
  mixStrength?: number;
  mixContrast?: number;
  depthScale?: number;
  blur?: [number, number];
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: [number, number];
  roughnessMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  aoMapIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  envMapIntensity?: number;
  forceFallback?: boolean;
}

/**
 * Quality-scaled Planar Reflection material for large horizontal hero surfaces
 * (polished travertine floors, penthouse observation decks, reflection pools, damp asphalt).
 * Uses hardware planar reflector pass on ULTRA/BALANCED and crisp IBL fallback on LITE.
 */
export function PlanarReflectiveSurface({
  color,
  roughness = 0.24,
  metalness = 0.08,
  mirror = 0.42,
  mixBlur = 0.72,
  mixStrength = 0.78,
  mixContrast = 1.04,
  depthScale = 0.25,
  blur = [240, 80],
  map,
  normalMap,
  normalScale = [0.22, 0.22],
  roughnessMap,
  aoMap,
  aoMapIntensity = 0.7,
  transparent = false,
  opacity = 1,
  envMapIntensity = 1.25,
  forceFallback = false,
}: PlanarReflectiveSurfaceProps) {
  const qualityPreset = useWorldStore((s) => s.settings.qualityPreset);
  const quality = QUALITY_CONFIGS[qualityPreset];

  const usePlanar = quality.enablePlanarReflections && !forceFallback;
  const scaledBlur: [number, number] =
    qualityPreset === 'ULTRA' ? blur : [Math.round(blur[0] * 0.6), Math.round(blur[1] * 0.6)];

  if (!usePlanar) {
    return (
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={metalness}
        map={map ?? undefined}
        normalMap={quality.enableNormalMaps ? normalMap ?? undefined : undefined}
        normalScale={new THREE.Vector2(normalScale[0], normalScale[1])}
        roughnessMap={roughnessMap ?? undefined}
        aoMap={quality.enableAO ? aoMap ?? undefined : undefined}
        aoMapIntensity={aoMapIntensity}
        transparent={transparent}
        opacity={opacity}
        envMapIntensity={envMapIntensity}
      />
    );
  }

  return (
    <MeshReflectorMaterial
      key={`planar_${qualityPreset}_${quality.planarReflectorResolution}`}
      resolution={quality.planarReflectorResolution}
      blur={scaledBlur}
      mirror={mirror}
      mixBlur={mixBlur}
      mixStrength={mixStrength}
      mixContrast={mixContrast}
      depthScale={depthScale}
      minDepthThreshold={0.42}
      maxDepthThreshold={1.38}
      color={color}
      roughness={roughness}
      metalness={metalness}
      map={map ?? undefined}
      normalMap={quality.enableNormalMaps ? normalMap ?? undefined : undefined}
      normalScale={new THREE.Vector2(normalScale[0], normalScale[1])}
      roughnessMap={roughnessMap ?? undefined}
      aoMap={quality.enableAO ? aoMap ?? undefined : undefined}
      aoMapIntensity={aoMapIntensity}
      transparent={transparent}
      opacity={opacity}
      envMapIntensity={envMapIntensity}
    />
  );
}
