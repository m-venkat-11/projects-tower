import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Generates an authentic One WTC square-to-rotated-square glass antiprism geometry
 * with 8 triangular chamfered curtain-wall faces catching distinct sky reflections.
 */
function createAntiprismTowerGeometry(bottomHalf: number, topHalf: number, height: number): THREE.BufferGeometry {
  const b = bottomHalf;
  const t = topHalf;
  const h = height;

  const b0 = new THREE.Vector3(-b, 0, b);
  const b1 = new THREE.Vector3(b, 0, b);
  const b2 = new THREE.Vector3(b, 0, -b);
  const b3 = new THREE.Vector3(-b, 0, -b);

  const t0 = new THREE.Vector3(0, h, t * Math.SQRT2);
  const t1 = new THREE.Vector3(t * Math.SQRT2, h, 0);
  const t2 = new THREE.Vector3(0, h, -t * Math.SQRT2);
  const t3 = new THREE.Vector3(-t * Math.SQRT2, h, 0);

  const verts: number[] = [];
  const uvs: number[] = [];

  const pushTri = (a: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3) => {
    verts.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    uvs.push(0, 0, 1, 0, 0.5, 1);
  };

  pushTri(b0, b1, t0);
  pushTri(b1, t1, t0);
  pushTri(b1, b2, t1);
  pushTri(b2, t2, t1);
  pushTri(b2, b3, t2);
  pushTri(b3, t3, t2);
  pushTri(b3, b0, t3);
  pushTri(b0, t0, t3);
  pushTri(t0, t1, t2);
  pushTri(t0, t2, t3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

export function MidtownEmpireLandmark({
  material,
  emissiveMult,
}: {
  material: THREE.MeshStandardMaterial;
  emissiveMult: number;
}) {
  return (
    <group position={[-114, 0.24, -90]} name="Landmark_EmpireInspired">
      {/* Ground-to-Mid Podium */}
      <mesh position={[0, 7.5, 0]} scale={[21.5, 15, 16.0]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      {/* First Art Deco Setback */}
      <mesh position={[0, 22, 0]} scale={[19, 18, 14]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      {/* Main Limestone Shaft */}
      <mesh position={[0, 52, 0]} scale={[13.8, 46, 10.6]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      {/* Flanking Art Deco Pier Buttresses */}
      {[-6.2, 6.2].map((x) => (
        <mesh key={x} position={[x, 42, 0]} scale={[2.6, 40, 8.2]} material={material} castShadow>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      ))}
      {/* Upper Setback & 86th-Floor Observatory Collar */}
      <mesh position={[0, 81, 0]} scale={[9.8, 14, 8.2]} material={material} castShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, 89.2, 0]} castShadow>
        <cylinderGeometry args={[3.5, 4.1, 3.8, 16]} />
        <meshStandardMaterial color="#b4afa4" roughness={0.5} metalness={0.35} />
      </mesh>
      {/* Sculpted Ribbed Mooring Mast Drum with Architectural Steel Fins (no solid white shade look!) */}
      <mesh position={[0, 95, 0]}>
        <cylinderGeometry args={[2.5, 3.2, 7.8, 16]} />
        <meshStandardMaterial
          color="#9aa5b5"
          metalness={0.86}
          roughness={0.22}
          emissive="#ffdca8"
          emissiveIntensity={0.22 * emissiveMult}
        />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 2.88, 95, Math.sin(a) * 2.88]} rotation={[0, -a, 0]}>
            <boxGeometry args={[0.36, 7.9, 0.24]} />
            <meshStandardMaterial color="#586375" metalness={0.88} roughness={0.26} />
          </mesh>
        );
      })}
      {/* Crown Collar Lights */}
      <mesh position={[0, 91.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.45, 0.14, 6, 20]} />
        <meshStandardMaterial color="#ffe4b8" emissive="#ffd18a" emissiveIntensity={0.55 * emissiveMult + 0.15} />
      </mesh>
      <mesh position={[0, 99.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.45, 0.12, 6, 18]} />
        <meshStandardMaterial color="#ffe4b8" emissive="#ffd18a" emissiveIntensity={0.55 * emissiveMult + 0.15} />
      </mesh>
      <mesh position={[0, 109, 0]}>
        <cylinderGeometry args={[0.18, 1.05, 22, 12]} />
        <meshStandardMaterial color="#d8e0ec" metalness={0.92} roughness={0.18} />
      </mesh>
      <mesh position={[0, 120.2, 0]}>
        <sphereGeometry args={[0.38, 8, 8]} />
        <meshBasicMaterial color="#ff9966" toneMapped={false} />
      </mesh>
    </group>
  );
}

