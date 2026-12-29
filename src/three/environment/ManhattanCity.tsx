import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LIGHTING_THEMES, QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import {
  generateManhattanLayout,
  MANHATTAN_GRID,
  type CityBuildingInstance,
  type RealFacadeStyle,
} from '../../utils/cityGenerator';
import {
  createAsphaltTextures,
  createCedarWaterTowerTexture,
  createInteriorAtlasV2,
  createMasonryGrainTexture,
  createRoofBallastTexture,
  createSidewalkConcreteTextures,
} from '../../utils/realWorldTextures';
import { applyFoliageSubsurfaceScattering } from '../rendering/FoliageSubsurface';
import { isMobileViewportOrTouch } from '../../utils/mobileViewport';
import { CityTraffic } from './CityTraffic';
import { createInteriorMappedBuildingMaterial } from './InteriorMappedMaterial';
import { GlbProp } from '../components/GlbProp';
import {
  DistantOneWTC,
  MidtownChryslerLandmark,
  MidtownCorporateOctagon,
  MidtownEmpireLandmark,
} from './ManhattanLandmarks';
import { ManhattanPlaza } from './ManhattanPlaza';
import { RiverWater } from './RiverWater';

function InteriorMappedBatch({
  buildings,
  material,
  castShadow = true,
}: {
  buildings: Array<{ position: [number, number, number]; scale: [number, number, number]; rotationY: number; tintHex: string }>;
  material: THREE.MeshStandardMaterial;
  castShadow?: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null!);

  useEffect(() => {
    if (!meshRef.current || buildings.length === 0) return;
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    buildings.forEach((b, i) => {
      dummy.position.set(...b.position);
      dummy.rotation.set(0, b.rotationY, 0);
      dummy.scale.set(...b.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      color.set(b.tintHex);
      meshRef.current.setColorAt(i, color);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) {
      meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [buildings]);

  if (buildings.length === 0) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, buildings.length]}
      material={material}
      castShadow={castShadow}
      receiveShadow
    >
      <boxGeometry args={[1, 1, 1]} />
    </instancedMesh>
  );
}

function WaterfrontExpressway({
  xPos,
  name,
}: {
  xPos: number;
  name: string;
}) {
  const piers = useMemo(() => {
    const list: number[] = [];
    for (let z = -300; z <= 300; z += 40) list.push(z);
    return list;
  }, []);

  const pierRef = useRef<THREE.InstancedMesh>(null!);
  const poleRef = useRef<THREE.InstancedMesh>(null!);
  const armRef = useRef<THREE.InstancedMesh>(null!);
  const bulbRef = useRef<THREE.InstancedMesh>(null!);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    piers.forEach((pz, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(-3.8, 0.85, pz);
      dummy.updateMatrix();
      pierRef.current.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(3.8, 0.85, pz);
      dummy.updateMatrix();
      pierRef.current.setMatrixAt(i * 2 + 1, dummy.matrix);

      dummy.position.set(0, 5.8, pz);
      dummy.updateMatrix();
      poleRef.current.setMatrixAt(i, dummy.matrix);

      dummy.position.set(0, 8.85, pz);
      dummy.updateMatrix();
      armRef.current.setMatrixAt(i, dummy.matrix);

      dummy.position.set(-1.3, 8.75, pz);
      dummy.updateMatrix();
      bulbRef.current.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(1.3, 8.75, pz);
      dummy.updateMatrix();
      bulbRef.current.setMatrixAt(i * 2 + 1, dummy.matrix);
    });
    pierRef.current.instanceMatrix.needsUpdate = true;
    poleRef.current.instanceMatrix.needsUpdate = true;
    armRef.current.instanceMatrix.needsUpdate = true;
    bulbRef.current.instanceMatrix.needsUpdate = true;
  }, [piers]);

  return (
    <group position={[xPos, 0, 0]} name={name}>
      <mesh position={[0, 2.0, 0]} receiveShadow>
        <boxGeometry args={[12.5, 0.7, 680]} />
        <meshStandardMaterial color="#343840" roughness={0.82} metalness={0.1} />
      </mesh>
      {[-6.05, 0, 6.05].map((bx) => (
        <mesh key={bx} position={[bx, 2.71, 0]}>
          <boxGeometry args={[bx === 0 ? 0.45 : 0.35, 0.72, 678]} />
          <meshStandardMaterial color="#7d8187" roughness={0.84} />
        </mesh>
      ))}
      <instancedMesh ref={pierRef} args={[undefined, undefined, piers.length * 2]}>
        <cylinderGeometry args={[0.55, 0.65, 1.8, 8]} />
        <meshStandardMaterial color="#676b73" roughness={0.86} />
      </instancedMesh>
      <instancedMesh ref={poleRef} args={[undefined, undefined, piers.length]}>
        <cylinderGeometry args={[0.09, 0.14, 6.0, 6]} />
        <meshStandardMaterial color="#64748b" metalness={0.82} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, piers.length]}>
        <boxGeometry args={[2.8, 0.12, 0.18]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.28} />
      </instancedMesh>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, piers.length * 2]}>
        <sphereGeometry args={[0.18, 6, 6]} />
        <meshBasicMaterial color="#ffe2b0" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

