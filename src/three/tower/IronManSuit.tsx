import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { useWorldStore } from '../../store/useWorldStore';

/**
 * Shared eye-level cinematic inspection pose facing straight +Z aligned with the building front.
 */
export const ARMOR_BAY_INSPECT_POSE = {
  position: [16.2, 94.3, 13.8] as [number, number, number],
  target: [16.2, 94.2, -1.5] as [number, number, number],
};

/**
 * High-detail CC-BY-4.0 Iron Man Mark 85 Armor Suit (`/models/hero/ironman-mark85.glb` by LLIypuk)
 * rendered with calibrated GLB PBR materials (`IM_Armor_Red`, `IM_Armor_Gold`, `IM_Armor_Gunmetal`, `IM_Core_Glow`)
 * seated flush inside the horizontal-slatted Stark Hall-of-Armor bay on the upper cantilever roof deck (Y = 89.735).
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
      '/models/hero/ironman-mark85.glb',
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
          const mat = child.material;
          if (!(mat instanceof THREE.MeshStandardMaterial)) return;

          if (mat.name === 'IM_Core_Glow') {
            mat.color.set('#f2fbff');
            mat.emissive.set('#c4f0ff');
            mat.emissiveIntensity = 3.2;
            mat.toneMapped = false;
            emissives.push(mat);
          } else {
            // Preserve authentic Mark III/IV Candy Crimson, Warm 24K Gold & Silver-Titanium finish
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            mat.envMapIntensity = mat.name === 'IM_Armor_Gold' ? 0.85 : 1.05;
            metals.push(mat);
          }
        });

        armorMetalsRef.current = metals;
        emissivePartsRef.current = emissives;
        setSuitScene(root);
      },
      undefined,
      (err) => {
        console.warn('Failed to load /models/hero/ironman-mark85.glb:', err);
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
      color: '#4e555e',
      metalness: 0.78,
      roughness: 0.38,
      envMapIntensity: 1.0,
    });
    const bayFrame = new THREE.MeshStandardMaterial({
      color: '#787e88',
      metalness: 0.82,
      roughness: 0.3,
      envMapIntensity: 1.1,
    });
    const ledStrip = new THREE.MeshBasicMaterial({
      color: '#e6f4ff',
      toneMapped: false,
    });
    return { gunmetal, bayTitanium, bayFrame, ledStrip };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(gantryMats).forEach((m) => m.dispose());
    };
  }, [gantryMats]);

  const isNight = settings.timeOfDay === 'twilight';
  useEffect(() => {
    for (const mat of armorMetalsRef.current) {
      mat.envMapIntensity = isNight ? 0.78 : mat.name === 'IM_Armor_Gold' ? 0.85 : 1.05;
    }
  }, [isNight, suitScene]);

  const targetOffset = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const pulse = 3.0 + Math.sin(t * 2.2) * 0.35;
    for (const mat of emissivePartsRef.current) {
      mat.emissiveIntensity = pulse;
    }
    if (arcLightRef.current) {
      arcLightRef.current.intensity = (isNight ? 12 : 6) + Math.sin(t * 2.2) * 1.5;
    }
    if (suitGroupRef.current) {
      suitGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.012;
    }
    if (outerBayRef.current) {
      if (towerExplodedState === 'expanded') targetOffset.set(16.2 + 22, 89.735 + 52, -1.5 - 4);
      else targetOffset.set(16.2, 89.735, -1.5);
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
      position={[16.2, 89.735, -1.5]}
      rotation={[0, 0, 0]}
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
          <mesh position={[0, 0.04, 0.44]} receiveShadow castShadow material={gantryMats.bayTitanium}>
            <boxGeometry args={[1.68, 0.08, 1.12]} />
          </mesh>
          <mesh position={[0, 0.082, 0.8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.48, 0.024]} />
            <primitive object={gantryMats.ledStrip} attach="material" />
          </mesh>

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

          <mesh position={[0, 1.24, 0.06]} material={gantryMats.ledStrip}>
            <boxGeometry args={[0.26, 2.32, 0.014]} />
          </mesh>
          {Array.from({ length: 9 }).map((_, idx) => (
            <mesh key={`rung-${idx}`} position={[0, 0.24 + idx * 0.24, 0.072]} material={gantryMats.gunmetal}>
              <boxGeometry args={[0.3, 0.042, 0.032]} />
            </mesh>
          ))}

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

          <mesh position={[0, 2.48, 0.22]} castShadow material={gantryMats.bayFrame}>
            <boxGeometry args={[1.76, 0.14, 0.62]} />
          </mesh>
          <mesh position={[0, 2.4, 0.36]} material={gantryMats.ledStrip}>
            <boxGeometry args={[1.28, 0.02, 0.12]} />
          </mesh>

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

        {suitScene && (
          <group ref={suitGroupRef} position={[0, 0.08, -0.02]} scale={2.16} name="IronMan_Mark85_Suit">
            <primitive object={suitScene} />
          </group>
        )}

        {/* Balanced Warm Cinema Key & Rim Lights (reveals deep shadows + metallic bevel contours cleanly!) */}
        <pointLight
          position={[0.85, 2.2, 2.1]}
          color="#fff4e3"
          intensity={isNight ? 20 : 12}
          distance={26}
          decay={1.8}
        />
        <pointLight
          ref={arcLightRef}
          position={[0, 1.45, 0.65]}
          color="#bfefff"
          intensity={isNight ? 14 : 8}
          distance={12}
          decay={2}
        />
        <pointLight
          position={[-0.95, 1.1, 1.4]}
          color="#ffdcb3"
          intensity={isNight ? 12 : 8}
          distance={20}
          decay={1.8}
        />
      </group>
    </group>
  );
}
