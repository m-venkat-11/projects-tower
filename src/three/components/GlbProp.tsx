import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { applyFoliageSubsurfaceScattering } from '../rendering/FoliageSubsurface';

function isBotanicalFoliageAsset(url: string): boolean {
  return /shade-tree|houseplant|planter-divider/i.test(url);
}

function isFoliageMesh(mesh: THREE.Mesh, mat: THREE.MeshStandardMaterial): boolean {
  if (/leaf|leaves|foliage|canopy|crown|frond|shrub|plant/i.test(`${mesh.name} ${mat.name}`)) {
    return true;
  }
  const colorAttr = mesh.geometry.getAttribute('color');
  if (colorAttr && colorAttr.count > 0) {
    let greenDominant = 0;
    const sampleStep = Math.max(1, Math.floor(colorAttr.count / 16));
    let sampled = 0;
    for (let i = 0; i < colorAttr.count; i += sampleStep) {
      const r = colorAttr.getX(i);
      const g = colorAttr.getY(i);
      const b = colorAttr.getZ(i);
      if (g > r * 1.06 && g > b * 1.08) greenDominant++;
      sampled++;
    }
    return sampled > 0 && greenDominant / sampled > 0.45;
  }
  return mat.color.g > mat.color.r * 1.06 && mat.color.g > mat.color.b * 1.08;
}

interface CachedGlbEntry {
  scene: THREE.Group;
  size: THREE.Vector3;
  center: THREE.Vector3;
  minY: number;
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

const cache = new Map<string, Promise<CachedGlbEntry>>();

function loadCachedGlb(url: string): Promise<CachedGlbEntry> {
  const existing = cache.get(url);
  if (existing) return existing;

  const promise = new Promise<CachedGlbEntry>((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        resolve({ scene: root, size, center, minY: box.min.y });
      },
      undefined,
      (err) => {
        cache.delete(url);
        reject(err);
      }
    );
  });

  cache.set(url, promise);
  return promise;
}

export interface GlbPropProps {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Target largest dimension in world meters (every bundled GLB is normalized to maxDim=1, y>=0). */
  scale?: number | [number, number, number];
  /** Optional baked soft AO shadow disc placed flush at y+0.006 under furniture/plaza props. */
  shadowMap?: THREE.Texture;
  shadowRadius?: number;
  shadowOpacity?: number;
  /** Optional emissive glow tint (e.g. warm lamp shade or backlit TV screen). */
  emissiveColor?: string;
  emissiveIntensity?: number;
  /** Optional subtle color multiply tint. */
  tint?: string;
  castShadow?: boolean;
  receiveShadow?: boolean;
  onClick?: () => void;
}

/**
 * Shared cached loader component for Meshopt-compressed Polyfork/Kenney GLBs.
 * Guarantees exact flush grounding (`minY = 0`) regardless of quantization transforms,
 * downloads each asset once, clones cheaply per placement, preserves COLOR_0 vertex colors,
 * and calibrates satin PBR roughness/metalness so furniture & city landmarks look rich and grounded.
 */
export function GlbProp({
  url,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  shadowMap,
  shadowRadius = 1.0,
  shadowOpacity = 0.56,
  emissiveColor,
  emissiveIntensity = 0,
  tint,
  castShadow = true,
  receiveShadow = true,
  onClick,
}: GlbPropProps) {
  const [entry, setEntry] = useState<CachedGlbEntry | null>(null);
  const qualityPreset = useWorldStore((s) => s.settings.qualityPreset);
  const quality = QUALITY_CONFIGS[qualityPreset];

  useEffect(() => {
    let cancelled = false;
    loadCachedGlb(url)
      .then((res) => {
        if (!cancelled) setEntry(res);
      })
      .catch(() => {
        // Silent graceful skip if offline or asset unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const cloned = useMemo(() => {
    if (!entry) return null;
    const clone = entry.scene.clone(true);
    const maybeBotanical = isBotanicalFoliageAsset(url);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
        if (child.material instanceof THREE.MeshStandardMaterial) {
          const mat = child.material.clone();
          const hasVColors = Boolean(child.geometry.getAttribute('color'));
          if (hasVColors) {
            mat.vertexColors = true;
            mat.metalness = Math.min(0.28, mat.metalness);
            mat.roughness = Math.max(0.36, Math.min(0.76, mat.roughness));
            mat.envMapIntensity = 1.08;
          } else {
            mat.envMapIntensity = 1.28;
          }
          if (tint) {
            mat.color.multiply(new THREE.Color(tint));
          }
          if (emissiveColor && emissiveIntensity > 0) {
            mat.emissive.set(emissiveColor);
            mat.emissiveIntensity = emissiveIntensity;
          }
          // Selective subsurface scattering ONLY for foliage meshes, never plastic/wood/metal
          if (maybeBotanical && quality.enableSubsurfaceScattering && isFoliageMesh(child, mat)) {
            applyFoliageSubsurfaceScattering(mat, {
              subsurfaceColor: '#7eb64c',
              intensity: 0.48,
              power: 2.5,
            });
          }
          child.material = mat;
        }
      }
    });
    return clone;
  }, [castShadow, emissiveColor, emissiveIntensity, entry, quality.enableSubsurfaceScattering, receiveShadow, tint, url]);

  useEffect(() => {
    return () => {
      if (!cloned) return;
      cloned.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
          child.material.dispose();
        }
      });
    };
  }, [cloned]);

  if (!cloned || !entry) return null;

  const scaleVec: [number, number, number] = Array.isArray(scale) ? scale : [scale, scale, scale];
  const maxAxis = Math.max(entry.size.x, entry.size.y, entry.size.z, 0.001);
  const sx = scaleVec[0] / maxAxis;
  const sy = scaleVec[1] / maxAxis;
  const sz = scaleVec[2] / maxAxis;

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={
        onClick
          ? (e) => {
              if (e.delta > 5) return;
              e.stopPropagation();
              onClick();
            }
          : undefined
      }
    >
      {shadowMap && (
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[shadowRadius * 2, shadowRadius * 2]} />
          <meshBasicMaterial
            map={shadowMap}
            transparent
            opacity={shadowOpacity}
            depthWrite={false}
          />
        </mesh>
      )}
      <group
        scale={[sx, sy, sz]}
        position={[-entry.center.x * sx, -entry.minY * sy, -entry.center.z * sz]}
      >
        <primitive object={cloned} />
      </group>
    </group>
  );
}