export function MidtownChryslerLandmark({
  material,
  emissiveMult,
}: {
  material: THREE.MeshStandardMaterial;
  emissiveMult: number;
}) {
  return (
    <group position={[38, 0.24, -120]} name="Landmark_ChryslerInspired">
      <mesh position={[0, 14, 0]} scale={[20.5, 28, 15.2]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, 44, 0]} scale={[15.5, 36, 13.8]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, 66, 0]} scale={[12.8, 12, 12.6]} material={material} castShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((tier) => {
        const radiusBottom = 6.2 - tier * 0.85;
        const radiusTop = 5.4 - tier * 0.82;
        const tierY = 73.2 + tier * 3.1;
        const arcCount = 10 - Math.min(4, Math.floor(tier / 2) * 2);
        return (
          <group key={tier} position={[0, tierY, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[radiusTop, radiusBottom, 3.2, 24]} />
              <meshStandardMaterial color="#b4becb" metalness={0.86} roughness={0.28} envMapIntensity={1.15} />
            </mesh>
            {Array.from({ length: arcCount }).map((_, wi) => {
              const a = (wi / arcCount) * Math.PI * 2;
              return (
                <mesh
                  key={wi}
                  position={[Math.cos(a) * (radiusBottom - 0.35), 0.1, Math.sin(a) * (radiusBottom - 0.35)]}
                  rotation={[0, -a + Math.PI / 2, 0]}
                >
                  <boxGeometry args={[0.72 - tier * 0.08, 1.3, 0.18]} />
                  <meshBasicMaterial color={emissiveMult > 0.3 ? '#fff0cf' : '#bcd6f0'} />
                </mesh>
              );
            })}
          </group>
        );
      })}
      <mesh position={[0, 100.5, 0]}>
        <coneGeometry args={[0.92, 21, 12]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
      </mesh>
    </group>
  );
}

