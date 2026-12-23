import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { useWorldStore } from '../../store/useWorldStore';

/**
 * Shared eye-level cinematic inspection pose slightly off-axis (+4.5 deg)
 * so both the suit's forward +Z silhouette and 3D armor depth read clearly beneath the top navbar.
 */
export const ARMOR_BAY_INSPECT_POSE = {
  position: [17.4, 94.65, 15.6] as [number, number, number],
  target: [16.2, 94.35, -1.5] as [number, number, number],
};

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c434d';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal aerospace aluminum/titanium grain lines
  for (let y = 0; y < size; y++) {
    const shade = 48 + ((y * 17) % 19) + Math.floor(Math.sin(y * 0.37) * 6);
    ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
    ctx.fillRect(0, y, size, 1);
  }

  // Fine horizontal machining scratches
  for (let i = 0; i < 420; i++) {
    const x = (i * 79) % size;
    const y = (i * 131) % size;
    const len = 36 + ((i * 29) % 120);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.075)';
    ctx.fillRect(x, y, len, 1);
  }

  // Crisp machined panel seams & micro fastener dots
  ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
  ctx.lineWidth = 2;
  [128, 256, 384].forEach((pos) => {
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  });
  ctx.strokeStyle = 'rgba(220, 232, 248, 0.08)';
  ctx.lineWidth = 1;
  [130, 258, 386].forEach((pos) => {
    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createArmoryDeckTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 40, size / 2, size / 2, size * 0.62);
  grad.addColorStop(0, '#2a313b');
  grad.addColorStop(1, '#191e26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle floor grating tile grid + recessed deck borders
  ctx.strokeStyle = 'rgba(10, 14, 18, 0.55)';
  ctx.lineWidth = 2;
  for (let p = 64; p < size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(155, 178, 204, 0.09)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 26, size - 52, size - 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFrostedBacklightTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#182430');
  vGrad.addColorStop(0.22, '#6c92ad');
  vGrad.addColorStop(0.55, '#cce7f7');
  vGrad.addColorStop(0.84, '#92b9d4');
  vGrad.addColorStop(1.0, '#233240');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal subtle vignette falloff at outer shaft sides
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(12, 18, 26, 0.72)');
  hGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(1, 'rgba(12, 18, 26, 0.72)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createArcHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, 'rgba(240, 252, 255, 0.92)');
  grad.addColorStop(0.24, 'rgba(145, 228, 255, 0.42)');
  grad.addColorStop(0.58, 'rgba(65, 178, 240, 0.12)');
  grad.addColorStop(1, 'rgba(20, 90, 160, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-detail CC-BY-4.0 Iron Man Mark 85 Armor Suit (`/models/hero/ironman-mark85.glb?v=3` by LLIypuk)
 * rendered with authentic clearcoated PBR metallic roughness maps and baked vertex crevice AO,
 * seated flush inside an industrial Stark Hall-of-Armor bay on the upper cantilever roof deck (Y = 89.735).
 */
export function IronManSuit() {
  const [suitScene, setSuitScene] = useState<THREE.Group | null>(null);
  const outerBayRef = useRef<THREE.Group>(null!);
  const suitGroupRef = useRef<THREE.Group>(null!);
  const arcLightRef = useRef<THREE.PointLight>(null!);
  const arcHaloRef = useRef<THREE.Sprite>(null!);
  const armorMetalsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const emissivePartsRef = useRef<THREE.MeshStandardMaterial[]>([]);

  const towerExplodedState = useWorldStore((s) => s.towerExplodedState);
  const settings = useWorldStore((s) => s.settings);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/models/hero/ironman-mark85.glb?v=3',
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);

        // Seat soles cleanly at local Y = 0 and X/Z centered
        root.position.set(-center.x, -box.min.y, -center.z);
        root.updateMatrixWorld(true);

        const metals: THREE.MeshStandardMaterial[] = [];
        const emissives: THREE.MeshStandardMaterial[] = [];

        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (!mat) return;

          if (mat.name === 'IM_Core_Glow') {
            mat.color.set('#f4fcff');
            mat.emissive.set('#bceeff');
            mat.emissiveIntensity = 3.2;
            mat.toneMapped = false;
            emissives.push(mat);
          } else {
            // Preserve authentic clearcoat + metallic roughness textures + baked vertex AO
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
            if (mat.name === 'IM_Armor_Gunmetal') {
              // Render inner joint geometry double-sided & low-reflectance stealth charcoal so Crimson & Gold dominate
              mat.side = THREE.DoubleSide;
              mat.envMapIntensity = 0.26;
            } else {
              mat.envMapIntensity = mat.name === 'IM_Armor_Gold' ? 1.52 : 1.48;
            }
            metals.push(mat);
          }
        });

        armorMetalsRef.current = metals;
        emissivePartsRef.current = emissives;
        setSuitScene(root);
      },
      undefined,
      (err) => {
        console.warn('Failed to load /models/hero/ironman-mark85.glb?v=3:', err);
      }
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const bayAssets = useMemo(() => {
    const brushedTex = createBrushedMetalTexture();
    const deckTex = createArmoryDeckTexture();
    const backlightTex = createFrostedBacklightTexture();
    const haloTex = createArcHaloTexture();

    const bulkhead = new THREE.MeshStandardMaterial({
      color: '#191d24',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.48,
      envMapIntensity: 0.85,
    });
    const louverMetal = new THREE.MeshStandardMaterial({
      color: '#343b45',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.01,
      metalness: 0.88,
      roughness: 0.38,
      envMapIntensity: 1.05,
    });
    const structuralFrame = new THREE.MeshStandardMaterial({
      color: '#525b68',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.007,
      metalness: 0.85,
      roughness: 0.32,
      envMapIntensity: 1.15,
    });
    const deckPlate = new THREE.MeshStandardMaterial({
      color: '#6b7785',
      map: deckTex,
      bumpMap: deckTex,
      bumpScale: 0.006,
      metalness: 0.78,
      roughness: 0.36,
      envMapIntensity: 0.95,
    });
    const clampSteel = new THREE.MeshStandardMaterial({
      color: '#232932',
      metalness: 0.9,
      roughness: 0.32,
      envMapIntensity: 1.2,
    });
    const edgeHighlight = new THREE.MeshStandardMaterial({
      color: '#5a636f',
      metalness: 0.85,
      roughness: 0.34,
      envMapIntensity: 0.65,
    });
    const innerUndersuit = new THREE.MeshStandardMaterial({
      color: '#14161b',
      metalness: 0.34,
      roughness: 0.78,
      envMapIntensity: 0.2,
    });
    const frostedShaft = new THREE.MeshStandardMaterial({
      color: '#d9f0ff',
      map: backlightTex,
      emissive: '#9bd2f5',
      emissiveMap: backlightTex,
      emissiveIntensity: 1.25,
      roughness: 0.45,
      metalness: 0.05,
    });
    const coveLed = new THREE.MeshStandardMaterial({
      color: '#d8eeff',
      emissive: '#a8d9ff',
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.1,
    });
    const floorStrip = new THREE.MeshBasicMaterial({
      color: '#bfe6ff',
      toneMapped: false,
    });

    return {
      textures: [brushedTex, deckTex, backlightTex, haloTex],
      haloTex,
      mats: {
        bulkhead,
        louverMetal,
        structuralFrame,
        deckPlate,
        clampSteel,
        edgeHighlight,
        innerUndersuit,
        frostedShaft,
        coveLed,
        floorStrip,
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      bayAssets.textures.forEach((t) => t.dispose());
      Object.values(bayAssets.mats).forEach((m) => m.dispose());
    };
  }, [bayAssets]);

  const isNight = settings.timeOfDay === 'twilight';
  useEffect(() => {
    for (const mat of armorMetalsRef.current) {
      if (mat.name === 'IM_Armor_Gunmetal') {
        mat.envMapIntensity = isNight ? 0.2 : 0.26;
      } else if (isNight) {
        mat.envMapIntensity = mat.name === 'IM_Armor_Gold' ? 1.12 : 1.08;
      } else {
        mat.envMapIntensity = mat.name === 'IM_Armor_Gold' ? 1.52 : 1.48;
      }
    }
  }, [isNight, suitScene]);

  const targetOffset = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const wave = Math.sin(t * 2.2);
    const pulse = 3.15 + wave * 0.4;
    for (const mat of emissivePartsRef.current) {
      mat.emissiveIntensity = pulse;
    }
    if (arcLightRef.current) {
      arcLightRef.current.intensity = (isNight ? 9.5 : 5.2) + wave * 1.1;
    }
    if (arcHaloRef.current) {
      const s = 0.088 + wave * 0.008;
      arcHaloRef.current.scale.set(s, s, 1);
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
          label: 'Stark Armor Bay · Iron Man Mark 85',
          subtitle: 'Click to inspect close-up',
        });
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        setHoveredTarget(null);
      }}
    >
      {/* Heroic Stark Hall-of-Armor Alcove (seated flush on Y = 89.735 deck) */}
      <group scale={3.85}>
        <group name="ArmorBay_Gantry" position={[0, 0, -0.46]}>
          {/* Solid Machined Deck Pedestal + Chamfered Trim + Hairline Edge Strip */}
          <mesh position={[0, 0.04, 0.44]} receiveShadow castShadow material={bayAssets.mats.deckPlate}>
            <boxGeometry args={[1.72, 0.08, 1.16]} />
          </mesh>
          <mesh position={[0, 0.075, 1.015]} material={bayAssets.mats.clampSteel}>
            <boxGeometry args={[1.72, 0.018, 0.035]} />
          </mesh>
          <mesh position={[0, 0.082, 0.86]} rotation={[-Math.PI / 2, 0, 0]} material={bayAssets.mats.floorStrip}>
            <planeGeometry args={[1.44, 0.01]} />
          </mesh>

          {/* Sealed Solid Dark Titanium Rear Bulkhead & Enclosed Alcove Side Walls (zero top-down gaps) */}
          <mesh position={[0, 1.27, -0.028]} receiveShadow material={bayAssets.mats.bulkhead}>
            <boxGeometry args={[1.68, 2.52, 0.08]} />
          </mesh>

          {/* Overlapping Industrial Louver Banks anchored directly into bulkhead (zero slit see-through from top) */}
          {Array.from({ length: 16 }).map((_, idx) => {
            const sy = 0.22 + idx * 0.14;
            const isAboveBacklight = sy > 1.66;
            if (isAboveBacklight) {
              return (
                <group key={`top-louver-${idx}`} position={[0, sy, 0.015]}>
                  <mesh castShadow receiveShadow rotation={[-0.18, 0, 0]} material={bayAssets.mats.louverMetal}>
                    <boxGeometry args={[1.38, 0.145, 0.085]} />
                  </mesh>
                  <mesh position={[0, -0.062, 0.044]} material={bayAssets.mats.edgeHighlight}>
                    <boxGeometry args={[1.36, 0.007, 0.01]} />
                  </mesh>
                </group>
              );
            }
            return (
              <group key={`side-louver-${idx}`} position={[0, sy, 0.018]}>
                {[-0.45, 0.45].map((lx) => (
                  <group key={lx} position={[lx, 0, 0]}>
                    <mesh castShadow receiveShadow rotation={[-0.18, 0, 0]} material={bayAssets.mats.louverMetal}>
                      <boxGeometry args={[0.48, 0.145, 0.085]} />
                    </mesh>
                    <mesh position={[lx < 0 ? 0.16 : -0.16, -0.062, 0.044]} material={bayAssets.mats.edgeHighlight}>
                      <boxGeometry args={[0.14, 0.007, 0.01]} />
                    </mesh>
                  </group>
                ))}
              </group>
            );
          })}

          {/* Central Recessed Frosted Backlight Shaft capped cleanly below collar level (y = 0.16..1.62) */}
          <mesh position={[0, 0.89, -0.004]} material={bayAssets.mats.frostedShaft}>
            <planeGeometry args={[0.42, 1.44]} />
          </mesh>
          <mesh position={[0, 1.63, 0.028]} castShadow receiveShadow material={bayAssets.mats.clampSteel}>
            <boxGeometry args={[0.48, 0.06, 0.14]} />
          </mesh>
          {/* Steel Cross-Rungs & Angled Mid-Torso Armor Cheeks inside Central Recess */}
          {Array.from({ length: 7 }).map((_, idx) => (
            <mesh key={`rung-${idx}`} position={[0, 0.28 + idx * 0.21, 0.018]} material={bayAssets.mats.clampSteel}>
              <boxGeometry args={[0.44, 0.026, 0.032]} />
            </mesh>
          ))}
          {[-0.22, 0.22].map((cx) => (
            <mesh
              key={`cheek-${cx}`}
              position={[cx, 0.92, 0.048]}
              rotation={[0, cx < 0 ? 0.35 : -0.35, 0]}
              castShadow
              receiveShadow
              material={bayAssets.mats.structuralFrame}
            >
              <boxGeometry args={[0.075, 0.86, 0.065]} />
            </mesh>
          ))}

          {/* Chamfered Multi-Step Outer Alcove Pillars + Lower Wing Gussets + Recessed Cove Light Channels */}
          {[-0.78, 0.78].map((px) => (
            <group key={px} position={[px, 1.26, 0.18]}>
              <mesh castShadow receiveShadow material={bayAssets.mats.clampSteel}>
                <boxGeometry args={[0.2, 2.52, 0.54]} />
              </mesh>
              <mesh position={[px > 0 ? -0.08 : 0.08, 0, 0.11]} castShadow material={bayAssets.mats.structuralFrame}>
                <boxGeometry args={[0.08, 2.46, 0.34]} />
              </mesh>
              {/* Side wing buttress tying pillar cleanly down to pedestal deck (eliminates open side void) */}
              <mesh position={[0, -1.04, 0.38]} receiveShadow castShadow material={bayAssets.mats.clampSteel}>
                <boxGeometry args={[0.16, 0.44, 0.44]} />
              </mesh>
              <mesh position={[px > 0 ? -0.105 : 0.105, 0, 0.15]} material={bayAssets.mats.coveLed}>
                <boxGeometry args={[0.016, 2.28, 0.08]} />
              </mesh>
            </group>
          ))}

          {/* Full-Depth Sealed Overhead Canopy Roof & Soffit extending cleanly back past rear bulkhead */}
          <mesh position={[0, 2.53, 0.21]} castShadow receiveShadow material={bayAssets.mats.clampSteel}>
            <boxGeometry args={[1.78, 0.12, 0.66]} />
          </mesh>
          <mesh position={[0, 2.45, 0.2]} castShadow material={bayAssets.mats.structuralFrame}>
            <boxGeometry args={[1.5, 0.06, 0.64]} />
          </mesh>
          <mesh position={[0, 2.415, 0.34]} material={bayAssets.mats.coveLed}>
            <boxGeometry args={[1.18, 0.016, 0.08]} />
          </mesh>

          {/* Tight Machined Hydraulic Boot Clamps matching measured Mark 85 soles (X = ±0.160) */}
          {[-0.16, 0.16].map((fx) => (
            <group key={`clamp-${fx}`} position={[fx, 0.082, 0.44]}>
              <mesh position={[0, 0.008, 0]} receiveShadow material={bayAssets.mats.clampSteel}>
                <boxGeometry args={[0.21, 0.016, 0.32]} />
              </mesh>
              <mesh position={[-0.095, 0.036, 0]} castShadow material={bayAssets.mats.structuralFrame}>
                <boxGeometry args={[0.032, 0.056, 0.26]} />
              </mesh>
              <mesh position={[0.095, 0.036, 0]} castShadow material={bayAssets.mats.structuralFrame}>
                <boxGeometry args={[0.032, 0.056, 0.26]} />
              </mesh>
              <mesh position={[0, 0.036, -0.14]} material={bayAssets.mats.edgeHighlight}>
                <boxGeometry args={[0.22, 0.052, 0.032]} />
              </mesh>
            </group>
          ))}
        </group>

        {suitScene && (
          <group ref={suitGroupRef} position={[0, 0.08, -0.02]} scale={2.16} name="IronMan_Mark85_Suit">
            <primitive object={suitScene} />
            {/* Sealed Dark Carbon-Titanium Inner Endoskeleton Core (eliminates top-down hollow openings) */}
            <group name="Armor_Inner_Endoskeleton">
              <mesh position={[0, 0.85, -0.004]} material={bayAssets.mats.innerUndersuit}>
                <cylinderGeometry args={[0.032, 0.044, 0.088, 20]} />
              </mesh>
              <mesh position={[0, 0.812, -0.022]} scale={[0.076, 0.034, 0.042]} material={bayAssets.mats.innerUndersuit}>
                <sphereGeometry args={[1, 20, 16]} />
              </mesh>
              <mesh position={[0, 0.715, -0.008]} scale={[0.08, 0.095, 0.056]} material={bayAssets.mats.innerUndersuit}>
                <sphereGeometry args={[1, 20, 16]} />
              </mesh>
              <mesh position={[-0.112, 0.784, -0.024]} scale={[0.032, 0.03, 0.03]} material={bayAssets.mats.innerUndersuit}>
                <sphereGeometry args={[1, 16, 12]} />
              </mesh>
              <mesh position={[0.112, 0.784, -0.024]} scale={[0.032, 0.03, 0.03]} material={bayAssets.mats.innerUndersuit}>
                <sphereGeometry args={[1, 16, 12]} />
              </mesh>
            </group>
            {/* Optical Radial Lens Halo centered directly at Mark 85 Chest Arc Reactor */}
            <sprite ref={arcHaloRef} position={[0.0019, 0.7548, 0.096]} scale={[0.088, 0.088, 1]}>
              <spriteMaterial
                map={bayAssets.haloTex}
                transparent
                opacity={0.78}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </sprite>
          </group>
        )}

        {/* Overhead Sculpting Key + Cool Rear Silhouette Diffuser Rim + Reactor Chest Accent */}
        <pointLight
          position={[1.15, 2.95, 1.85]}
          color="#fff1df"
          intensity={isNight ? 18 : 11}
          distance={24}
          decay={1.85}
        />
        <pointLight
          position={[0, 1.48, -0.22]}
          color="#cbe9ff"
          intensity={isNight ? 13 : 7.5}
          distance={10}
          decay={2}
        />
        <pointLight
          ref={arcLightRef}
          position={[0, 1.71, 0.36]}
          color="#bfefff"
          intensity={isNight ? 9.5 : 5.2}
          distance={7}
          decay={2}
        />
      </group>
    </group>
  );
}
