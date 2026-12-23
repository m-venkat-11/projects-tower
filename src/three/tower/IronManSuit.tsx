import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { useWorldStore } from '../../store/useWorldStore';

/**
 * Shared camera pose for inspecting the rooftop Stark Armor Bay eye-level from +X/+Z.
 */
export const ARMOR_BAY_INSPECT_POSE = {
  position: [26.4, 94.4, 6.8] as [number, number, number],
  target: [15.8, 94.1, 0] as [number, number, number],
};

/**
 * High-detail CC-BY-4.0 Iron Man Mark 85 Armor Suit (`/models/hero/ironman-suit.glb` by LLIypuk)
 * calibrated with separate hot-rod crimson clearcoat, rich metallic titanium-gold plates, gunmetal joints,
 * and glowing ice-white Arc Reactor & eyes. Seated flush at verified roof elevation Y = 89.735.
 */
export function IronManSuit() {
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const settings = useWorldStore((s) => s.settings);

  const [suitScene, setSuitScene] = useState<THREE.Group | null>(null);
  const armorMetalsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const emissivePartsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const arcLightRef = useRef<THREE.PointLight>(null!);
  const suitGroupRef = useRef<THREE.Group>(null!);
  const outerBayRef = useRef<THREE.Group>(null!);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/models/hero/ironman-suit.glb',
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        root.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const invH = 1.0 / Math.max(size.y, 0.001);
        root.scale.setScalar(invH);
        root.position.set(-center.x * invH, -box.min.y * invH, -center.z * invH);

        const metals: THREE.MeshStandardMaterial[] = [];
        const emissives: THREE.MeshStandardMaterial[] = [];

        root.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          child.castShadow = true;
          child.receiveShadow = true;
          const origMat = child.material as THREE.MeshStandardMaterial;
          if (!origMat) return;
          const matName = origMat.name || '';

          if (matName === 'Mat.1') {
            // Authentic Hot-Rod Candy Crimson Automotive Clearcoat
            const redArmor = new THREE.MeshPhysicalMaterial({
              name: 'IronMan_Crimson_Clearcoat',
              color: new THREE.Color('#a3131b'),
              metalnessMap: origMat.metalnessMap,
              roughnessMap: origMat.roughnessMap,
              metalness: 0.88,
              roughness: 0.24,
              clearcoat: 1.0,
              clearcoatRoughness: 0.06,
              envMapIntensity: 1.9,
            });
            child.material = redArmor;
            metals.push(redArmor);
          } else if (matName === 'Mat.2') {
            // Saturated Brushed Titanium-Gold Alloy (faceplate, biceps, thighs, ribs)
            const goldArmor = new THREE.MeshPhysicalMaterial({
              name: 'IronMan_Gold_Alloy',
              color: new THREE.Color('#dea028'),
              metalnessMap: origMat.metalnessMap,
              roughnessMap: origMat.roughnessMap,
              metalness: 0.92,
              roughness: 0.21,
              clearcoat: 0.9,
              clearcoatRoughness: 0.07,
              envMapIntensity: 2.05,
            });
            child.material = goldArmor;
            metals.push(goldArmor);
          } else if (matName === 'material') {
            // Gunmetal Mechanical Joints & Ribbing
            const innerFrame = new THREE.MeshStandardMaterial({
              name: 'IronMan_Gunmetal_Frame',
              color: new THREE.Color('#343c47'),
              metalnessMap: origMat.metalnessMap,
              roughnessMap: origMat.roughnessMap,
              metalness: 0.86,
              roughness: 0.34,
              envMapIntensity: 1.35,
            });
            child.material = innerFrame;
            metals.push(innerFrame);
          } else if (matName === 'material_4') {
            // Transparent Arc Reactor Housing Lens
            const lens = new THREE.MeshPhysicalMaterial({
              name: 'IronMan_Reactor_Lens',
              color: new THREE.Color('#d8f4ff'),
              emissive: new THREE.Color('#8be2ff'),
              emissiveIntensity: 0.85,
              transparent: true,
              opacity: 0.42,
              roughness: 0.06,
              metalness: 0.1,
            });
            child.material = lens;
          } else {
            // Glowing Arc Reactor Core, Eye Slits & Palm Repulsors ONLY
            const glow = new THREE.MeshStandardMaterial({
              name: `IronMan_Glow_${matName}`,
              color: new THREE.Color('#eefaff'),
              emissive: new THREE.Color('#a6ebff'),
              emissiveIntensity: 3.4,
              roughness: 0.14,
              metalness: 0.0,
              toneMapped: false,
            });
            child.material = glow;
            emissives.push(glow);
          }
        });

        armorMetalsRef.current = metals;
        emissivePartsRef.current = emissives;
        setSuitScene(root);
      },
      undefined,
      (err) => {
        console.warn('Failed to load /models/hero/ironman-suit.glb:', err);
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const gantryMats = useMemo(() => {
    const gunmetal = new THREE.MeshStandardMaterial({
      color: '#252b35',
      metalness: 0.88,
      roughness: 0.34,
      envMapIntensity: 1.25,
    });
    const bayTitanium = new THREE.MeshStandardMaterial({
      color: '#545b64',
      metalness: 0.8,
      roughness: 0.36,
      envMapIntensity: 1.05,
    });
    const bayFrame = new THREE.MeshStandardMaterial({
      color: '#7e848d',
      metalness: 0.82,
      roughness: 0.28,
      envMapIntensity: 1.15,
    });
    const ledStrip = new THREE.MeshBasicMaterial({
      color: '#eaf5ff',
      toneMapped: false,
    });
    return { gunmetal, bayTitanium, bayFrame, ledStrip };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(gantryMats).forEach((m) => m.dispose());
      armorMetalsRef.current.forEach((m) => m.dispose());
      emissivePartsRef.current.forEach((m) => m.dispose());
    };
  }, [gantryMats]);

  const isNight = settings.timeOfDay === 'twilight';
  useEffect(() => {
    for (const mat of armorMetalsRef.current) {
      mat.envMapIntensity = isNight ? 1.4 : 2.05;
    }
  }, [isNight, suitScene]);

  const targetOffset = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const pulse = 3.1 + Math.sin(t * 2.2) * 0.45;
    for (const mat of emissivePartsRef.current) {
      mat.emissiveIntensity = pulse;
    }
    if (arcLightRef.current) {
      arcLightRef.current.intensity = (isNight ? 24 : 14) + Math.sin(t * 2.2) * 3.0;
    }
    if (suitGroupRef.current) {
      suitGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.012;
    }
    if (outerBayRef.current) {
      if (towerExplodedState === 'expanded') targetOffset.set(15.8 + 22, 89.735 + 52, -4);
      else targetOffset.set(15.8, 89.735, 0);
      outerBayRef.current.position.lerp(targetOffset, Math.min(1, delta * 5));
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return;
    e.stopPropagation();
    useWorldStore.getState().selectFloor(5, false);
    requestCameraTransition(ARMOR_BAY_INSPECT_POSE, 'focus_object');
  };

  return (
    <group
      ref={outerBayRef}
      position={[15.8, 89.735, 0]}
      rotation={[0, Math.PI * 0.32, 0]}
      name="Roof_IronMan_ArmorBay"
      onClick={handleClick}
      onPointerOver={(e) => {
        if (e.pointerType === 'touch') return;
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        setHoveredTarget({
          id: 'iron-man-armor-bay',
          kind: 'component',
          label: 'Stark Armor Bay · Iron Man Suit',
          subtitle: 'Click to inspect close-up',
        });
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        setHoveredTarget(null);
      }}
    >
      {/* Heroic Architectural Gantry Display (suit ~8.3m inside ~9.6m gantry flush on Y=89.735 roof pad) */}
      <group scale={3.85}>
        <group name="ArmorBay_Gantry" position={[0, 0, -0.46]}>
          {/* Heavy Base Plinth Deck sitting cleanly ABOVE roof deck (y=0..0.08 local) */}
          <mesh position={[0, 0.04, 0.44]} receiveShadow castShadow material={gantryMats.bayTitanium}>
            <boxGeometry args={[1.68, 0.08, 1.12]} />
          </mesh>
          <mesh position={[0, 0.082, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.48, 0.024]} />
            <primitive object={gantryMats.ledStrip} attach="material" />
          </mesh>

          {/* Horizontal Brushed-Titanium Armor Slats with Glowing Cool-White Slits */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const sy = 0.2 + idx * 0.215;
            return (
              <group key={idx} position={[0, sy, 0]}>
                <mesh castShadow receiveShadow material={gantryMats.bayTitanium}>
                  <boxGeometry args={[1.42, 0.195, 0.14]} />
                </mesh>
                {[-0.46, 0.46].map((lx) => (
                  <mesh key={lx} position={[lx, -0.1, 0.072]} material={gantryMats.ledStrip}>
                    <boxGeometry args={[0.14, 0.018, 0.012]} />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Central Backlit Vertical Silhouette Track Behind Suit */}
          <mesh position={[0, 1.24, 0.06]} material={gantryMats.ledStrip}>
            <boxGeometry args={[0.26, 2.32, 0.014]} />
          </mesh>
          {Array.from({ length: 9 }).map((_, idx) => (
            <mesh key={`rung-${idx}`} position={[0, 0.24 + idx * 0.24, 0.072]} material={gantryMats.gunmetal}>
              <boxGeometry args={[0.3, 0.042, 0.032]} />
            </mesh>
          ))}

          {/* Left & Right Framing Titanium Pillars */}
          {[-0.78, 0.78].map((px) => (
            <group key={px} position={[px, 1.24, 0.18]}>
              <mesh castShadow receiveShadow material={gantryMats.bayFrame}>
                <boxGeometry args={[0.18, 2.48, 0.48]} />
              </mesh>
              <mesh position={[px > 0 ? -0.095 : 0.095, 0, 0.14]} material={gantryMats.ledStrip}>
                <boxGeometry args={[0.018, 2.32, 0.05]} />
              </mesh>
            </group>
          ))}

          {/* Overhead Gantry Cap Hood */}
          <mesh position={[0, 2.48, 0.22]} castShadow material={gantryMats.bayFrame}>
            <boxGeometry args={[1.76, 0.14, 0.62]} />
          </mesh>
          <mesh position={[0, 2.4, 0.36]} material={gantryMats.ledStrip}>
            <boxGeometry args={[1.28, 0.02, 0.12]} />
          </mesh>

          {/* Hydraulic Boot Locking Clamps Grounded on Deck Top y=0.08 */}
          {[-0.17, 0.17].map((fx) => (
            <group key={`clamp-${fx}`} position={[fx, 0.085, 0.45]}>
              <mesh position={[-0.075, 0.03, 0]} material={gantryMats.bayFrame}>
                <boxGeometry args={[0.045, 0.06, 0.26]} />
              </mesh>
              <mesh position={[0.075, 0.03, 0]} material={gantryMats.bayFrame}>
                <boxGeometry args={[0.045, 0.06, 0.26]} />
              </mesh>
              <mesh position={[0, 0.03, -0.13]} material={gantryMats.gunmetal}>
                <boxGeometry args={[0.18, 0.06, 0.045]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* FULL STANDING MARK 85 PBR SUIT SEATED FLUSH ON PLINTH TOP y=0.08 */}
        {suitScene && (
          <group ref={suitGroupRef} position={[0, 0.08, -0.02]} scale={2.16} name="IronMan_Mark85_Suit">
            <primitive object={suitScene} />
          </group>
        )}

        {/* Balanced Studio Rim & Key Spotlights Showing Full Crimson/Gold Legs, Chest & Face */}
        <pointLight
          position={[0.7, 2.1, 1.8]}
          color="#fff4e3"
          intensity={isNight ? 54 : 36}
          distance={26}
          decay={1.7}
        />
        <pointLight
          ref={arcLightRef}
          position={[0, 1.45, 0.55]}
          color="#bfefff"
          intensity={isNight ? 24 : 14}
          distance={12}
          decay={2}
        />
        <pointLight
          position={[-0.75, 0.9, 1.2]}
          color="#ffe3be"
          intensity={isNight ? 32 : 20}
          distance={20}
          decay={1.8}
        />
      </group>
    </group>
  );
}
