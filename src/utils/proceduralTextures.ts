import * as THREE from 'three';
import {
  buildNormalAndAOMapsFromHeightCanvas,
  getQualityTextureParams,
} from '../three/rendering/PbrTexturePipeline';
import type { QualityPreset } from '../types/worldport';

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for procedural textures');
  }
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export type CityFacadeStyle =
  | 'limestone_artdeco'
  | 'silver_curtain'
  | 'bronze_corporate'
  | 'brick_midrise';

export interface SkyscraperTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
}

/**
 * Generates high-resolution architectural facade atlases with fine window mullions,
 * recessed interior shadow/blind variation, structural spandrel bands, tangent-space
 * normals, and recess AO maps.
 */
export function createSkyscraperStyleTexture(
  style: CityFacadeStyle,
  quality: QualityPreset = 'ULTRA'
): SkyscraperTextureSet {
  const q = getQualityTextureParams(quality);
  const size = 1024;
  const [cCan, cCtx] = createCanvas(size, size);
  const [eCan, eCtx] = createCanvas(size, size);
  const [rCan, rCtx] = createCanvas(size, size);
  const [bCan, bCtx] = createCanvas(size, size);

  const presets: Record<
    CityFacadeStyle,
    {
      wall: string;
      spandrel: string;
      mullion: string;
      glassA: string;
      glassB: string;
      glassSky: string;
      wallRough: string;
      glassRough: string;
      litChance: number;
      cols: number;
      rows: number;
      seed: number;
    }
  > = {
    limestone_artdeco: {
      wall: '#a89985',
      spandrel: '#8c7e6b',
      mullion: '#bfb29f',
      glassA: '#2c3947',
      glassB: '#3c4c5c',
      glassSky: '#58708a',
      wallRough: '#c6c6c6',
      glassRough: '#1e1e1e',
      litChance: 0.14,
      cols: 28,
      rows: 52,
      seed: 1011,
    },
    silver_curtain: {
      wall: '#4f657c',
      spandrel: '#374a5e',
      mullion: '#7d93a8',
      glassA: '#26435e',
      glassB: '#395e80',
      glassSky: '#759ec4',
      wallRough: '#464646',
      glassRough: '#101010',
      litChance: 0.16,
      cols: 32,
      rows: 56,
      seed: 2027,
    },
    bronze_corporate: {
      wall: '#2b2d33',
      spandrel: '#1e2026',
      mullion: '#474b54',
      glassA: '#1d2633',
      glassB: '#2f3b4a',
      glassSky: '#526880',
      wallRough: '#424242',
      glassRough: '#141414',
      litChance: 0.2,
      cols: 32,
      rows: 56,
      seed: 3037,
    },
    brick_midrise: {
      wall: '#785044',
      spandrel: '#5c3b31',
      mullion: '#8f695b',
      glassA: '#242c36',
      glassB: '#333e4a',
      glassSky: '#4e6073',
      wallRough: '#d4d4d4',
      glassRough: '#242424',
      litChance: 0.15,
      cols: 24,
      rows: 44,
      seed: 4049,
    },
  };

  const cfg = presets[style];
  const rand = seededRand(cfg.seed);

  cCtx.fillStyle = cfg.wall;
  cCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = cfg.wallRough;
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a8a8a8';
  bCtx.fillRect(0, 0, size, size);

  const cw = size / cfg.cols;
  const ch = size / cfg.rows;

  // Vertical structural pilasters every 4 bays
  for (let col = 0; col < cfg.cols; col++) {
    const isMajorPier = col % 4 === 0;
    cCtx.fillStyle = isMajorPier ? cfg.mullion : cfg.spandrel;
    cCtx.fillRect(col * cw, 0, isMajorPier ? 3 : 1.5, size);
    bCtx.fillStyle = isMajorPier ? '#dcdcdc' : '#b8b8b8';
    bCtx.fillRect(col * cw, 0, isMajorPier ? 3 : 1.5, size);
  }

  for (let row = 0; row < cfg.rows; row++) {
    const y0 = row * ch;
    const isMechanicalFloor = row % 16 === 0 && row > 0;

    // Horizontal spandrel slab
    cCtx.fillStyle = cfg.spandrel;
    cCtx.fillRect(0, y0, size, isMechanicalFloor ? ch * 0.6 : 4);
    bCtx.fillStyle = '#d0d0d0';
    bCtx.fillRect(0, y0, size, 4);

    if (isMechanicalFloor) {
      // Subtle dark louver vents instead of windows on mechanical levels
      cCtx.fillStyle = '#1f2630';
      cCtx.fillRect(0, y0 + 4, size, ch - 4);
      continue;
    }

    // Group office floor lighting coherently in strips rather than random checkerboard dots
    const floorHasEveningCrew = rand() < 0.38;
    for (let col = 0; col < cfg.cols; col++) {
      const padX = style === 'silver_curtain' || style === 'bronze_corporate' ? 2.5 : 5;
      const padY = 4.5;
      const x = col * cw + padX;
      const y = y0 + padY;
      const w = cw - padX * 2;
      const h = ch - padY * 1.4;

      // Coherent office room clusters (2-3 adjacent bays lit together)
      const clusterLit = floorHasEveningCrew && ((col + row * 3) % 5 < 2 ? rand() < 0.55 : rand() < cfg.litChance * 0.4);
      const isLit = clusterLit || rand() < cfg.litChance * 0.35;

      if (isLit) {
        const warm = rand() > 0.22;
        cCtx.fillStyle = warm ? '#a89274' : '#7a9ab8';
        cCtx.fillRect(x, y, w, h);
        eCtx.fillStyle = warm
          ? `rgba(255, 205, 138, ${0.28 + rand() * 0.32})`
          : `rgba(176, 218, 255, ${0.22 + rand() * 0.24})`;
        eCtx.fillRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
      } else {
        const r = rand();
        cCtx.fillStyle = r > 0.65 ? cfg.glassSky : r > 0.3 ? cfg.glassB : cfg.glassA;
        cCtx.fillRect(x, y, w, h);
      }

      rCtx.fillStyle = cfg.glassRough;
      rCtx.fillRect(x, y, w, h);
      bCtx.fillStyle = '#505050';
      bCtx.fillRect(x, y, w, h);
    }
  }

  const cfgTex = (t: THREE.CanvasTexture, srgb: boolean) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = q.anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  // Downsample bump height buffer to 512px max for rapid startup tangent-normal + AO synthesis
  const naSize = Math.min(512, Math.max(256, Math.round(512 * q.resolutionScale)));
  const [bSmall, bSmallCtx] = createCanvas(naSize, naSize);
  bSmallCtx.drawImage(bCan, 0, 0, naSize, naSize);

  const map = cfgTex(new THREE.CanvasTexture(cCan), true);
  const emissiveMap = cfgTex(new THREE.CanvasTexture(eCan), true);
  const roughnessMap = cfgTex(new THREE.CanvasTexture(rCan), false);
  const bumpMap = cfgTex(new THREE.CanvasTexture(bCan), false);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bSmall, {
    normalStrength: 2.0,
    aoStrength: 1.5,
    aoMin: 0.56,
    repeatX: 1,
    repeatY: 1,
    anisotropy: q.anisotropy,
  });

  return {
    map,
    emissiveMap,
    roughnessMap,
    bumpMap,
    normalMap,
    aoMap,
    dispose: () => {
      map.dispose();
      emissiveMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      disposeNA();
    },
  };
}

