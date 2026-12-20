import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createPlazaGraniteTextures } from '../../utils/realWorldTextures';
import { MANHATTAN_GRID } from '../../utils/cityGenerator';

/**
 * Grounded Central Midtown Superblock Plaza + batched Bryant Park-style pocket parks.
 * Uses instanced meshes for all repeating planters, bollards, benches, and parks (~10 draws total).
 */
export function ManhattanPlaza({ parkCenters }: { parkCenters: Array<[number, number]> }) {
  const plazaTex = useMemo(() => createPlazaGraniteTextures(16, 12), []);
  useEffect(() => () => plazaTex.dispose(), [plazaTex]);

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

        dummy.position.set(cx, 0.35, cz);
        dummy.updateMatrix();
        parkPathXRef.current.setMatrixAt(i, dummy.matrix);
        parkPathZRef.current.setMatrixAt(i, dummy.matrix);

        dummy.position.set(cx, 0.54, cz);
        dummy.updateMatrix();
        parkFountainRimRef.current.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.position.set(cx, 0.77, cz);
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
          bumpMap={plazaTex.bumpMap}
          bumpScale={0.03}
          roughness={0.62}
          metalness={0.18}
        />
      </mesh>
      <mesh position={[0, 0.11, 0]} receiveShadow>
        <boxGeometry args={[superW + 0.55, 0.22, superD + 0.55]} />
        <meshStandardMaterial color="#8c8e91" roughness={0.78} />
      </mesh>

      {/* Twin Architectural Reflecting Pools */}
      {[-19.5, 19.5].map((px) => (
        <group key={px} position={[px, 0.24, 29]}>
          <mesh position={[0, 0.18, 0]} receiveShadow>
            <boxGeometry args={[17.5, 0.36, 11.5]} />
            <meshStandardMaterial color="#585f6b" roughness={0.58} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.37, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[16.1, 10.1]} />
            <meshStandardMaterial color="#14324a" metalness={0.85} roughness={0.06} envMapIntensity={1.9} />
          </mesh>
        </group>
      ))}

      {/* Limestone Side Planter Beds */}
      {[-39, 39].map((px) => (
        <group key={`planter-${px}`}>
          {[-18, 0, 18].map((pz) => (
            <group key={pz} position={[px, 0.24, pz]}>
              <mesh position={[0, 0.32, 0]} receiveShadow>
                <boxGeometry args={[9.5, 0.64, 11.0]} />
                <meshStandardMaterial color="#9e9990" roughness={0.74} />
              </mesh>
              <mesh position={[0, 0.68, 0]} receiveShadow>
                <boxGeometry args={[8.5, 0.12, 10.0]} />
                <meshStandardMaterial color="#2f4d2e" roughness={0.92} />
              </mesh>
              <mesh position={[-2.2, 0.92, 0]}>
                <boxGeometry args={[1.6, 0.45, 7.6]} />
                <meshStandardMaterial color="#345931" roughness={0.88} />
              </mesh>
              <mesh position={[2.2, 0.92, 0]}>
                <boxGeometry args={[1.6, 0.45, 7.6]} />
                <meshStandardMaterial color="#3b6337" roughness={0.88} />
              </mesh>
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

      {/* Instanced Granite & Timber Benches */}
      <instancedMesh ref={benchSeatRef} args={[undefined, undefined, benchData.length]}>
        <boxGeometry args={[0.72, 0.44, 3.2]} />
        <meshStandardMaterial color="#6e4f34" roughness={0.62} />
      </instancedMesh>
      <instancedMesh ref={benchBaseRef} args={[undefined, undefined, benchData.length]}>
        <boxGeometry args={[0.56, 0.2, 2.8]} />
        <meshStandardMaterial color="#3c434f" metalness={0.75} roughness={0.35} />
      </instancedMesh>

      {/* Instanced Bryant Park-style Pocket Parks & Esplanade Blocks */}
      {parkCenters.length > 0 && (
        <group name="Zone_C_PocketParks_Batched">
          <instancedMesh ref={parkLawnRef} args={[undefined, undefined, parkCenters.length]} receiveShadow>
            <boxGeometry args={[MANHATTAN_GRID.blockW - 4.2, 0.08, MANHATTAN_GRID.blockD - 4.2]} />
            <meshStandardMaterial color="#385e33" roughness={0.92} />
          </instancedMesh>
          <instancedMesh ref={parkPathXRef} args={[undefined, undefined, parkCenters.length]}>
            <boxGeometry args={[MANHATTAN_GRID.blockW - 3.6, 0.03, 2.2]} />
            <meshStandardMaterial color="#a69e90" roughness={0.85} />
          </instancedMesh>
          <instancedMesh ref={parkPathZRef} args={[undefined, undefined, parkCenters.length]}>
            <boxGeometry args={[2.2, 0.03, MANHATTAN_GRID.blockD - 3.6]} />
            <meshStandardMaterial color="#a69e90" roughness={0.85} />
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
