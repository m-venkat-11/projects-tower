import { useEffect, useMemo, useRef, useState } from 'react';
import { type ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { useWorldStore } from '../../store/useWorldStore';

/**
 * Eye-level Ground Floor (GF - About Me) inspection pose framing the entire
 * Iron Spider Showcase Cupboard (all 4 waldoes, gold nameplate, and full turntable) unobstructed.
 */
export const IRON_SPIDER_INSPECT_POSE = {
  position: [1.64, 5.02, 8.42] as [number, number, number],
  target: [-5.2, 4.72, 5.6] as [number, number, number],
};

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#bcc6d2';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 178 + ((y * 17) % 28) + Math.floor(Math.sin(y * 0.37) * 8);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 360; i++) {
    const x = (i * 79) % size;
    const y = (i * 131) % size;
    const len = 36 + ((i * 29) % 110);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(20,28,38,0.12)';
    ctx.fillRect(x, y, len, 1);
  }

  ctx.strokeStyle = 'rgba(10, 14, 20, 0.42)';
  ctx.lineWidth = 2;
  [128, 256, 384].forEach((pos) => {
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

function createBacklightTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#1a2634');
  vGrad.addColorStop(0.24, '#79a4c4');
  vGrad.addColorStop(0.55, '#d5ecfa');
  vGrad.addColorStop(0.84, '#92bbd9');
  vGrad.addColorStop(1.0, '#1d2936');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  hGrad.addColorStop(0, 'rgba(14, 20, 28, 0.72)');
  hGrad.addColorStop(0.26, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(0.74, 'rgba(255, 255, 255, 0)');
  hGrad.addColorStop(1, 'rgba(14, 20, 28, 0.72)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createNameplateTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f1622';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d4a644';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  ctx.fillStyle = '#f8d57e';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IRON SPIDER ARMOR', w / 2, 54);

  ctx.fillStyle = '#9bd4f8';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('STARK NANOTECH · ITEM 17A · WALDOES DEPLOYED', w / 2, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Synthesizes smooth, blotch-free Roughness/Metalness (`G = roughness`, `B = metalness`) and
 * subtle panel-seam bump maps from the suit's WebP albedo so 24K Gold metal, Candy Crimson armor,
 * and Deep Midnight-Navy weave keep their authentic colors without plastic shrink-wrap glare.
 */
function buildSuitPbrMapsFromAlbedo(img: CanvasImageSource): {
  mrMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = size;
  srcCanvas.height = size;
  const srcCtx = srcCanvas.getContext('2d')!;
  srcCtx.drawImage(img, 0, 0, size, size);
  const px = srcCtx.getImageData(0, 0, size, size).data;

  const mrCanvas = document.createElement('canvas');
  mrCanvas.width = size;
  mrCanvas.height = size;
  const mrCtx = mrCanvas.getContext('2d')!;
  const mrOut = mrCtx.createImageData(size, size);

  const bmpCanvas = document.createElement('canvas');
  bmpCanvas.width = size;
  bmpCanvas.height = size;
  const bmpCtx = bmpCanvas.getContext('2d')!;
  const bmpOut = bmpCtx.createImageData(size, size);

  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255;
    const g = px[i + 1] / 255;
    const b = px[i + 2] / 255;
    const lum = r * 0.299 + g * 0.587 + b * 0.114;

    // Smooth continuous masks eliminate pixel-threshold islands on legs/arms
    const goldW =
      smoothstep(0.42, 0.56, r) *
      smoothstep(0.28, 0.42, g) *
      smoothstep(0.22, 0.04, b - g * 0.45);
    const redW =
      smoothstep(0.26, 0.42, r - b) *
      smoothstep(0.18, 0.34, r - g) *
      (1 - goldW);
    const cyanW =
      smoothstep(0.2, 0.42, b - r) *
      smoothstep(0.18, 0.36, g - r) *
      smoothstep(0.4, 0.6, b);
    const creaseW = 1 - smoothstep(0.08, 0.2, lum);
    const fabricW = Math.max(0, 1 - Math.min(1, goldW + redW + cyanW));

    // Navy weave stays rich deep midnight-blue satin (metal ~0.18, rough ~0.44); gold gleams (metal 0.86)
    const metal =
      fabricW * (0.18 - creaseW * 0.08) +
      redW * 0.44 +
      goldW * 0.86 +
      cyanW * 0.12;
    const rough =
      fabricW * (0.44 + creaseW * 0.28) +
      redW * 0.28 +
      goldW * 0.22 +
      cyanW * 0.16;

    mrOut.data[i] = 255;
    mrOut.data[i + 1] = Math.round(Math.max(0.12, Math.min(0.88, rough)) * 255);
    mrOut.data[i + 2] = Math.round(Math.max(0.05, Math.min(0.92, metal)) * 255);
    mrOut.data[i + 3] = 255;

    const bumpVal = Math.round(
      Math.max(48, Math.min(242, 100 + lum * 110 + goldW * 45 - creaseW * 40))
    );
    bmpOut.data[i] = bumpVal;
    bmpOut.data[i + 1] = bumpVal;
    bmpOut.data[i + 2] = bumpVal;
    bmpOut.data[i + 3] = 255;
  }

  mrCtx.putImageData(mrOut, 0, 0);
  bmpCtx.putImageData(bmpOut, 0, 0);

  const mrMap = new THREE.CanvasTexture(mrCanvas);
  mrMap.flipY = false;
  mrMap.wrapS = THREE.RepeatWrapping;
  mrMap.wrapT = THREE.RepeatWrapping;
  mrMap.colorSpace = THREE.NoColorSpace;
  mrMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bmpCanvas);
  bumpMap.flipY = false;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.needsUpdate = true;

  return { mrMap, bumpMap };
}

/**
 * High-detail CC-BY-4.0 MCU Iron Spider Suit & 4 Mechanical Waldoes (`/models/hero/ironspider-suit.glb`)
 * displayed inside an illuminated Tempered-Glass & Brushed Titanium Stark Showcase Cupboard on GF.
 */
export function IronSpiderSuit() {
  const [suitScene, setSuitScene] = useState<THREE.Group | null>(null);
  const suitGroupRef = useRef<THREE.Group>(null!);
  const showcaseLightRef = useRef<THREE.PointLight>(null!);
  const pbrArmorMatsRef = useRef<THREE.MeshStandardMaterial[]>([]);
  const synthesizedTexRef = useRef<THREE.Texture[]>([]);

  const settings = useWorldStore((s) => s.settings);
  const setHoveredTarget = useWorldStore((s) => s.setHoveredTarget);
  const requestCameraTransition = useWorldStore((s) => s.requestCameraTransition);

  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    loader.load(
      '/models/hero/ironspider-suit.glb',
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const center = new THREE.Vector3();
        box.getCenter(center);

        root.position.set(-center.x, -box.min.y, -center.z);
        root.updateMatrixWorld(true);

        const physicals: THREE.MeshStandardMaterial[] = [];
        const createdTextures: THREE.Texture[] = [];

        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const srcMat = mesh.material as THREE.MeshStandardMaterial;
          if (!srcMat) return;

          if (srcMat.name === 'IS_Eyes_Glow') {
            srcMat.color.set('#f6fcff');
            srcMat.emissive.set('#d8f2ff');
            srcMat.emissiveIntensity = 2.4;
            srcMat.toneMapped = false;
            return;
          }

          if (srcMat.map?.image) {
            const { mrMap, bumpMap } = buildSuitPbrMapsFromAlbedo(srcMat.map.image as CanvasImageSource);
            createdTextures.push(mrMap, bumpMap);

            const upgraded = new THREE.MeshStandardMaterial({
              name: 'IS_Suit_Nanotech_PBR',
              color: new THREE.Color('#ffffff'),
              map: srcMat.map,
              vertexColors: Boolean(mesh.geometry.getAttribute('color')),
              roughness: 1.0,
              metalness: 1.0,
              roughnessMap: mrMap,
              metalnessMap: mrMap,
              bumpMap,
              bumpScale: 0.011,
              envMapIntensity: 0.88,
            });
            mesh.material = upgraded;
            srcMat.dispose();
            physicals.push(upgraded);
          } else {
            srcMat.envMapIntensity = 0.9;
          }
        });

        pbrArmorMatsRef.current = physicals;
        synthesizedTexRef.current = createdTextures;
        setSuitScene(root);
      },
      undefined,
      (err) => {
        console.warn('Failed to load /models/hero/ironspider-suit.glb:', err);
      }
    );

    return () => {
      cancelled = true;
      synthesizedTexRef.current.forEach((t) => t.dispose());
      pbrArmorMatsRef.current.forEach((m) => m.dispose());
      synthesizedTexRef.current = [];
      pbrArmorMatsRef.current = [];
    };
  }, []);

  const cabinetAssets = useMemo(() => {
    const brushedTex = createBrushedMetalTexture();
    const backlightTex = createBacklightTexture();
    const nameplateTex = createNameplateTexture();

    const bulkhead = new THREE.MeshStandardMaterial({
      color: '#2e3540',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.008,
      metalness: 0.8,
      roughness: 0.4,
      envMapIntensity: 0.95,
    });
    const louverMetal = new THREE.MeshStandardMaterial({
      color: '#5a6473',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.01,
      metalness: 0.8,
      roughness: 0.34,
      envMapIntensity: 1.15,
    });
    const frameTitanium = new THREE.MeshStandardMaterial({
      color: '#8893a2',
      map: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.006,
      metalness: 0.86,
      roughness: 0.26,
      envMapIntensity: 1.25,
    });
    const darkSteel = new THREE.MeshStandardMaterial({
      color: '#28303b',
      metalness: 0.88,
      roughness: 0.3,
      envMapIntensity: 1.1,
    });
    const goldTrim = new THREE.MeshStandardMaterial({
      color: '#d4a644',
      metalness: 0.94,
      roughness: 0.22,
      envMapIntensity: 1.4,
    });
    const temperedGlass = new THREE.MeshPhysicalMaterial({
      color: '#e8f5ff',
      transparent: true,
      opacity: 0.045,
      roughness: 0.03,
      metalness: 0.02,
      ior: 1.52,
      reflectivity: 0.72,
      clearcoat: 0.3,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.45,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const frostedShaft = new THREE.MeshStandardMaterial({
      color: '#d7eeff',
      map: backlightTex,
      emissive: '#8ccbf5',
      emissiveMap: backlightTex,
      emissiveIntensity: 1.1,
      roughness: 0.42,
      metalness: 0.08,
    });
    const coveLed = new THREE.MeshStandardMaterial({
      color: '#e2f4ff',
      emissive: '#a6dcff',
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.1,
    });
    const amberStrip = new THREE.MeshBasicMaterial({
      color: '#fcd36a',
      toneMapped: false,
    });
    const nameplateMat = new THREE.MeshStandardMaterial({
      map: nameplateTex,
      emissive: '#ffffff',
      emissiveMap: nameplateTex,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.4,
    });

    return {
      textures: [brushedTex, backlightTex, nameplateTex],
      mats: {
        bulkhead,
        louverMetal,
        frameTitanium,
        darkSteel,
        goldTrim,
        temperedGlass,
        frostedShaft,
        coveLed,
        amberStrip,
        nameplateMat,
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      cabinetAssets.textures.forEach((t) => t.dispose());
      Object.values(cabinetAssets.mats).forEach((m) => m.dispose());
    };
  }, [cabinetAssets]);

  const isNight = settings.timeOfDay === 'twilight' || settings.timeOfDay === 'blue_hour';
  useEffect(() => {
    for (const mat of pbrArmorMatsRef.current) {
      mat.envMapIntensity = isNight ? 0.92 : 0.88;
    }
  }, [isNight, suitScene]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (suitGroupRef.current) {
      suitGroupRef.current.rotation.y = Math.sin(t * 0.42) * 0.014;
    }
    if (showcaseLightRef.current) {
      showcaseLightRef.current.intensity = (isNight ? 13 : 9.5) + Math.sin(t * 1.8) * 0.6;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return;
    e.stopPropagation();
    useWorldStore.getState().selectFloor(0, false);
    requestCameraTransition(IRON_SPIDER_INSPECT_POSE, 'focus_object');
  };

  return (
    <group
      name="GF_IronSpider_GlassCupboard"
      onClick={handleClick}
      onPointerOver={(e) => {
        if (e.pointerType === 'touch') return;
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
        setHoveredTarget({
          id: 'iron-spider-cupboard',
          kind: 'component',
          label: 'Stark Armor Case · Iron Spider (Item 17A)',
          subtitle: 'Click to inspect inside glass cupboard',
        });
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
        setHoveredTarget(null);
      }}
    >
      {/* Glass Cupboard Base Pedestal Plinth (2.74m W x 0.28m H x 1.88m D) */}
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow material={cabinetAssets.mats.darkSteel}>
        <boxGeometry args={[2.74, 0.28, 1.88]} />
      </mesh>
      <mesh position={[0, 0.275, 0]} receiveShadow material={cabinetAssets.mats.frameTitanium}>
        <boxGeometry args={[2.68, 0.03, 1.82]} />
      </mesh>
      {/* Gold Turntable Disc & Lit Floor Ring */}
      <mesh position={[0, 0.305, -0.02]} receiveShadow material={cabinetAssets.mats.darkSteel}>
        <cylinderGeometry args={[0.78, 0.84, 0.04, 36]} />
      </mesh>
      <mesh position={[0, 0.327, -0.02]} rotation={[-Math.PI / 2, 0, 0]} material={cabinetAssets.mats.goldTrim}>
        <ringGeometry args={[0.74, 0.79, 40]} />
      </mesh>
      <mesh position={[0, 0.292, 0.87]} rotation={[-Math.PI / 2, 0, 0]} material={cabinetAssets.mats.amberStrip}>
        <planeGeometry args={[2.4, 0.022]} />
      </mesh>

      {/* Angled Illuminated Showcase Base Nameplate */}
      <group position={[0, 0.21, 0.945]} rotation={[-0.45, 0, 0]}>
        <mesh material={cabinetAssets.mats.darkSteel}>
          <boxGeometry args={[0.88, 0.22, 0.03]} />
        </mesh>
        <mesh position={[0, 0, 0.017]} material={cabinetAssets.mats.nameplateMat}>
          <planeGeometry args={[0.84, 0.19]} />
        </mesh>
      </group>

      {/* Solid Brushed-Titanium Rear Wall + Industrial Louvers + Capped Frosted Backlight */}
      <mesh position={[0, 1.9, -0.86]} receiveShadow material={cabinetAssets.mats.bulkhead}>
        <boxGeometry args={[2.62, 3.24, 0.08]} />
      </mesh>
      {Array.from({ length: 14 }).map((_, idx) => {
        const sy = 0.44 + idx * 0.22;
        const isAboveBacklight = sy > 2.48;
        if (isAboveBacklight) {
          return (
            <mesh key={`is-top-louver-${idx}`} position={[0, sy, -0.8]} rotation={[0.06, 0, 0]} material={cabinetAssets.mats.louverMetal}>
              <boxGeometry args={[2.32, 0.18, 0.08]} />
            </mesh>
          );
        }
        return (
          <group key={`is-side-louver-${idx}`} position={[0, sy, -0.8]}>
            {[-0.78, 0.78].map((lx) => (
              <mesh key={lx} position={[lx, 0, 0]} rotation={[0.06, 0, 0]} material={cabinetAssets.mats.louverMetal}>
                <boxGeometry args={[0.78, 0.18, 0.08]} />
              </mesh>
            ))}
          </group>
        );
      })}
      <mesh position={[0, 1.4, -0.815]} material={cabinetAssets.mats.frostedShaft}>
        <planeGeometry args={[0.68, 2.08]} />
      </mesh>
      <mesh position={[0, 2.46, -0.76]} material={cabinetAssets.mats.darkSteel}>
        <boxGeometry args={[0.76, 0.07, 0.14]} />
      </mesh>

      {/* Sleek Vertical Brushed-Titanium Structural Corner Pillars + Interior Corner Cove LEDs */}
      {[
        [-1.31, -0.83],
        [1.31, -0.83],
        [-1.31, 0.85],
        [1.31, 0.85],
      ].map(([px, pz], idx) => (
        <group key={`pillar-${idx}`} position={[px, 1.9, pz]}>
          <mesh castShadow receiveShadow material={cabinetAssets.mats.frameTitanium}>
            <boxGeometry args={[0.1, 3.24, 0.1]} />
          </mesh>
          <mesh position={[px > 0 ? -0.052 : 0.052, 0, pz > 0 ? -0.03 : 0.03]} material={cabinetAssets.mats.coveLed}>
            <boxGeometry args={[0.016, 3.04, 0.028]} />
          </mesh>
        </group>
      ))}

      {/* Stepped Overhead Light Canopy Roof + Soffit Diffuser */}
      <mesh position={[0, 3.57, 0.01]} castShadow material={cabinetAssets.mats.darkSteel}>
        <boxGeometry args={[2.76, 0.14, 1.84]} />
      </mesh>
      <mesh position={[0, 3.48, 0.01]} material={cabinetAssets.mats.frameTitanium}>
        <boxGeometry args={[2.56, 0.06, 1.68]} />
      </mesh>
      <mesh position={[0, 3.445, 0.12]} material={cabinetAssets.mats.coveLed}>
        <boxGeometry args={[1.95, 0.016, 0.16]} />
      </mesh>

      {/* Genuine Iron Spider Suit + 4 Deployed Mechanical Waldoes Inside Glass Cabinet (fits cleanly inside pillars) */}
      {suitScene && (
        <group ref={suitGroupRef} position={[0, 0.325, -0.02]} scale={2.58} name="IronSpider_Suit_Model">
          <primitive object={suitScene} />
        </group>
      )}

      {/* Interior Showcase Lighting Sculpting 24K Gold Spider, Candy Crimson & Deep Midnight Navy */}
      <pointLight
        ref={showcaseLightRef}
        position={[0.85, 3.15, 0.72]}
        color="#fff6e8"
        intensity={10.5}
        distance={8.5}
        decay={1.8}
      />
      <pointLight position={[0, 2.0, -0.58]} color="#bfe5ff" intensity={5.2} distance={6.5} decay={2} />
      <pointLight position={[-0.75, 0.85, 0.72]} color="#ffe5c4" intensity={4.8} distance={6} decay={2} />

      {/* Anti-Reflective Sapphire Museum Glass Side Panes + Seamless Front Showcase Pane */}
      {[-1.31, 1.31].map((gx) => (
        <mesh key={`side-glass-${gx}`} position={[gx, 1.9, 0.01]} renderOrder={4} material={cabinetAssets.mats.temperedGlass}>
          <boxGeometry args={[0.016, 3.16, 1.58]} />
        </mesh>
      ))}
      <group position={[0, 1.9, 0.855]}>
        <mesh renderOrder={4} material={cabinetAssets.mats.temperedGlass}>
          <boxGeometry args={[2.52, 3.16, 0.016]} />
        </mesh>
        {/* Subtle Perimeter Chrome Glass Clamps on Corner Hinges (no center vertical line across suit) */}
        {[-1.2, 1.2].map((hx) => (
          <group key={`hinge-${hx}`}>
            <mesh position={[hx, 1.48, 0.01]} material={cabinetAssets.mats.darkSteel}>
              <boxGeometry args={[0.08, 0.09, 0.036]} />
            </mesh>
            <mesh position={[hx, -1.48, 0.01]} material={cabinetAssets.mats.darkSteel}>
              <boxGeometry args={[0.08, 0.09, 0.036]} />
            </mesh>
          </group>
        ))}
        <mesh position={[1.19, -0.18, 0.028]} material={cabinetAssets.mats.frameTitanium}>
          <boxGeometry args={[0.022, 0.36, 0.032]} />
        </mesh>
      </group>
    </group>
  );
}