export function MidtownCorporateOctagon({ material }: { material: THREE.MeshStandardMaterial }) {
  return (
    <group position={[0, 0.24, -90]} name="Landmark_MidtownCorporate">
      <mesh position={[0, 5, 0]} scale={[21, 10, 15]} material={material} castShadow receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
      </mesh>
      <mesh position={[0, 34, 0]} rotation={[0, Math.PI / 8, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[8.8, 9.2, 48, 8]} />
        <primitive object={material} attach="material" />
      </mesh>
      <mesh position={[0, 59.5, 0]}>
        <cylinderGeometry args={[7.0, 7.6, 3.2, 8]} />
        <meshStandardMaterial color="#2f3847" metalness={0.78} roughness={0.34} />
      </mesh>
    </group>
  );
}

export function DistantOneWTC() {
  const antiprismGeo = useMemo(() => createAntiprismTowerGeometry(9.6, 7.2, 84), []);
  useEffect(() => () => antiprismGeo.dispose(), [antiprismGeo]);

  return (
    <group position={[152, 0.24, -270]} name="Landmark_OneWTCInspired">
      <mesh position={[0, 9.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[19.2, 19, 19.2]} />
        <meshStandardMaterial color="#3c4c63" metalness={0.82} roughness={0.22} />
      </mesh>
      <mesh geometry={antiprismGeo} position={[0, 19, 0]} castShadow>
        <meshStandardMaterial color="#5892c2" metalness={0.86} roughness={0.1} envMapIntensity={2.0} />
      </mesh>
      <mesh position={[0, 105, 0]}>
        <cylinderGeometry args={[6.2, 7.0, 4.2, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, 118, 0]}>
        <cylinderGeometry args={[0.2, 0.9, 24, 10]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
      </mesh>
      <mesh position={[0, 130.3, 0]}>
        <sphereGeometry args={[0.42, 8, 8]} />
        <meshBasicMaterial color="#ff5566" toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * Merged-geometry Suspension Bridge (4 draw calls instead of ~70!).
 */
export function SuspensionBridge({
  position,
  rotationY,
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  const { stoneGeo, steelGeo, lampGeo } = useMemo(() => {
    const stoneParts: THREE.BufferGeometry[] = [];
    const steelParts: THREE.BufferGeometry[] = [];
    const lampParts: THREE.BufferGeometry[] = [];

    const pushMoved = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z: number) => {
      g.translate(x, y, z);
      arr.push(g);
    };

    // Roadway deck + side steel guardrails
    pushMoved(steelParts, new THREE.BoxGeometry(230, 1.8, 12.6), 0, 10, 0);
    for (const rz of [-6.2, 6.2]) {
      pushMoved(steelParts, new THREE.BoxGeometry(230, 1.1, 0.35), 0, 11.4, rz);
    }

    // Twin Gothic stone arch suspension towers
    for (const x of [-56, 56]) {
      for (const pz of [-5.6, 0, 5.6]) {
        pushMoved(stoneParts, new THREE.BoxGeometry(4.2, 46, pz === 0 ? 1.8 : 2.6), x, 22, pz);
      }
      pushMoved(stoneParts, new THREE.BoxGeometry(4.6, 3.2, 14.5), x, 10.5, 0);
      pushMoved(stoneParts, new THREE.BoxGeometry(4.8, 5.2, 14.6), x, 41, 0);
      pushMoved(stoneParts, new THREE.BoxGeometry(5.2, 1.6, 15.2), x, 45.2, 0);
    }

    // Main parabolic cables & vertical suspender cables
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-115, 11, 0),
      new THREE.Vector3(-56, 46, 0),
      new THREE.Vector3(0, 14.5, 0),
      new THREE.Vector3(56, 46, 0),
      new THREE.Vector3(115, 11, 0),
    ]);
    for (const cz of [-5.6, 5.6]) {
      const tube = new THREE.TubeGeometry(curve, 36, 0.42, 6, false);
      pushMoved(steelParts, tube, 0, 0, cz);
      for (let x = -98; x <= 98; x += 10) {
        if (Math.abs(Math.abs(x) - 56) < 4) continue;
        const t = (x + 115) / 230;
        const pt = curve.getPoint(Math.max(0.01, Math.min(0.99, t)));
        const h = Math.max(0.8, pt.y - 10.5);
        pushMoved(steelParts, new THREE.CylinderGeometry(0.07, 0.07, h, 4), x, 10.5 + h / 2, cz);
      }
    }

    // Bridge roadway lamps
    for (const lx of [-90, -45, 0, 45, 90]) {
      pushMoved(lampParts, new THREE.SphereGeometry(0.32, 6, 6), lx, 12.6, 5.8);
    }

    return {
      stoneGeo: mergeGeometries(stoneParts, false),
      steelGeo: mergeGeometries(steelParts, false),
      lampGeo: mergeGeometries(lampParts, false),
    };
  }, []);

  useEffect(() => {
    return () => {
      stoneGeo?.dispose();
      steelGeo?.dispose();
      lampGeo?.dispose();
    };
  }, [lampGeo, steelGeo, stoneGeo]);

  return (
    <group position={position} rotation={[0, rotationY, 0]} name="Zone_D_Bridge">
      {stoneGeo && (
        <mesh geometry={stoneGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#8d8376" roughness={0.82} metalness={0.08} />
        </mesh>
      )}
      {steelGeo && (
        <mesh geometry={steelGeo} receiveShadow>
          <meshStandardMaterial color="#586375" metalness={0.7} roughness={0.34} />
        </mesh>
      )}
      {lampGeo && (
        <mesh geometry={lampGeo}>
          <meshBasicMaterial color="#ffd99e" toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}
