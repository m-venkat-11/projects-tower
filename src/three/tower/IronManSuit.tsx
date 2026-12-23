import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { useWorldStore } from '../../store/useWorldStore';

/**
 * Movie-accurate high-detail PBR Iron Man Armored Suit loaded from `/models/hero/ironman-suit.glb`
 * (Grant Riley — CC-BY-NC-4.0, Meshopt-compressed + 1024px baseColor/metallicRoughness/normal/emissive maps),
 * mounted inside the horizontal-slatted brushed-titanium Stark Hall-of-Armor bay gantry flush on the
 * open upper cantilever roof deck at Y = 87.80.
 */
export function IronManSuit() {
  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const settings = useWorldStore((s) => s.settings);

  const [suitScene, setSuitScene] = useState<THREE.Group | null>(null);
  const suitMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const arcLightRef = useRef<THREE.PointLight>(null!);
  const suitGroupRef = useRef<THREE.Group>(null!);
  const outerBayRef = useRef<THREE.Group>(null!);

  // Load Meshopt-compressed PBR Iron Man GLB once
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

        // Normalize cleanly using true Box3 bounds so height=1.0, minY=0, centered XZ
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const invH = 1.0 / Math.max(size.y, 0.001);
        root.scale.setScalar(invH);
        root.position.set(-center.x * invH, -box.min.y * invH, -center.z * invH);

        const collectedMats: THREE.MeshStandardMaterial[] = [];
        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.material instanceof THREE.MeshStandardMaterial) {
              const mat = child.material.clone();
              // Lift metallic crimson/gold midtone reflectance & light emissive reactor/eyes cleanly
              mat.color.setRGB(1.42, 1.34, 1.28);
              mat.metalness = 0.82;
              mat.roughness = 0.29;
              mat.envMapIntensity = 2.0;
              mat.emissive.set('#9ce8ff');
              mat.emissiveIntensity = 3.2;
              child.material = mat;
              collectedMats.push(mat);
            }
          }
        });

        suitMatsRef.current = collectedMats;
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

  const materials = useMemo(() => {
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
      Object.values(materials).forEach((m) => m.dispose());
    };
  }, [materials]);

  // Synchronize time-of-day PBR reflection intensity so armor gleams at Sunset, Day & Night
  const isNight = settings.timeOfDay === 'twilight';
  useEffect(() => {
    for (const mat of suitMatsRef.current) {
      mat.envMapIntensity = isNight ? 1.45 : 2.15;
    }
  }, [isNight, suitScene]);

  // Subtle living Arc Reactor luminescence & explode tracking with Tower_Cantilever_UpperDeck
  const targetOffset = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const pulse = 3.0 + Math.sin(t * 2.1) * 0.45;
    for (const mat of suitMatsRef.current) {
      mat.emissiveIntensity = pulse;
    }
    if (arcLightRef.current) {
      arcLightRef.current.intensity = (isNight ? 28 : 16) + Math.sin(t * 2.1) * 3.5;
    }
    if (suitGroupRef.current) {
      suitGroupRef.current.rotation.y = Math.sin(t * 0.35) * 0.014;
    }
    if (outerBayRef.current) {
      if (towerExplodedState === 'expanded') targetOffset.set(16.8 + 22, 87.8 + 52, -4);
      else targetOffset.set(16.8, 87.8, 0);
      outerBayRef.current.position.lerp(targetOffset, Math.min(1, delta * 5));
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return;
    e.stopPropagation();
    requestCameraTransition(
      {
        position: [29.5, 94.6, 8.1],
        target: [16.8, 93.2, 0],
      },
      'focus_object'
    );
  };

  return (
    <group
      ref={outerBayRef}
      position={[16.8, 87.8, 0]}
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
      {/* Monumental Architectural Showcase Scale (~10.0m Iron Man Suit in 11.7m Titanium Gantry Bay) */}
      <group scale={4.65}>
        {/* STARK HALL-OF-ARMOR HORIZONTAL-SLATTED TITANIUM GANTRY BAY */}
        <group name="ArmorBay_Gantry" position={[0, 0, -0.46]}>
          {/* Heavy Base Plinth Deck flush to Y=0 */}
          <mesh position={[0, 0.04, 0.42]} receiveShadow castShadow material={materials.bayTitanium}>
            <boxGeometry args={[1.68, 0.08, 1.12]} />
          </mesh>
          <mesh position={[0, 0.082, 0.78]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.48, 0.024]} />
            <primitive object={materials.ledStrip} attach="material" />
          </mesh>

          {/* Horizontal Brushed-Titanium Armor Slats with Glowing Cool-White Slits */}
          {Array.from({ length: 11 }).map((_, idx) => {
            const sy = 0.2 + idx * 0.215;
            return (
              <group key={idx} position={[0, sy, 0]}>
                <mesh castShadow receiveShadow material={materials.bayTitanium}>
                  <boxGeometry args={[1.42, 0.195, 0.14]} />
                </mesh>
                {[-0.46, 0.46].map((lx) => (
                  <mesh key={lx} position={[lx, -0.1, 0.072]} material={materials.ledStrip}>
                    <boxGeometry args={[0.14, 0.018, 0.012]} />
                  </mesh>
                ))}
              </group>
            );
          })}

          {/* Central Backlit Vertical Silhouette Track Behind Suit */}
          <mesh position={[0, 1.24, 0.06]} material={materials.ledStrip}>
            <boxGeometry args={[0.26, 2.32, 0.014]} />
          </mesh>
          {Array.from({ length: 9 }).map((_, idx) => (
            <mesh key={`rung-${idx}`} position={[0, 0.24 + idx * 0.24, 0.072]} material={materials.gunmetal}>
              <boxGeometry args={[0.3, 0.042, 0.032]} />
            </mesh>
          ))}

          {/* Left & Right Framing Titanium Pillars with Warm-White Inner Light Edges */}
          {[-0.78, 0.78].map((px) => (
            <group key={px} position={[px, 1.24, 0.18]}>
              <mesh castShadow receiveShadow material={materials.bayFrame}>
                <boxGeometry args={[0.18, 2.48, 0.48]} />
              </mesh>
              <mesh position={[px > 0 ? -0.095 : 0.095, 0, 0.14]} material={materials.ledStrip}>
                <boxGeometry args={[0.018, 2.32, 0.05]} />
              </mesh>
            </group>
          ))}

          {/* Overhead Gantry Cap Hood */}
          <mesh position={[0, 2.48, 0.22]} castShadow material={materials.bayFrame}>
            <boxGeometry args={[1.76, 0.14, 0.62]} />
          </mesh>
          <mesh position={[0, 2.4, 0.36]} material={materials.ledStrip}>
            <boxGeometry args={[1.28, 0.02, 0.12]} />
          </mesh>

          {/* Hydraulic Boot Locking Clamps Anchored Around Suit Feet */}
          {[-0.19, 0.19].map((fx) => (
            <group key={`clamp-${fx}`} position={[fx, 0.09, 0.42]}>
              <mesh position={[-0.08, 0.03, 0]} material={materials.bayFrame}>
                <boxGeometry args={[0.055, 0.06, 0.28]} />
              </mesh>
              <mesh position={[0.08, 0.03, 0]} material={materials.bayFrame}>
                <boxGeometry args={[0.055, 0.06, 0.28]} />
              </mesh>
              <mesh position={[0, 0.03, -0.14]} material={materials.gunmetal}>
                <boxGeometry args={[0.2, 0.06, 0.05]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* REAL GRANT RILEY HIGH-POLY SCULPTED PBR IRON MAN GLB */}
        {suitScene && (
          <group ref={suitGroupRef} position={[0, 0.08, -0.04]} scale={2.16} name="IronMan_RealPBR_Suit">
            <primitive object={suitScene} />
          </group>
        )}

        {/* Dedicated Cinema Rim & Key Spotlights Illuminating Sculpted Crimson-Gold Armor */}
        <pointLight
          position={[0.65, 2.25, 1.55]}
          color="#fff4e3"
          intensity={isNight ? 62 : 42}
          distance={26}
          decay={1.7}
        />
        <pointLight
          ref={arcLightRef}
          position={[0, 1.55, 0.45]}
          color="#bfefff"
          intensity={isNight ? 28 : 16}
          distance={12}
          decay={2}
        />
        <pointLight
          position={[-0.75, 1.7, 0.95]}
          color="#ffe3be"
          intensity={isNight ? 36 : 22}
          distance={20}
          decay={1.8}
        />
      </group>
    </group>
  );
}
