import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { TOWER_PART_MANIFEST } from '../../data/towerManifest';
import { ExplodedViewEngine } from '../../engines/ExplodedViewEngine';
import { animationManager } from '../../engines/AnimationManager';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore, worldRuntime } from '../../store/useWorldStore';
import { createTowerGlassPaneMaps } from '../../utils/realWorldTextures';
import { getTapDeltaThreshold } from '../../utils/mobileViewport';
import { createBrushedMetalMaps } from '../rendering/PbrTexturePipeline';

const towerExplodeEngine = new ExplodedViewEngine();

export function AvengersTowerGLB() {
  const settings = useWorldStore((s) => s.settings);
  const selectedFloorIndex = useWorldStore((s) => s.selectedFloorIndex);
  const towerCutaway = useWorldStore((s) => s.towerCutaway);
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const setTowerHoveredPartId = useWorldStore((s) => s.setTowerHoveredPartId);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const selectFloor = useWorldStore((s) => s.selectFloor);
  const setTowerExplodedState = useWorldStore((s) => s.setTowerExplodedState);
  const setAssetProgress = useWorldStore((s) => s.setAssetProgress);

  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];

  const [towerScene, setTowerScene] = useState<THREE.Group | null>(null);
  const partGroupsRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const glassMaterialsRef = useRef<THREE.MeshPhysicalMaterial[]>([]);
  const titaniumMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const warmGlowMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const beaconGlowMaterialsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const meshEmissiveOriginalsRef = useRef<Map<THREE.Material, THREE.Color>>(new Map());

  const glassMaps = useMemo(
    () => createTowerGlassPaneMaps(settings.qualityPreset),
    [settings.qualityPreset]
  );
  const metalMaps = useMemo(
    () => createBrushedMetalMaps(3, 6, quality.anisotropy),
    [quality.anisotropy]
  );

  useEffect(() => {
    return () => {
      glassMaps.dispose();
      metalMaps.dispose();
    };
  }, [glassMaps, metalMaps]);

  // Load Meshopt-compressed /models/avengers-tower.glb and upgrade named material channels
  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    setAssetProgress(0, 100, 'Loading Avengers Tower architectural GLB...');

    loader.load(
      '/models/avengers-tower.glb?v=20261227b',
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const groupsMap = new Map<string, THREE.Object3D>();
        const glassMats: THREE.MeshPhysicalMaterial[] = [];
        const metalMats: THREE.MeshStandardMaterial[] = [];
        const warmMats: THREE.MeshStandardMaterial[] = [];
        const beaconMats: THREE.MeshStandardMaterial[] = [];
        const origEmissive = new Map<THREE.Material, THREE.Color>();

        // Clean architectural low-iron reflective glass (with Sobel tangent normals, roughness & gasket AO)
        const cobaltGlassMat = new THREE.MeshPhysicalMaterial({
          name: 'Mat_CobaltGlass_PBR',
          color: new THREE.Color('#133759'),
          roughnessMap: glassMaps.roughnessMap,
          normalMap: quality.enableNormalMaps ? glassMaps.normalMap : null,
          normalScale: new THREE.Vector2(0.28, 0.28),
          aoMap: quality.enableAO ? glassMaps.aoMap : null,
          aoMapIntensity: 0.48,
          metalness: 0.34,
          roughness: 0.055,
          ior: 1.52,
          clearcoat: quality.enableGlassClearcoat ? 1.0 : 0,
          clearcoatRoughness: 0.02,
          reflectivity: 1.0,
          envMapIntensity: 2.35,
          transparent: true,
          opacity: 0.84,
          depthWrite: false,
          side: THREE.FrontSide,
        });

        const cantileverGlassMat = new THREE.MeshPhysicalMaterial({
          name: 'Mat_CantileverGlass_PBR',
          color: new THREE.Color('#1b4970'),
          roughnessMap: glassMaps.roughnessMap,
          normalMap: quality.enableNormalMaps ? glassMaps.normalMap : null,
          normalScale: new THREE.Vector2(0.22, 0.22),
          aoMap: quality.enableAO ? glassMaps.aoMap : null,
          aoMapIntensity: 0.4,
          metalness: 0.26,
          roughness: 0.045,
          ior: 1.52,
          clearcoat: quality.enableGlassClearcoat ? 1.0 : 0,
          clearcoatRoughness: 0.02,
          reflectivity: 1.0,
          envMapIntensity: 2.4,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          side: THREE.FrontSide,
        });

        const titaniumMat = new THREE.MeshStandardMaterial({
          name: 'Mat_TitaniumBrushed_PBR',
          color: new THREE.Color('#8e99a8'),
          roughnessMap: metalMaps.roughnessMap,
          normalMap: quality.enableNormalMaps ? metalMaps.normalMap : null,
          normalScale: new THREE.Vector2(0.32, 0.32),
          aoMap: quality.enableAO ? metalMaps.aoMap : null,
          aoMapIntensity: 0.65,
          metalness: 0.88,
          roughness: 0.34,
          envMapIntensity: 1.38,
        });

        const darkSteelMat = new THREE.MeshStandardMaterial({
          name: 'Mat_DarkSteel_PBR',
          color: new THREE.Color('#3a4454'),
          roughnessMap: metalMaps.roughnessMap,
          normalMap: quality.enableNormalMaps ? metalMaps.normalMap : null,
          normalScale: new THREE.Vector2(0.26, 0.26),
          aoMap: quality.enableAO ? metalMaps.aoMap : null,
          aoMapIntensity: 0.72,
          metalness: 0.8,
          roughness: 0.38,
          envMapIntensity: 1.25,
        });

        const mullionMat = new THREE.MeshStandardMaterial({
          name: 'Mat_MullionFrame_PBR',
          color: new THREE.Color('#2c3544'),
          roughnessMap: metalMaps.roughnessMap,
          normalMap: quality.enableNormalMaps ? metalMaps.normalMap : null,
          normalScale: new THREE.Vector2(0.2, 0.2),
          metalness: 0.84,
          roughness: 0.32,
          envMapIntensity: 1.18,
        });

        const warmMat = new THREE.MeshStandardMaterial({
          name: 'Mat_WarmInterior_PBR',
          color: new THREE.Color('#ffd699'),
          emissive: new THREE.Color('#ffb85c'),
          emissiveIntensity: 0.95,
          roughness: 0.42,
          metalness: 0.05,
        });

        const iceBlueMat = new THREE.MeshStandardMaterial({
          name: 'Mat_IceBlueBeacon_PBR',
          color: new THREE.Color('#cceeff'),
          emissive: new THREE.Color('#5ec2f5'),
          emissiveIntensity: 0.78,
          roughness: 0.18,
          metalness: 0.2,
        });

        glassMats.push(cobaltGlassMat, cantileverGlassMat);
        metalMats.push(titaniumMat, darkSteelMat, mullionMat);
        warmMats.push(warmMat);
        beaconMats.push(iceBlueMat);

        root.traverse((obj) => {
          if (obj.name) {
            const manifest = worldRuntime.tower.resolvePartByMeshName(obj.name);
            if (manifest && !groupsMap.has(manifest.id)) {
              groupsMap.set(manifest.id, obj);
            }
          }

          if (obj instanceof THREE.Mesh) {
            // Synthesize architectural box-projected UVs if GLB geometry lacks TEXCOORD_0 so normal/roughness/AO maps sample validly without NaN tangent frames
            if (!obj.geometry.getAttribute('uv') && obj.geometry.getAttribute('position')) {
              const pos = obj.geometry.getAttribute('position');
              const nrm = obj.geometry.getAttribute('normal');
              const uvArr = new Float32Array(pos.count * 2);
              const uvScale = 0.08;
              for (let i = 0; i < pos.count; i++) {
                const vx = pos.getX(i);
                const vy = pos.getY(i);
                const vz = pos.getZ(i);
                const nx = nrm ? Math.abs(nrm.getX(i)) : 0;
                const ny = nrm ? Math.abs(nrm.getY(i)) : 0;
                const nz = nrm ? Math.abs(nrm.getZ(i)) : 1;
                if (ny >= nx && ny >= nz) {
                  uvArr[i * 2] = vx * uvScale;
                  uvArr[i * 2 + 1] = vz * uvScale;
                } else if (nx >= nz) {
                  uvArr[i * 2] = vz * uvScale;
                  uvArr[i * 2 + 1] = vy * uvScale;
                } else {
                  uvArr[i * 2] = vx * uvScale;
                  uvArr[i * 2 + 1] = vy * uvScale;
                }
              }
              obj.geometry.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
            }

            obj.castShadow = true;
            obj.receiveShadow = true;
            const matName =
              Array.isArray(obj.material) ? obj.material[0]?.name : obj.material?.name;

            let assigned: THREE.Material | null = null;
            if (matName === 'Mat_CobaltGlass') assigned = cobaltGlassMat.clone();
            else if (matName === 'Mat_CantileverGlass') assigned = cantileverGlassMat.clone();
            else if (matName === 'Mat_TitaniumBrushed') assigned = titaniumMat.clone();
            else if (matName === 'Mat_DarkSteel') assigned = darkSteelMat.clone();
            else if (matName === 'Mat_MullionFrame') assigned = mullionMat.clone();
            else if (matName === 'Mat_WarmInteriorGlow') assigned = warmMat.clone();
            else if (matName === 'Mat_IceBlueBeacon') assigned = iceBlueMat.clone();
            else if (obj.material instanceof THREE.MeshStandardMaterial) {
              assigned = obj.material.clone();
            }

            if (assigned) {
              obj.material = assigned;
              const isNonShadow =
                assigned instanceof THREE.MeshPhysicalMaterial ||
                matName === 'Mat_MullionFrame' ||
                matName === 'Mat_WarmInteriorGlow' ||
                matName === 'Mat_IceBlueBeacon';
              obj.castShadow = !isNonShadow;
              obj.receiveShadow = !isNonShadow;
              if (assigned instanceof THREE.MeshPhysicalMaterial) {
                glassMats.push(assigned);
                obj.renderOrder = 2;
              } else {
                obj.renderOrder = 0;
              }
              if (assigned instanceof THREE.MeshStandardMaterial) {
                origEmissive.set(assigned, assigned.emissive.clone());
                if (matName === 'Mat_WarmInteriorGlow') warmMats.push(assigned);
                if (matName === 'Mat_IceBlueBeacon') beaconMats.push(assigned);
              }
            }
          }
        });

        // Register all manifest parts with ExplodedViewEngine
        towerExplodeEngine.registerParts(
          'tower',
          'avengers-tower',
          TOWER_PART_MANIFEST.map((part) => {
            const obj = groupsMap.get(part.id);
            const px = obj ? obj.position.x : 0;
            const py = obj ? obj.position.y : 0;
            const pz = obj ? obj.position.z : 0;
            const rx = obj ? obj.rotation.x : 0;
            const ry = obj ? obj.rotation.y : 0;
            const rz = obj ? obj.rotation.z : 0;
            return {
              id: part.id,
              meshName: part.meshName,
              originalTransform: { position: [px, py, pz], rotation: [rx, ry, rz] },
              expandedTransform: {
                position: [
                  px + part.explodedOffset[0],
                  py + part.explodedOffset[1],
                  pz + part.explodedOffset[2],
                ],
                rotation: [
                  rx + part.explodedRotation[0],
                  ry + part.explodedRotation[1],
                  rz + part.explodedRotation[2],
                ],
              },
              delaySec: part.delaySec,
              durationSec: part.durationSec,
            };
          })
        );

        partGroupsRef.current = groupsMap;
        glassMaterialsRef.current = glassMats;
        titaniumMaterialsRef.current = metalMats;
        warmGlowMaterialsRef.current = warmMats;
        beaconGlowMaterialsRef.current = beaconMats;
        meshEmissiveOriginalsRef.current = origEmissive;

        setTowerScene(root);
        setAssetProgress(100, 100, 'WORLDPORT Architectural Landmark Loaded');
      },
      (progress) => {
        if (cancelled) return;
        const pct = progress.total > 0 ? Math.round((progress.loaded / progress.total) * 100) : 65;
        setAssetProgress(pct, 100, 'Streaming Avengers Tower geometry...');
      },
      (err) => {
        console.error('Error loading /models/avengers-tower.glb:', err);
        worldRuntime.assets.recordError('Failed to load Avengers Tower GLB.');
      }
    );

    return () => {
      cancelled = true;
    };
  }, [
    glassMaps,
    metalMaps,
    quality.enableAO,
    quality.enableGlassClearcoat,
    quality.enableNormalMaps,
    setAssetProgress,
  ]);

  // Synchronize time-of-day interior glow, Stark beacon luminescence, envMap reflections & clearcoat
  useEffect(() => {
    const isNight = settings.timeOfDay === 'twilight';
    const isBlueHour = settings.timeOfDay === 'blue_hour';
    const isSunset = settings.timeOfDay === 'golden_hour';
    for (const mat of glassMaterialsRef.current) {
      mat.clearcoat = quality.enableGlassClearcoat ? 1.0 : 0;
      mat.envMapIntensity = isNight ? 1.28 : isBlueHour ? 1.68 : isSunset ? 1.92 : 2.35;
      mat.needsUpdate = true;
    }
    for (const mat of titaniumMaterialsRef.current) {
      mat.envMapIntensity = isNight ? 1.15 : isBlueHour ? 1.28 : isSunset ? 1.12 : 1.38;
    }
    for (const mat of warmGlowMaterialsRef.current) {
      const orig = meshEmissiveOriginalsRef.current.get(mat);
      if (orig) mat.emissive.copy(orig);
      mat.emissiveIntensity = isNight ? 1.75 : isBlueHour ? 1.25 : isSunset ? 0.72 : 0.25;
    }
    for (const mat of beaconGlowMaterialsRef.current) {
      const orig = meshEmissiveOriginalsRef.current.get(mat);
      if (orig) mat.emissive.copy(orig);
      mat.emissiveIntensity = isNight ? 1.95 : isBlueHour ? 1.45 : isSunset ? 0.88 : 0.42;
    }
  }, [quality.enableGlassClearcoat, settings.timeOfDay, theme.towerWindowGlow, towerScene]);

  const cutawaySettledRef = useRef<{ cutaway: boolean; floor: number | null; night: boolean } | null>(null);

  useEffect(() => {
    cutawaySettledRef.current = null;
  }, [towerCutaway, selectedFloorIndex, settings.timeOfDay, towerScene]);

  // Handle Cutaway view cleanly with zero-work skip once opacity transition has settled
  useFrame((_, delta) => {
    if (!towerScene) return;
    const isNight = settings.timeOfDay === 'twilight';
    const targetGlassOpacity = towerCutaway ? 0.0 : isNight ? 0.56 : 0.84;
    const targetCantileverOpacity = towerCutaway && selectedFloorIndex === 5 ? 0.0 : isNight ? 0.46 : 0.58;

    const settled = cutawaySettledRef.current;
    if (
      settled &&
      settled.cutaway === towerCutaway &&
      settled.floor === selectedFloorIndex &&
      settled.night === isNight
    ) {
      return;
    }

    let allSettled = true;
    const step = Math.min(1, delta * 9);
    const upperGroup = partGroupsRef.current.get('tower-upper-glass');
    const lowerGlassGroup = partGroupsRef.current.get('tower-lower-glass');
    const entranceGroup = partGroupsRef.current.get('tower-entrance');

    for (const group of [upperGroup, lowerGlassGroup, entranceGroup]) {
      if (!group) continue;
      group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.material instanceof THREE.MeshPhysicalMaterial) {
            const nextOp = THREE.MathUtils.lerp(child.material.opacity, targetGlassOpacity, step);
            if (Math.abs(nextOp - targetGlassOpacity) > 0.005) allSettled = false;
            else child.material.opacity = targetGlassOpacity;
            child.material.opacity = Math.abs(nextOp - targetGlassOpacity) <= 0.005 ? targetGlassOpacity : nextOp;
            child.visible = child.material.opacity > 0.03;
            child.material.transparent = true;
            child.material.depthWrite = false;
          } else if (
            child.material instanceof THREE.MeshStandardMaterial &&
            child.material.name.startsWith('Mat_MullionFrame')
          ) {
            child.visible = !towerCutaway;
          }
        }
      });
    }

    const floor5Group = partGroupsRef.current.get('tower-floor-5');
    if (floor5Group) {
      floor5Group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.material instanceof THREE.MeshPhysicalMaterial) {
            const nextOp = THREE.MathUtils.lerp(child.material.opacity, targetCantileverOpacity, step);
            if (Math.abs(nextOp - targetCantileverOpacity) > 0.005) allSettled = false;
            child.material.opacity = Math.abs(nextOp - targetCantileverOpacity) <= 0.005 ? targetCantileverOpacity : nextOp;
            child.visible = child.material.opacity > 0.04;
          } else if (
            child.material instanceof THREE.MeshStandardMaterial &&
            child.material.name.startsWith('Mat_MullionFrame')
          ) {
            child.visible = !(towerCutaway && selectedFloorIndex === 5);
          }
        }
      });
    }

    if (allSettled) {
      cutawaySettledRef.current = { cutaway: towerCutaway, floor: selectedFloorIndex, night: isNight };
    }
  });

  // Never tint the tower building on hover — keep architectural lighting & emissive materials pure.

  // Animate ExplodedViewEngine transitions for the Avengers Tower
  useEffect(() => {
    if (!towerScene) return;

    if (towerExplodedState === 'expanding') {
      if (!towerExplodeEngine.beginExpand()) {
        towerExplodeEngine.forceReset();
        towerExplodeEngine.beginExpand();
      }
      const startT = Math.min(0.99, Math.max(0, towerExplodeEngine.getSnapshot().progress));
      const proxy = { t: startT };
      const tl = animationManager.createTimeline('tower-explode', {
        onUpdate: () => {
          towerExplodeEngine.setProgress(proxy.t);
          for (const partState of towerExplodeEngine.getSnapshot().parts) {
            const obj = partGroupsRef.current.get(partState.id);
            if (!obj) continue;
            obj.position.set(...partState.currentTransform.position);
            obj.rotation.set(...partState.currentTransform.rotation);
          }
        },
        onComplete: () => {
          towerExplodeEngine.completeExpand();
          setTowerExplodedState('expanded');
        },
      });
      tl.to(proxy, {
        t: 1,
        duration: animationManager.effectiveDuration(Math.max(0.3, 1.38 * (1 - startT))),
        ease: 'none',
      });
    } else if (towerExplodedState === 'collapsing') {
      if (!towerExplodeEngine.beginCollapse()) {
        towerExplodeEngine.forceReset();
        for (const partState of towerExplodeEngine.getSnapshot().parts) {
          const obj = partGroupsRef.current.get(partState.id);
          if (!obj) continue;
          obj.position.set(...partState.originalTransform.position);
          obj.rotation.set(...partState.originalTransform.rotation);
        }
        setTowerExplodedState('idle');
        return;
      }

      const startT = Math.max(0.01, towerExplodeEngine.getSnapshot().progress);
      const proxy = { t: startT };
      const tl = animationManager.createTimeline('tower-explode', {
        onUpdate: () => {
          towerExplodeEngine.setProgress(proxy.t);
          for (const partState of towerExplodeEngine.getSnapshot().parts) {
            const obj = partGroupsRef.current.get(partState.id);
            if (!obj) continue;
            obj.position.set(...partState.currentTransform.position);
            obj.rotation.set(...partState.currentTransform.rotation);
          }
        },
        onComplete: () => {
          towerExplodeEngine.completeCollapse();
          for (const partState of towerExplodeEngine.getSnapshot().parts) {
            const obj = partGroupsRef.current.get(partState.id);
            if (!obj) continue;
            obj.position.set(...partState.originalTransform.position);
            obj.rotation.set(...partState.originalTransform.rotation);
          }
          setTowerExplodedState('idle');
        },
      });
      tl.to(proxy, {
        t: 0,
        duration: animationManager.effectiveDuration(Math.max(0.3, 1.18 * startT)),
        ease: 'none',
      });
    }
  }, [setTowerExplodedState, towerExplodedState, towerScene]);

  const resolveEventPart = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    let curr: THREE.Object3D | null = e.object;
    while (curr) {
      if (curr.name) {
        const part = worldRuntime.tower.resolvePartByMeshName(curr.name);
        if (part) return part;
      }
      curr = curr.parent;
    }
    return null;
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    // Inside the tower, or on touch taps, skip persistent hover tooltip clutter
    if (selectedFloorIndex !== null || towerCutaway || e.pointerType === 'touch') return;
    e.stopPropagation();
    const part = resolveEventPart(e);
    if (!part) return;
    const isInteractiveFloor = part.category === 'entrance' || part.floorIndex !== null;
    if (!isInteractiveFloor) {
      if (useWorldStore.getState().towerHoveredPartId !== null) {
        setTowerHoveredPartId(null);
        setHoveredTarget(null);
      }
      document.body.style.cursor = 'auto';
      return;
    }
    if (useWorldStore.getState().towerHoveredPartId !== part.id) {
      setTowerHoveredPartId(part.id);
      setHoveredTarget({
        id: part.id,
        kind: part.category === 'entrance' ? 'entrance' : 'floor',
        label: part.label,
        subtitle: 'Click to explore interior',
      });
    }
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setTowerHoveredPartId(null);
    setHoveredTarget(null);
    document.body.style.cursor = 'auto';
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    // Ignore orbit drag releases (wider allowance for mobile touch taps) & never swallow clicks inside cutaway
    const maxDelta = getTapDeltaThreshold(e.nativeEvent);
    if (selectedFloorIndex !== null || towerCutaway || e.delta > maxDelta) return;
    e.stopPropagation();
    const part = resolveEventPart(e);
    if (!part) return;

    if (part.category === 'entrance') {
      selectFloor(0, true);
      return;
    }
    if (part.floorIndex !== null) {
      selectFloor(part.floorIndex, true);
      return;
    }
    if (part.category === 'crown' || part.category === 'crest') {
      selectFloor(5, false);
    }
  };

  const isNight = settings.timeOfDay === 'twilight';
  const isBlueHour = settings.timeOfDay === 'blue_hour';
  const isSunset = settings.timeOfDay === 'golden_hour';

  if (!towerScene) return null;

  return (
    <group
      name="AvengersTower_Root"
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <primitive object={towerScene} />

      {/* Persistent Architectural Lights (varying intensity prevents shader recompilation hitches) */}
      <group name="Tower_Architectural_Lights">
        <pointLight
          position={[8, 16, 28]}
          color="#ffe4be"
          intensity={isNight ? 88 : isBlueHour ? 54 : isSunset ? 22 : 0}
          distance={88}
          decay={1.45}
        />
        <pointLight
          position={[-6, 82, 34]}
          color="#cfeaff"
          intensity={isNight ? 92 : isBlueHour ? 58 : isSunset ? 18 : 0}
          distance={96}
          decay={1.45}
        />
      </group>
    </group>
  );
}