export function createRooftopConcreteTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#383d47';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(8801);
  for (let i = 0; i < 900; i++) {
    const shade = 48 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.fillRect(rand() * size, rand() * size, 3, 3);
  }
  // Parapet edge trim
  ctx.strokeStyle = '#575f6d';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, size - 10, size - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface TowerCurtainTextures {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates high-resolution 1024x2048 dark sapphire architectural glass curtain wall textures
 * with subtle steel spandrels and realistic sparse warm interior office bands (Ref Images 1 & 2).
 */
export function createTowerCurtainTextures(): TowerCurtainTextures {
  const w = 1024;
  const h = 2048;
  const [cCan, cCtx] = createCanvas(w, h);
  const [eCan, eCtx] = createCanvas(w, h);
  const [rCan, rCtx] = createCanvas(w, h);
  const [bCan, bCtx] = createCanvas(w, h);

  cCtx.fillStyle = '#0e2845';
  cCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#121212';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const rand = seededRand(9182);
  const cols = 32;
  const rows = 84;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    const spandrelY = r * ch;
    cCtx.fillStyle = '#2b3d52';
    cCtx.fillRect(0, spandrelY, w, 4);
    rCtx.fillStyle = '#4e4e4e';
    rCtx.fillRect(0, spandrelY, w, 4);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(0, spandrelY, w, 4);

    // Subtle interior illumination only on scattered occupied floors
    const occupiedFloor = r % 4 === 1 || r % 7 === 2;
    const floorLitChance = occupiedFloor ? 0.24 : 0.05;

    for (let c = 0; c < cols; c++) {
      const gx = c * cw + 2;
      const gy = spandrelY + 4;
      const gw = cw - 4;
      const gh = ch - 4;

      cCtx.fillStyle = '#384c63';
      cCtx.fillRect(c * cw, spandrelY, 2.5, ch);
      rCtx.fillStyle = '#444444';
      rCtx.fillRect(c * cw, spandrelY, 2.5, ch);
      bCtx.fillStyle = '#dcdcdc';
      bCtx.fillRect(c * cw, spandrelY, 2.5, ch);

      const lit = rand() < floorLitChance;
      if (lit) {
        const isWarm = rand() > 0.3;
        cCtx.fillStyle = isWarm ? '#3a4f5e' : '#2a567a';
        cCtx.fillRect(gx, gy, gw, gh);
        eCtx.fillStyle = isWarm
          ? `rgba(255, 206, 138, ${0.24 + rand() * 0.28})`
          : `rgba(148, 218, 255, ${0.18 + rand() * 0.22})`;
        eCtx.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);
      } else {
        const shade = Math.floor(rand() * 16);
        cCtx.fillStyle = `rgb(${11 + shade}, ${34 + shade * 1.4}, ${66 + shade * 2})`;
        cCtx.fillRect(gx, gy, gw, gh);
      }
    }
  }

  const cfg = (t: THREE.CanvasTexture, srgb: boolean) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };

  const map = cfg(new THREE.CanvasTexture(cCan), true);
  const emissiveMap = cfg(new THREE.CanvasTexture(eCan), true);
  const roughnessMap = cfg(new THREE.CanvasTexture(rCan), false);
  const bumpMap = cfg(new THREE.CanvasTexture(bCan), false);

  return {
    map,
    emissiveMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      emissiveMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

export function createWoodFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#5c3c24';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(5521);
  const plankH = 16;
  const plankW = 96;
  for (let y = 0; y < size; y += plankH) {
    const offset = ((y / plankH) % 2) * (plankW / 2);
    for (let x = -plankW; x < size; x += plankW) {
      const tone = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${94 + tone}, ${61 + Math.floor(tone * 0.7)}, ${37 + Math.floor(tone * 0.4)})`;
      ctx.fillRect(x + offset + 1, y + 1, plankW - 2, plankH - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBrushedMetalBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const rand = seededRand(1337);
  for (let y = 0; y < size; y++) {
    const shade = 114 + Math.floor(rand() * 30);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }
  ctx.fillStyle = '#525252';
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 64) {
    ctx.fillRect(x, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createStreetGridTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);

  ctx.fillStyle = '#1b2029';
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#313845';
  ctx.fillRect(68, 68, size - 136, size - 136);
  ctx.strokeStyle = '#475266';
  ctx.lineWidth = 4;
  ctx.strokeRect(70, 70, size - 140, size - 140);

  ctx.strokeStyle = '#d4a64a';
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 14]);
  ctx.strokeRect(34, 34, size - 68, size - 68);

  ctx.setLineDash([]);
  ctx.fillStyle = '#cbd5e1';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(88 + i * 16, 48, 8, 16);
    ctx.fillRect(88 + i * 16, size - 64, 8, 16);
    ctx.fillRect(48, 88 + i * 16, 16, 8);
    ctx.fillRect(size - 64, 88 + i * 16, 16, 8);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 24);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCloudSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 250, 245, 0.85)');
  grad.addColorStop(0.45, 'rgba(222, 232, 246, 0.38)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}


/**
 * Generates a tileable 512x512 RGB tangent-space wave normal map for Three.js Water.js
 * using isotropic multi-directional periodic sine waves (eliminates horizontal ribbed streaks).
 */
export function createWaterNormalsTexture(): THREE.DataTexture {
  const size = 512;
  const data = new Uint8Array(size * size * 4);
  const twoPi = Math.PI * 2;
  const waves = [
    { fx: 3, fy: 2, amp: 0.20, phase: 0.3 },
    { fx: -2, fy: 4, amp: 0.17, phase: 1.4 },
    { fx: 5, fy: -3, amp: 0.13, phase: 2.2 },
    { fx: -4, fy: -5, amp: 0.11, phase: 0.8 },
    { fx: 7, fy: 6, amp: 0.08, phase: 3.1 },
    { fx: -6, fy: 8, amp: 0.07, phase: 4.5 },
    { fx: 9, fy: -7, amp: 0.055, phase: 1.9 },
    { fx: -11, fy: -4, amp: 0.045, phase: 2.7 },
    { fx: 13, fy: 11, amp: 0.032, phase: 5.1 },
    { fx: -14, fy: 9, amp: 0.028, phase: 0.4 },
    { fx: 17, fy: -15, amp: 0.02, phase: 3.9 },
    { fx: -19, fy: 16, amp: 0.018, phase: 2.1 },
  ];

  const heightAt = (u: number, v: number) => {
    const x = u * twoPi;
    const y = v * twoPi;
    let h = 0;
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      h += Math.sin(x * w.fx + y * w.fy + w.phase) * w.amp;
    }
    return h;
  };

  const eps = 1 / size;
  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const dx = (heightAt(u + eps, v) - heightAt(u - eps, v)) * 1.45;
      const dy = (heightAt(u, v + eps) - heightAt(u, v - eps)) * 1.45;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (py * size + px) * 4;
      data[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a 4x4 (16-room) architectural interior room atlas (1024x1024)
 * for GLSL ray-cast parallax interior mapping behind skyscraper glass.
 */
export function createInteriorRoomAtlasTexture(): THREE.CanvasTexture {
  const size = 1024;
  const cells = 4;
  const cellSize = size / cells;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = seededRand(7741);

  for (let ry = 0; ry < cells; ry++) {
    for (let rx = 0; rx < cells; rx++) {
      const x0 = rx * cellSize;
      const y0 = ry * cellSize;
      const roomIndex = ry * cells + rx;
      const isLit = roomIndex % 3 !== 0;
      const isWarm = roomIndex % 4 !== 2;

      const wallGrad = ctx.createLinearGradient(x0, y0, x0, y0 + cellSize);
      if (isLit) {
        wallGrad.addColorStop(0, isWarm ? '#6d5845' : '#4a5c70');
        wallGrad.addColorStop(0.55, isWarm ? '#b38b62' : '#7390ad');
        wallGrad.addColorStop(1, isWarm ? '#403227' : '#2a3440');
      } else {
        wallGrad.addColorStop(0, '#131922');
        wallGrad.addColorStop(0.6, '#1f2836');
        wallGrad.addColorStop(1, '#0e131b');
      }
      ctx.fillStyle = wallGrad;
      ctx.fillRect(x0, y0, cellSize, cellSize);

      if (isLit) {
        ctx.fillStyle = isWarm ? '#ffe6bd' : '#d6eeff';
        ctx.fillRect(x0 + 28, y0 + 22, cellSize - 56, 14);
        ctx.fillRect(x0 + 48, y0 + 52, cellSize - 96, 8);
      }

      ctx.fillStyle = isLit ? 'rgba(24, 30, 38, 0.72)' : 'rgba(10, 14, 20, 0.85)';
      if (rand() > 0.35) {
        ctx.fillRect(x0 + 22, y0 + 20, 20, cellSize - 20);
      }
      ctx.fillRect(x0 + 42, y0 + cellSize - 64, cellSize - 84, 36);
      if (isLit && rand() > 0.4) {
        ctx.fillStyle = 'rgba(148, 218, 255, 0.55)';
        ctx.fillRect(x0 + 82, y0 + cellSize - 92, 46, 24);
      }
      if (roomIndex % 2 === 1) {
        ctx.fillStyle = 'rgba(20, 26, 36, 0.42)';
        for (let b = 0; b < 5; b++) {
          ctx.fillRect(x0, y0 + b * 14, cellSize, 7);
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
