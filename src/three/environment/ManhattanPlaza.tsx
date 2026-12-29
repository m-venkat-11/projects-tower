import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { QUALITY_CONFIGS } from '../../themes/tokens';
import { useWorldStore } from '../../store/useWorldStore';
import { isMobileViewportOrTouch } from '../../utils/mobileViewport';
import { createPlazaGraniteTextures } from '../../utils/realWorldTextures';
import { MANHATTAN_GRID } from '../../utils/cityGenerator';
import { GlbProp } from '../components/GlbProp';
import { applyFoliageSubsurfaceScattering } from '../rendering/FoliageSubsurface';
import { PlanarReflectiveSurface } from '../rendering/PlanarReflectiveSurface';

/**
 * Grounded Central Midtown Superblock Plaza + batched Bryant Park-style pocket parks.
 * Uses instanced meshes + single-pass twin-pool planar reflection + foliage SSS.
 */
export function ManhattanPlaza({ parkCenters }: { parkCenters: Array<[number, number]> }) {
  const qualityPreset = useWorldStore((s) => s.settings.qualityPreset);
  const experienceState = useWorldStore((s) => s.experienceState);
  const quality = QUALITY_CONFIGS[qualityPreset];
  const isOutdoorPlazaVisible =
    experienceState === 'city' ||
    experienceState === 'tower_approach' ||
    experienceState === 'intro';
  const disablePlanarOnMobile = isMobileViewportOrTouch();

  const plazaTex = useMemo(
    () => createPlazaGraniteTextures(16, 12, qualityPreset),
    [qualityPreset]
  );
  useEffect(() => () => plazaTex.dispose(), [plazaTex]);

  // Merge both twin reflecting pool water planes into one geometry so 1 planar reflector covers both pools
  const mergedPoolWaterGeo = useMemo(() => {
    const left = new THREE.PlaneGeometry(16.1, 10.1);
    left.translate(-19.5, 0, 0);
    const right = new THREE.PlaneGeometry(16.1, 10.1);
    right.translate(19.5, 0, 0);
    const merged = mergeGeometries([left, right], false);
    left.dispose();
    right.dispose();
    return merged;
  }, []);
  useEffect(() => () => mergedPoolWaterGeo?.dispose(), [mergedPoolWaterGeo]);

  const shrubMaterials = useMemo(() => {
    const sA = new THREE.MeshStandardMaterial({ color: '#3f6938', roughness: 0.86, metalness: 0.02 });
    const sB = new THREE.MeshStandardMaterial({ color: '#33582f', roughness: 0.88, metalness: 0.02 });
    if (quality.enableSubsurfaceScattering) {
      applyFoliageSubsurfaceScattering(sA, { subsurfaceColor: '#7eb548', intensity: 0.54 });
      applyFoliageSubsurfaceScattering(sB, { subsurfaceColor: '#6da13e', intensity: 0.48 });
    }
    return { sA, sB };
  }, [quality.enableSubsurfaceScattering]);

  useEffect(() => {
    return () => {
      shrubMaterials.sA.dispose();
      shrubMaterials.sB.dispose();
    };
  }, [shrubMaterials]);

  const superW = MANHATTAN_GRID.blockW * 3 + MANHATTAN_GRID.aveW * 2; // 102m
  const superD = MANHATTAN_GRID.blockD * 3 + MANHATTAN_GRID.streetW * 2; // 80m

  const bollardData = useMemo(() => {
    const out: Array<[number, number]> = [];
    for (const bx of [-6.2, 6.2]) {
      for (const bz of [24, 29, 34, 38.5]) out.push([bx, bz]);
    }
    return out;
  }, []);

  const benchData = useMemo(() => {
    const out: Array<[number, number]> = [];
    for (const bx of [-9.8, 9.8]) {
      for (const bz of [28, 33]) out.push([bx, bz]);
    }
    return out;
  }, []);

  const parkLawnRef = useRef<THREE.InstancedMesh>(null!);
  const parkPathXRef = useRef<THREE.InstancedMesh>(null!);
  const parkPathZRef = useRef<THREE.InstancedMesh>(null!);
  const parkFountainRimRef = useRef<THREE.InstancedMesh>(null!);
  const parkFountainWaterRef = useRef<THREE.InstancedMesh>(null!);
  const bollardPostRef = useRef<THREE.InstancedMesh>(null!);
  const bollardGlowRef = useRef<THREE.InstancedMesh>(null!);
  const benchSeatRef = useRef<THREE.InstancedMesh>(null!);
  const benchBaseRef = useRef<THREE.InstancedMesh>(null!);

  useEffect(() => {
    const dummy = new THREE.Object3D();

    if (parkCenters.length > 0 && parkLawnRef.current) {
      parkCenters.forEach(([cx, cz], i) => {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);

        dummy.position.set(cx, 0.3, cz);
        dummy.updateMatrix();
        parkLawnRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, 0.366, cz);
        dummy.updateMatrix();
        parkPathXRef.current.setMatrixAt(i, dummy.matrix);
        dummy.position.set(cx, 0.371, cz);
        dummy.updateMatrix();
        parkPathZRef.current.setMatrixAt(i, dummy.matrix);

        const hasMiniFountain = !(cx === 0 && cz === 60);
        dummy.position.set(cx, hasMiniFountain ? 0.56 : -10, cz);
        dummy.updateMatrix();
        parkFountainRimRef.current.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.position.set(cx, hasMiniFountain ? 0.795 : -10, cz);
        dummy.updateMatrix();
        parkFountainWaterRef.current.setMatrixAt(i, dummy.matrix);
      });
      parkLawnRef.current.instanceMatrix.needsUpdate = true;
      parkPathXRef.current.instanceMatrix.needsUpdate = true;
      parkPathZRef.current.instanceMatrix.needsUpdate = true;
      parkFountainRimRef.current.instanceMatrix.needsUpdate = true;
      parkFountainWaterRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bollardPostRef.current) {
      bollardData.forEach(([bx, bz], i) => {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(bx, 0.72, bz);
        dummy.updateMatrix();
        bollardPostRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(bx, 1.08, bz);
        dummy.updateMatrix();
        bollardGlowRef.current.setMatrixAt(i, dummy.matrix);
      });
      bollardPostRef.current.instanceMatrix.needsUpdate = true;
      bollardGlowRef.current.instanceMatrix.needsUpdate = true;
    }

    if (benchSeatRef.current) {
      benchData.forEach(([bx, bz], i) => {
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(bx, 0.5, bz);
        dummy.updateMatrix();
        benchSeatRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(bx, 0.34, bz);
        dummy.updateMatrix();
        benchBaseRef.current.setMatrixAt(i, dummy.matrix);
      });
      benchSeatRef.current.instanceMatrix.needsUpdate = true;
      benchBaseRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [benchData, bollardData, parkCenters]);

  return (
    <group name="Zone_A_CentralPlaza">
      {/* Main Superblock Granite Terrace Deck */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[superW, 0.24, superD]} />
        <meshStandardMaterial
          map={plazaTex.map}
          roughnessMap={plazaTex.roughnessMap}
          normalMap={quality.enableNormalMaps ? plazaTex.normalMap : null}
          normalScale={new THREE.Vector2(0.4, 0.4)}
          aoMap={quality.enableAO ? plazaTex.aoMap : null}
          aoMapIntensity={0.72}
          roughness={0.64}
          metalness={0.16}
        />
      </mesh>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[superW + 0.55, 0.18, superD + 0.55]} />
        <meshStandardMaterial color="#8c8e91" roughness={0.78} />
      </mesh>

      {/* Unified Planar Reflection Water Plane shared across Twin Reflecting Pools */}
      {mergedPoolWaterGeo && (
        <mesh
          geometry={mergedPoolWaterGeo}
          position={[0, 0.62, 29]}
          rotation={[-Math.PI / 2, 0, 0]}
          name="Zone_A_TwinReflectingPoolsWater"
        >
          <PlanarReflectiveSurface
            color="#153954"
            roughness={0.07}
            metalness={0.42}
            mirror={0.54}
            mixBlur={0.42}
            mixStrength={1.2}
            blur={[140, 40]}
            depthScale={0}
            envMapIntensity={1.65}
            forceFallback={!isOutdoorPlazaVisible || disablePlanarOnMobile}
          />
        </mesh>
      )}

      {/* Twin Architectural Reflecting Pools with Beveled Granite Coping & Subtle Fountain Jets */}
      {[-19.5, 19.5].map((px) => (
        <group key={px} position={[px, 0.24, 29]}>
          <mesh position={[0, 0.16, 0]} receiveShadow>
            <boxGeometry args={[17.8, 0.32, 11.8]} />
            <meshStandardMaterial color="#8d9196" roughness={0.62} metalness={0.14} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[16.8, 0.26, 10.8]} />
            <meshStandardMaterial color="#2f3947" roughness={0.48} metalness={0.2} />
          </mesh>
          {[-4.2, 0, 4.2].map((fx) => (
            <group key={fx} position={[fx, 0.42, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.18, 0.72, 18]} />
                <meshBasicMaterial color="#ccebff" transparent opacity={0.34} />
              </mesh>
              <mesh position={[0, 0.65, 0]}>
                <cylinderGeometry args={[0.04, 0.18, 1.3, 8]} />
                <meshBasicMaterial color="#e8f6ff" transparent opacity={0.42} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Sculpted Travertine Side Planter Beds with Subsurface-Scattered Botanical Shrubs */}
      {[-39, 39].map((px) => (
        <group key={`planter-${px}`}>
          {[-18, 0, 18].map((pz) => (
            <group key={pz} position={[px, 0.24, pz]}>
              <mesh position={[0, 0.3, 0]} receiveShadow>
                <boxGeometry args={[9.6, 0.6, 11.2]} />
                <meshStandardMaterial color="#b5afa5" roughness={0.68} />
              </mesh>
              <mesh position={[0, 0.62, 0]} receiveShadow>
                <boxGeometry args={[9.9, 0.1, 11.5]} />
                <meshStandardMaterial color="#c8c2b8" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.68, 0]} receiveShadow>
                <boxGeometry args={[8.5, 0.08, 10.0]} />
                <meshStandardMaterial color="#31422e" roughness={0.94} />
              </mesh>
              {[-2.4, 0, 2.4].map((sx) =>
                [-3.2, 0, 3.2].map((sz) => (
                  <mesh
                    key={`${sx}-${sz}`}
                    position={[sx, 0.96, sz]}
                    scale={[1.15, 0.72 + ((sx + sz) % 2 === 0 ? 0.14 : 0), 1.08]}
                    material={sx === 0 ? shrubMaterials.sA : shrubMaterials.sB}
                  >
                    <icosahedronGeometry args={[0.78, 1]} />
                  </mesh>
                ))
              )}
            </group>
          ))}
        </group>
      ))}

      {/* Central Grand Pedestrian Arrival Walkway */}
      <mesh position={[0, 0.26, 30]} receiveShadow>
        <boxGeometry args={[14.5, 0.06, 18.5]} />
        <meshStandardMaterial color="#515966" roughness={0.48} metalness={0.22} />
      </mesh>

      {/* Instanced Security Bollards */}
      <instancedMesh ref={bollardPostRef} args={[undefined, undefined, bollardData.length]}>
        <cylinderGeometry args={[0.14, 0.16, 0.96, 10]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.24} />
      </instancedMesh>
      <instancedMesh ref={bollardGlowRef} args={[undefined, undefined, bollardData.length]}>
        <cylinderGeometry args={[0.15, 0.15, 0.07, 10]} />
        <meshBasicMaterial color="#ffe8c2" />
      </instancedMesh>

      {/* Real Polyfork Beaux-Arts Bronze Forecourt Sculptures flanking the grand arrival walkway */}
      <GlbProp url="/models/interior/sculpture.glb" position={[-9.5, 0.24, 34.5]} scale={4.2} />
      <GlbProp url="/models/interior/sculpture.glb" position={[9.5, 0.24, 34.5]} rotation={[0, Math.PI, 0]} scale={4.2} />

      {/* Real Polyfork Park Benches & Classic NYC Globe Lamps along the promenade */}
      <GlbProp url="/models/city/park-bench.glb" position={[-10.4, 0.24, 28]} rotation={[0, Math.PI / 2, 0]} scale={2.8} />
      <GlbProp url="/models/city/park-bench.glb" position={[10.4, 0.24, 28]} rotation={[0, -Math.PI / 2, 0]} scale={2.8} />
      <GlbProp url="/models/city/globe-lamp.glb" position={[-13.5, 0.24, 36.2]} scale={4.8} />
      <GlbProp url="/models/city/globe-lamp.glb" position={[13.5, 0.24, 36.2]} scale={4.8} />
      <GlbProp url="/models/city/globe-lamp.glb" position={[-33.0, 0.24, 24.0]} scale={4.8} />
      <GlbProp url="/models/city/globe-lamp.glb" position={[33.0, 0.24, 24.0]} scale={4.8} />

      {/* Real Polyfork Broad Canopy Shade Trees softening the granite plaza corners */}
      <GlbProp url="/models/city/shade-tree.glb" position={[-39, 0.68, 18]} scale={7.8} />
      <GlbProp url="/models/city/shade-tree.glb" position={[39, 0.68, 18]} rotation={[0, 1.4, 0]} scale={7.8} />
      <GlbProp url="/models/city/shade-tree.glb" position={[-39, 0.68, -18]} rotation={[0, 2.5, 0]} scale={8.2} />
      <GlbProp url="/models/city/shade-tree.glb" position={[39, 0.68, -18]} rotation={[0, 0.7, 0]} scale={8.2} />

      {/* Real Polyfork Bethesda Terrace & Fountain centerpiece in the Front Pocket Park [0, 60] */}
      <GlbProp url="/models/city/bethesda-fountain.glb" position={[0, 0.34, 60]} rotation={[0, 0, 0]} scale={18.5} />

      {/* Hidden dummy refs kept zero-cost to keep instanced layout clean */}
      <instancedMesh ref={benchSeatRef} args={[undefined, undefined, benchData.length]} visible={false}>
        <boxGeometry args={[0.1, 0.1, 0.1]} />
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={benchBaseRef} args={[undefined, undefined, benchData.length]} visible={false}>
        <boxGeometry args={[0.1, 0.1, 0.1]} />
        <meshBasicMaterial />
      </instancedMesh>

      {/* Instanced Bryant Park-style Pocket Parks & Esplanade Blocks */}
      {parkCenters.length > 0 && (
        <group name="Zone_C_PocketParks_Batched">
          <instancedMesh ref={parkLawnRef} args={[undefined, undefined, parkCenters.length]} receiveShadow>
            <boxGeometry args={[MANHATTAN_GRID.blockW - 4.2, 0.08, MANHATTAN_GRID.blockD - 4.2]} />
            <meshStandardMaterial color="#385e33" roughness={0.92} />
          </instancedMesh>
          <instancedMesh ref={parkPathXRef} args={[undefined, undefined, parkCenters.length]}>
            <boxGeometry args={[MANHATTAN_GRID.blockW - 3.6, 0.032, 2.2]} />
            <meshStandardMaterial color="#a69e90" roughness={0.85} polygonOffset polygonOffsetFactor={-1} />
          </instancedMesh>
          <instancedMesh ref={parkPathZRef} args={[undefined, undefined, parkCenters.length]}>
            <boxGeometry args={[2.2, 0.032, MANHATTAN_GRID.blockD - 3.6]} />
            <meshStandardMaterial color="#a69e90" roughness={0.85} polygonOffset polygonOffsetFactor={-2} />
          </instancedMesh>
          <instancedMesh ref={parkFountainRimRef} args={[undefined, undefined, parkCenters.length]}>
            <cylinderGeometry args={[2.1, 2.3, 0.44, 16]} />
            <meshStandardMaterial color="#9e988f" roughness={0.72} />
          </instancedMesh>
          <instancedMesh ref={parkFountainWaterRef} args={[undefined, undefined, parkCenters.length]}>
            <circleGeometry args={[1.75, 16]} />
            <meshStandardMaterial color="#1f4c6b" roughness={0.08} metalness={0.72} envMapIntensity={1.6} />
          </instancedMesh>
        </group>
      )}
    </group>
  );
}