export function ManhattanCity() {
  const settings = useWorldStore((s) => s.settings);
  const theme = LIGHTING_THEMES[settings.timeOfDay];
  const quality = QUALITY_CONFIGS[settings.qualityPreset];
  const batchCastShadow = quality.shadows && !isMobileViewportOrTouch();

  const layout = useMemo(
    () => generateManhattanLayout(settings.qualityPreset),
    [settings.qualityPreset]
  );

  // High-resolution procedural real-world PBR textures (quality-scaled normal, roughness & AO maps)
  const asphaltTex = useMemo(
    () => createAsphaltTextures(14, 22, settings.qualityPreset),
    [settings.qualityPreset]
  );
  const sidewalkTex = useMemo(
    () => createSidewalkConcreteTextures(4, 3, settings.qualityPreset),
    [settings.qualityPreset]
  );
  const roomAtlas = useMemo(() => createInteriorAtlasV2(), []);
  const roofTex = useMemo(() => createRoofBallastTexture(), []);
  const masonryTex = useMemo(() => createMasonryGrainTexture(), []);
  const cedarTex = useMemo(() => createCedarWaterTowerTexture(), []);
  const treeCanopyMaterials = useMemo(() => {
    const matA = new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0.02 });
    const matB = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.02 });
    if (quality.enableSubsurfaceScattering) {
      applyFoliageSubsurfaceScattering(matA, {
        subsurfaceColor: '#7eb64c',
        intensity: 0.52,
        power: 2.5,
      });
      applyFoliageSubsurfaceScattering(matB, {
        subsurfaceColor: '#6da33f',
        intensity: 0.48,
        power: 2.6,
      });
    }
    return { matA, matB };
  }, [quality.enableSubsurfaceScattering]);

  useEffect(() => {
    return () => {
      treeCanopyMaterials.matA.dispose();
      treeCanopyMaterials.matB.dispose();
    };
  }, [treeCanopyMaterials]);
  const naturalCanopyGeo = useMemo(() => {
    const lobes = [
      { pos: [0, 0.0, 0], scale: [1.0, 0.86, 1.0] },
      { pos: [0.48, 0.16, 0.25], scale: [0.76, 0.72, 0.74] },
      { pos: [-0.46, 0.12, -0.22], scale: [0.74, 0.7, 0.76] },
      { pos: [0.15, 0.44, -0.32], scale: [0.68, 0.65, 0.7] },
      { pos: [-0.22, -0.1, 0.42], scale: [0.66, 0.62, 0.68] },
    ];
    const parts = lobes.map((l) => {
      const g = new THREE.SphereGeometry(0.88, 9, 7);
      g.scale(l.scale[0], l.scale[1], l.scale[2]);
      g.translate(l.pos[0], l.pos[1], l.pos[2]);
      return g;
    });
    const merged = mergeGeometries(parts, false);
    parts.forEach((p) => p.dispose());
    return merged;
  }, []);

  useEffect(() => {
    return () => {
      asphaltTex.dispose();
      sidewalkTex.dispose();
      roomAtlas.dispose();
      roofTex.dispose();
      masonryTex.dispose();
      cedarTex.dispose();
      naturalCanopyGeo?.dispose();
    };
  }, [asphaltTex, cedarTex, masonryTex, naturalCanopyGeo, roofTex, roomAtlas, sidewalkTex]);

  // Dual-material GLSL interior-mapped shader suite (matte stone vs crisp Fresnel glass!)
  const materials = useMemo(() => {
    const nightGlow = 0.72 * theme.buildingEmissiveMultiplier;
    return {
      instanced: {
        limestone_artdeco: createInteriorMappedBuildingMaterial({
          facadeStyle: 'limestone',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
        }),
        silver_curtain: createInteriorMappedBuildingMaterial({
          facadeStyle: 'silver_glass',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
        }),
        bronze_corporate: createInteriorMappedBuildingMaterial({
          facadeStyle: 'bronze_curtain',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
        }),
        brick_midrise: createInteriorMappedBuildingMaterial({
          facadeStyle: 'brick',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
        }),
      },
      crowns: {
        limestone: createInteriorMappedBuildingMaterial({
          facadeStyle: 'limestone',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
          isCrown: true,
        }),
        silver: createInteriorMappedBuildingMaterial({
          facadeStyle: 'silver_glass',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
          isCrown: true,
        }),
        brick: createInteriorMappedBuildingMaterial({
          facadeStyle: 'brick',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: true,
          nightGlow,
          isCrown: true,
        }),
      },
      single: {
        limestone: createInteriorMappedBuildingMaterial({
          facadeStyle: 'limestone',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: false,
          nightGlow,
        }),
        bronze: createInteriorMappedBuildingMaterial({
          facadeStyle: 'bronze_curtain',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: false,
          nightGlow,
        }),
        silver: createInteriorMappedBuildingMaterial({
          facadeStyle: 'silver_glass',
          roomAtlas,
          roofTexture: roofTex,
          masonryTexture: masonryTex,
          instanced: false,
          nightGlow,
        }),
      },
    };
  }, [masonryTex, roofTex, roomAtlas]);

  useEffect(() => {
    const glow = 0.72 * theme.buildingEmissiveMultiplier;
    const isNight = settings.timeOfDay === 'twilight';
    const isBlueHour = settings.timeOfDay === 'blue_hour';
    const isSunset = settings.timeOfDay === 'golden_hour';
    const dayFactor = isNight ? 0.36 : isBlueHour ? 0.54 : isSunset ? 0.76 : 1.0;
    const envIntensity = isNight ? 0.92 : isBlueHour ? 1.12 : isSunset ? 1.24 : 1.65;
    const apply = (m: THREE.MeshStandardMaterial) => {
      m.userData.uNightGlow.value = glow;
      m.userData.uDayFactor.value = dayFactor;
      m.envMapIntensity = envIntensity;
    };
    Object.values(materials.instanced).forEach(apply);
    Object.values(materials.crowns).forEach(apply);
    Object.values(materials.single).forEach(apply);
  }, [materials, settings.timeOfDay, theme.buildingEmissiveMultiplier]);

  useEffect(() => {
    return () => {
      Object.values(materials.instanced).forEach((m) => m.dispose());
      Object.values(materials.crowns).forEach((m) => m.dispose());
      Object.values(materials.single).forEach((m) => m.dispose());
    };
  }, [materials]);

  // Group buildings by facade material
  const byStyle = useMemo(() => {
    const groups: Record<RealFacadeStyle, CityBuildingInstance[]> = {
      limestone_artdeco: [],
      silver_curtain: [],
      bronze_corporate: [],
      brick_midrise: [],
    };
    for (const b of layout.buildings) groups[b.style].push(b);
    return groups;
  }, [layout.buildings]);

  const setbackCrowns = useMemo(
    () =>
      layout.buildings
        .filter((b) => b.hasSetbackCrown)
        .map((b) => {
          const baseTop = b.position[1] + b.scale[1] / 2;
          return {
            position: [b.position[0], baseTop + b.crownHeight / 2, b.position[2]] as [number, number, number],
            scale: [b.crownScaleXZ[0], b.crownHeight, b.crownScaleXZ[1]] as [number, number, number],
            rotationY: b.rotationY,
            tintHex: b.tintHex,
            style: b.style,
          };
        }),
    [layout.buildings]
  );

  const upperTiers = useMemo(
    () =>
      layout.buildings
        .filter((b) => b.hasUpperTier)
        .map((b) => {
          const topY = b.position[1] + b.scale[1] / 2 + b.crownHeight;
          return {
            position: [b.position[0], topY + 2.75, b.position[2]] as [number, number, number],
            scale: [b.crownScaleXZ[0] * 0.58, 5.5, b.crownScaleXZ[1] * 0.58] as [number, number, number],
            rotationY: b.rotationY,
            tintHex: b.tintHex,
          };
        }),
    [layout.buildings]
  );

  const spireBuildings = useMemo(() => layout.buildings.filter((b) => b.hasSpire), [layout.buildings]);

  // Split road markings by color/type
  const yellowMarkings = useMemo(() => layout.roadMarkings.filter((m) => m.kind === 'yellow_line'), [layout.roadMarkings]);
  const whiteMarkings = useMemo(() => layout.roadMarkings.filter((m) => m.kind !== 'yellow_line'), [layout.roadMarkings]);

  // Instanced Mesh Refs
  const sidewalkRef = useRef<THREE.InstancedMesh>(null!);
  const yellowMarkRef = useRef<THREE.InstancedMesh>(null!);
  const whiteMarkRef = useRef<THREE.InstancedMesh>(null!);
  const hvacRef = useRef<THREE.InstancedMesh>(null!);
  const spireRef = useRef<THREE.InstancedMesh>(null!);
  const wtTankRef = useRef<THREE.InstancedMesh>(null!);
  const wtRoofRef = useRef<THREE.InstancedMesh>(null!);
  const wtLegsRef = useRef<THREE.InstancedMesh>(null!);
  const lampPoleRef = useRef<THREE.InstancedMesh>(null!);
  const lampArmRef = useRef<THREE.InstancedMesh>(null!);
  const lampBulbRef = useRef<THREE.InstancedMesh>(null!);
  const signalPoleRef = useRef<THREE.InstancedMesh>(null!);
  const signalHeadRef = useRef<THREE.InstancedMesh>(null!);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null!);
  const treeCanopyARef = useRef<THREE.InstancedMesh>(null!);
  const treeCanopyBRef = useRef<THREE.InstancedMesh>(null!);

  useEffect(() => {
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    if (sidewalkRef.current) {
      layout.sidewalks.forEach((sw, i) => {
        dummy.position.set(...sw.position);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(...sw.scale);
        dummy.updateMatrix();
        sidewalkRef.current.setMatrixAt(i, dummy.matrix);
      });
      sidewalkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (yellowMarkRef.current && yellowMarkings.length > 0) {
      yellowMarkings.forEach((m, i) => {
        dummy.position.set(...m.position);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(...m.scale);
        dummy.updateMatrix();
        yellowMarkRef.current.setMatrixAt(i, dummy.matrix);
      });
      yellowMarkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (whiteMarkRef.current && whiteMarkings.length > 0) {
      whiteMarkings.forEach((m, i) => {
        dummy.position.set(...m.position);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(...m.scale);
        dummy.updateMatrix();
        whiteMarkRef.current.setMatrixAt(i, dummy.matrix);
      });
      whiteMarkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (hvacRef.current && layout.hvacUnits.length > 0) {
      layout.hvacUnits.forEach((h, i) => {
        dummy.position.set(...h.position);
        dummy.rotation.set(0, h.rotationY, 0);
        dummy.scale.set(...h.scale);
        dummy.updateMatrix();
        hvacRef.current.setMatrixAt(i, dummy.matrix);
      });
      hvacRef.current.instanceMatrix.needsUpdate = true;
    }

    if (spireRef.current && spireBuildings.length > 0) {
      spireBuildings.forEach((b, i) => {
        const topY = b.position[1] + b.scale[1] / 2 + b.crownHeight + (b.hasUpperTier ? 5.5 : 0);
        dummy.position.set(b.position[0], topY + 7.5, b.position[2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        spireRef.current.setMatrixAt(i, dummy.matrix);
      });
      spireRef.current.instanceMatrix.needsUpdate = true;
    }

    if (wtTankRef.current && wtRoofRef.current && wtLegsRef.current && layout.waterTowers.length > 0) {
      layout.waterTowers.forEach((wt, i) => {
        const [x, y, z] = wt.position;
        // Steel trestle legs
        dummy.position.set(x, y + 1.0, z);
        dummy.rotation.set(0, wt.rotationY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        wtLegsRef.current.setMatrixAt(i, dummy.matrix);
        // Cedar stave barrel
        dummy.position.set(x, y + 3.05, z);
        dummy.updateMatrix();
        wtTankRef.current.setMatrixAt(i, dummy.matrix);
        // Conical roof cap
        dummy.position.set(x, y + 4.75, z);
        dummy.updateMatrix();
        wtRoofRef.current.setMatrixAt(i, dummy.matrix);
      });
      wtLegsRef.current.instanceMatrix.needsUpdate = true;
      wtTankRef.current.instanceMatrix.needsUpdate = true;
      wtRoofRef.current.instanceMatrix.needsUpdate = true;
    }

    if (lampPoleRef.current && lampArmRef.current && lampBulbRef.current && layout.streetLamps.length > 0) {
      layout.streetLamps.forEach((lamp, i) => {
        const [x, y, z] = lamp.position;
        const dir = lamp.rotationY >= 0 ? 1 : -1;
        dummy.position.set(x, y + 2.8, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPoleRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + dir * 0.9, y + 5.5, z);
        dummy.scale.set(1.9, 0.14, 0.16);
        dummy.updateMatrix();
        lampArmRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x + dir * 1.7, y + 5.4, z);
        dummy.scale.set(0.32, 0.14, 0.24);
        dummy.updateMatrix();
        lampBulbRef.current.setMatrixAt(i, dummy.matrix);
      });
      lampPoleRef.current.instanceMatrix.needsUpdate = true;
      lampArmRef.current.instanceMatrix.needsUpdate = true;
      lampBulbRef.current.instanceMatrix.needsUpdate = true;
    }

    if (signalPoleRef.current && signalHeadRef.current && layout.trafficSignals.length > 0) {
      layout.trafficSignals.forEach((sig, i) => {
        const [x, y, z] = sig.position;
        dummy.position.set(x, y + 2.1, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        signalPoleRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 4.35, z);
        dummy.scale.set(0.36, 0.9, 0.36);
        dummy.updateMatrix();
        signalHeadRef.current.setMatrixAt(i, dummy.matrix);
      });
      signalPoleRef.current.instanceMatrix.needsUpdate = true;
      signalHeadRef.current.instanceMatrix.needsUpdate = true;
    }

    if (treeTrunkRef.current && treeCanopyARef.current && treeCanopyBRef.current && layout.trees.length > 0) {
      const foliagePalette = ['#2c402a', '#354a30', '#3d5135', '#475234'];
      layout.trees.forEach((tr, i) => {
        const [x, y, z] = tr.position;
        const s = tr.scale;
        dummy.position.set(x, y + 1.3 * s, z);
        dummy.rotation.set(0, i * 1.15, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        treeTrunkRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 3.05 * s, z);
        dummy.scale.set(1.25 * s, 1.15 * s, 1.25 * s);
        dummy.updateMatrix();
        treeCanopyARef.current.setMatrixAt(i, dummy.matrix);
        color.set(foliagePalette[tr.variant % foliagePalette.length]);
        treeCanopyARef.current.setColorAt(i, color);

        dummy.position.set(x + 0.35 * s, y + 3.45 * s, z - 0.25 * s);
        dummy.rotation.set(0, i * 1.15 + 1.4, 0);
        dummy.scale.set(0.95 * s, 0.9 * s, 0.95 * s);
        dummy.updateMatrix();
        treeCanopyBRef.current.setMatrixAt(i, dummy.matrix);
        treeCanopyBRef.current.setColorAt(i, color);
      });
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
      treeCanopyARef.current.instanceMatrix.needsUpdate = true;
      treeCanopyBRef.current.instanceMatrix.needsUpdate = true;
      if (treeCanopyARef.current.instanceColor) treeCanopyARef.current.instanceColor.needsUpdate = true;
      if (treeCanopyBRef.current.instanceColor) treeCanopyBRef.current.instanceColor.needsUpdate = true;
    }
  }, [layout, spireBuildings, whiteMarkings, yellowMarkings]);

  return (
    <group name="NewYork_City_World">
      {/* Real-time Wave-Normal Reflective Rivers (East & Hudson) */}
      <RiverWater />

      {/* Outer Borough Urban Peninsulas (Brooklyn / LIC + New Jersey) with Grounded Seawalls & No Coplanar Overlaps */}
      <group name="Zone_D_OuterLandmasses">
        {[1, -1].map((bankSign) => (
          <group key={bankSign}>
            {/* Concrete waterfront bulkhead seawall cleanly recessed well below roadway plane */}
            <mesh position={[bankSign * 530, -1.08, 0]} receiveShadow>
              <boxGeometry args={[420, 1.5, 1160]} />
              <meshStandardMaterial color="#373d47" roughness={0.92} />
            </mesh>
            {/* Outer-borough urban ground plane cleanly separated (+0.31m) above bulkhead top */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[bankSign * 530, -0.02, 0]} receiveShadow>
              <planeGeometry args={[414, 1154]} />
              <meshStandardMaterial
                color="#414752"
                roughness={0.92}
                metalness={0.03}
                polygonOffset
                polygonOffsetFactor={1}
                polygonOffsetUnits={1}
              />
            </mesh>
            {/* Stone riverfront coping edge anchored down below waterline */}
            <mesh position={[bankSign * 320.6, -0.61, 0]}>
              <boxGeometry args={[2.4, 1.98, 1162]} />
              <meshStandardMaterial color="#8f9499" roughness={0.8} />
            </mesh>
            {/* Waterfront landscaped greenway esplanade seated firmly through outer deck */}
            <mesh position={[bankSign * 331.5, -0.015, 0]} receiveShadow>
              <boxGeometry args={[17, 0.47, 1140]} />
              <meshStandardMaterial color="#354b35" roughness={0.95} />
            </mesh>
            {/* Outer-borough waterfront ferry piers supported on grounded timber pilings */}
            {[-275, -145, 10, 275].map((pz) => (
              <group key={pz} position={[bankSign * 308, 0, pz]}>
                <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
                  <boxGeometry args={[26, 0.58, 14]} />
                  <meshStandardMaterial color="#595651" roughness={0.86} />
                </mesh>
                {[-10, -3.5, 3.5, 10].map((dx) =>
                  [-5.2, 5.2].map((dz) => (
                    <mesh key={`${dx}-${dz}`} position={[dx, -1.0, dz]}>
                      <cylinderGeometry args={[0.36, 0.42, 2.2, 6]} />
                      <meshStandardMaterial color="#3b322b" roughness={0.94} />
                    </mesh>
                  ))
                )}
              </group>
            ))}
          </group>
        ))}

        {/* Architectural River Ferry Boats in the East & Hudson River channels */}
        {[
          { pos: [272, -1.2, -180] as [number, number, number], rot: 0.04 },
          { pos: [268, -1.2, 95] as [number, number, number], rot: -0.05 },
          { pos: [-274, -1.2, -95] as [number, number, number], rot: 0.02 },
        ].map((boat, idx) => (
          <group key={`ferry-${idx}`} position={boat.pos} rotation={[0, boat.rot, 0]}>
            <mesh castShadow>
              <boxGeometry args={[5.8, 1.4, 19.5]} />
              <meshStandardMaterial color="#273242" roughness={0.62} />
            </mesh>
            <mesh position={[0, 1.25, 0.8]} castShadow>
              <boxGeometry args={[4.4, 1.3, 12.2]} />
              <meshStandardMaterial color="#d8dee8" roughness={0.48} />
            </mesh>
            <mesh position={[0, 2.25, 2.8]}>
              <boxGeometry args={[3.2, 0.9, 3.6]} />
              <meshStandardMaterial color="#1d3652" metalness={0.5} roughness={0.18} />
            </mesh>
            <mesh position={[0, 2.8, 4.4]}>
              <sphereGeometry args={[0.2, 6, 6]} />
              <meshBasicMaterial color="#ffe4a8" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Manhattan Concrete Bulkhead & Island Roadway Base (Zero Coplanar Seawall/Esplanade Overlap) */}
      <mesh position={[0, -1.08, 0]} receiveShadow name="Zone_C_Seawall">
        <boxGeometry args={[MANHATTAN_GRID.islandW + 6, 1.5, MANHATTAN_GRID.islandD + 6]} />
        <meshStandardMaterial color="#3c414a" roughness={0.86} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} receiveShadow name="Zone_C_AsphaltStreets">
        <planeGeometry args={[MANHATTAN_GRID.islandW, MANHATTAN_GRID.islandD]} />
        <meshStandardMaterial
          map={asphaltTex.map}
          roughnessMap={asphaltTex.roughnessMap}
          normalMap={quality.enableNormalMaps ? asphaltTex.normalMap : null}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          aoMap={quality.enableAO ? asphaltTex.aoMap : null}
          aoMapIntensity={0.65}
          roughness={0.86}
          metalness={quality.enableWetRoads ? 0.14 : 0.06}
          envMapIntensity={quality.enableWetRoads ? 1.28 : 0.9}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>

      {/* Waterfront Green Esplanade Promenades & River Piers (firmly seated below y=0 roadbed & outside seawall) */}
      {[-226, 226].map((ex) => (
        <mesh key={ex} position={[ex, 0.06, 0]} receiveShadow>
          <boxGeometry args={[5.6, 0.56, 680]} />
          <meshStandardMaterial color="#325233" roughness={0.9} />
        </mesh>
      ))}
      {[-220, -80, 80, 220].map((pz) => (
        <group key={`pier-${pz}`}>
          <mesh position={[248, 0.16, pz]} castShadow receiveShadow>
            <boxGeometry args={[32, 0.72, 14]} />
            <meshStandardMaterial color="#4a4845" roughness={0.86} />
          </mesh>
          <mesh position={[-248, 0.16, pz + 30]} castShadow receiveShadow>
            <boxGeometry args={[32, 0.72, 14]} />
            <meshStandardMaterial color="#4a4845" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Raised 3D Concrete Sidewalk Blocks (Strictly aligned to MANHATTAN_GRID) */}
      <instancedMesh
        ref={sidewalkRef}
        args={[undefined, undefined, layout.sidewalks.length]}
        receiveShadow
        name="Zone_C_Sidewalks"
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          map={sidewalkTex.map}
          roughnessMap={sidewalkTex.roughnessMap}
          normalMap={quality.enableNormalMaps ? sidewalkTex.normalMap : null}
          normalScale={new THREE.Vector2(0.38, 0.38)}
          aoMap={quality.enableAO ? sidewalkTex.aoMap : null}
          aoMapIntensity={0.6}
          roughness={0.84}
          metalness={0.04}
        />
      </instancedMesh>

      {/* Exact Segmented Weathered Road Markings (raised + polygonOffset eliminates distant road flicker!) */}
      {yellowMarkings.length > 0 && (
        <instancedMesh ref={yellowMarkRef} args={[undefined, undefined, yellowMarkings.length]} name="Zone_C_YellowLines">
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#b88e36"
            roughness={0.82}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </instancedMesh>
      )}
      {whiteMarkings.length > 0 && (
        <instancedMesh ref={whiteMarkRef} args={[undefined, undefined, whiteMarkings.length]} name="Zone_C_WhiteMarkings">
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color="#98a0aa"
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-3}
            polygonOffsetUnits={-3}
          />
        </instancedMesh>
      )}

      {/* Central Midtown Grand Superblock Plaza + Pocket Parks */}
      <ManhattanPlaza parkCenters={layout.parkBlockCenters} />

      {/* Elevated Concrete Waterfront Expressways (FDR Drive & West Side Hwy) */}
      <WaterfrontExpressway xPos={218} name="Zone_C_FDRDrive" />
      <WaterfrontExpressway xPos={-218} name="Zone_C_WestSideHighway" />

      {/* Real-World Dual-Material Interior-Mapped Buildings (Main Shafts + Setbacks + Art Deco Crowns) */}
      <InteriorMappedBatch buildings={byStyle.limestone_artdeco} material={materials.instanced.limestone_artdeco} castShadow={batchCastShadow} />
      <InteriorMappedBatch buildings={byStyle.silver_curtain} material={materials.instanced.silver_curtain} castShadow={batchCastShadow} />
      <InteriorMappedBatch buildings={byStyle.bronze_corporate} material={materials.instanced.bronze_corporate} castShadow={batchCastShadow} />
      <InteriorMappedBatch buildings={byStyle.brick_midrise} material={materials.instanced.brick_midrise} castShadow={batchCastShadow} />
      <InteriorMappedBatch
        buildings={setbackCrowns.filter((c) => c.style === 'limestone_artdeco')}
        material={materials.crowns.limestone}
        castShadow={batchCastShadow}
      />
      <InteriorMappedBatch
        buildings={setbackCrowns.filter((c) => c.style === 'brick_midrise')}
        material={materials.crowns.brick}
        castShadow={batchCastShadow}
      />
      <InteriorMappedBatch
        buildings={setbackCrowns.filter((c) => c.style === 'silver_curtain' || c.style === 'bronze_corporate')}
        material={materials.crowns.silver}
        castShadow={batchCastShadow}
      />
      <InteriorMappedBatch buildings={upperTiers} material={materials.crowns.limestone} castShadow={batchCastShadow} />

      {/* Rooftop HVAC Mechanical Units */}
      {layout.hvacUnits.length > 0 && (
        <instancedMesh ref={hvacRef} args={[undefined, undefined, layout.hvacUnits.length]} name="Zone_B_RooftopHVAC">
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color="#454c57" roughness={0.72} metalness={0.42} />
        </instancedMesh>
      )}

      {/* Classic Pre-War NYC Cedar Rooftop Water Towers on Steel Legs */}
      {layout.waterTowers.length > 0 && (
        <group name="Zone_B_RooftopWaterTowers">
          <instancedMesh ref={wtLegsRef} args={[undefined, undefined, layout.waterTowers.length]}>
            <cylinderGeometry args={[0.95, 1.15, 2.0, 4]} />
            <meshStandardMaterial color="#2f353d" metalness={0.78} roughness={0.45} wireframe />
          </instancedMesh>
          <instancedMesh ref={wtTankRef} args={[undefined, undefined, layout.waterTowers.length]}>
            <cylinderGeometry args={[1.22, 1.26, 2.35, 12]} />
            <meshStandardMaterial map={cedarTex} roughness={0.82} />
          </instancedMesh>
          <instancedMesh ref={wtRoofRef} args={[undefined, undefined, layout.waterTowers.length]}>
            <coneGeometry args={[1.38, 1.1, 12]} />
            <meshStandardMaterial color="#3c4147" roughness={0.72} metalness={0.35} />
          </instancedMesh>
        </group>
      )}

      {/* Rooftop Spires */}
      {spireBuildings.length > 0 && (
        <instancedMesh ref={spireRef} args={[undefined, undefined, spireBuildings.length]} name="Zone_B_BuildingSpires">
          <cylinderGeometry args={[0.1, 0.5, 15, 8]} />
          <meshStandardMaterial color="#d0d7e0" metalness={0.9} roughness={0.2} />
        </instancedMesh>
      )}

      {/* Cobra-Head Arched Avenue Streetlights */}
      {layout.streetLamps.length > 0 && (
        <group name="Zone_C_StreetLamps">
          <instancedMesh ref={lampPoleRef} args={[undefined, undefined, layout.streetLamps.length]}>
            <cylinderGeometry args={[0.09, 0.14, 5.6, 6]} />
            <meshStandardMaterial color="#47515e" metalness={0.82} roughness={0.34} />
          </instancedMesh>
          <instancedMesh ref={lampArmRef} args={[undefined, undefined, layout.streetLamps.length]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#586475" metalness={0.82} roughness={0.32} />
          </instancedMesh>
          <instancedMesh ref={lampBulbRef} args={[undefined, undefined, layout.streetLamps.length]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshBasicMaterial color="#ffe4b8" toneMapped={false} />
          </instancedMesh>
        </group>
      )}

      {/* Corner Traffic Signals */}
      {layout.trafficSignals.length > 0 && (
        <group name="Zone_C_TrafficSignals">
          <instancedMesh ref={signalPoleRef} args={[undefined, undefined, layout.trafficSignals.length]}>
            <cylinderGeometry args={[0.09, 0.12, 4.2, 6]} />
            <meshStandardMaterial color="#2a313b" metalness={0.78} roughness={0.4} />
          </instancedMesh>
          <instancedMesh ref={signalHeadRef} args={[undefined, undefined, layout.trafficSignals.length]}>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color="#c49a21" roughness={0.55} metalness={0.35} />
          </instancedMesh>
        </group>
      )}

      {/* Natural Multi-Lobe Avenue Street Trees & Pocket Park Groves */}
      {layout.trees.length > 0 && naturalCanopyGeo && (
        <group name="Zone_C_UrbanTrees">
          <instancedMesh ref={treeTrunkRef} args={[undefined, undefined, layout.trees.length]}>
            <cylinderGeometry args={[0.14, 0.22, 2.6, 6]} />
            <meshStandardMaterial color="#42362b" roughness={0.94} />
          </instancedMesh>
          <instancedMesh
            ref={treeCanopyARef}
            args={[naturalCanopyGeo, treeCanopyMaterials.matA, layout.trees.length]}
          />
          <instancedMesh
            ref={treeCanopyBRef}
            args={[naturalCanopyGeo, treeCanopyMaterials.matB, layout.trees.length]}
          />
        </group>
      )}

      {/* Hero Architectural NYC Landmarks (Interior-Mapped + Real Polyfork CC-BY-4.0 GLBs!) */}
      <MidtownEmpireLandmark material={materials.single.limestone} emissiveMult={theme.buildingEmissiveMultiplier} />
      <MidtownChryslerLandmark material={materials.single.limestone} emissiveMult={theme.buildingEmissiveMultiplier} />
      <MidtownCorporateOctagon material={materials.single.bronze} />
      <DistantOneWTC />

      <GlbProp
        url="/models/city/flatiron.glb"
        position={[76, 0.24, -90]}
        rotation={[0, Math.PI / 2, 0]}
        scale={44}
      />
      <GlbProp
        url="/models/city/art-deco-tower.glb"
        position={[-76, 0.24, -90]}
        rotation={[0, 0, 0]}
        scale={56}
      />
      <GlbProp
        url="/models/city/office-tower.glb"
        position={[76, 0.24, -120]}
        rotation={[0, Math.PI / 2, 0]}
        scale={52}
      />

      {/* Real Polyfork NYC Streetscape Vehicles parked along avenue curbs */}
      <GlbProp
        url="/models/city/city-bus.glb"
        position={[52.6, 0.04, 18]}
        rotation={[0, 0, 0]}
        scale={10.4}
      />
      <GlbProp
        url="/models/city/city-bus.glb"
        position={[-52.6, 0.04, -12]}
        rotation={[0, Math.PI, 0]}
        scale={10.4}
      />
      <GlbProp
        url="/models/city/food-truck.glb"
        position={[18, 0.04, 47.4]}
        rotation={[0, Math.PI / 2, 0]}
        scale={5.8}
      />

      {/* Real Polyfork Brooklyn Bridge & Manhattan Bridge spanning the East & Hudson Rivers */}
      <GlbProp
        url="/models/city/brooklyn-bridge.glb"
        position={[274, -1.5, -50]}
        rotation={[0, Math.PI / 2, 0]}
        scale={146}
      />
      <GlbProp
        url="/models/city/manhattan-bridge.glb"
        position={[274, -1.5, 175]}
        rotation={[0, Math.PI / 2, 0]}
        scale={148}
      />
      <GlbProp
        url="/models/city/brooklyn-bridge.glb"
        position={[-274, -1.5, 55]}
        rotation={[0, Math.PI / 2, 0]}
        scale={146}
      />

      {/* Live Animated Manhattan Traffic (Yellow Cabs, Sedans, SUVs & Expressways!) */}
      <CityTraffic lanes={layout.trafficLanes} />
    </group>
  );
}
