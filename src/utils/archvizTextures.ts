import * as THREE from 'three';
import {
  buildNormalAndAOMapsFromHeightCanvas,
  getQualityTextureParams,
} from '../three/rendering/PbrTexturePipeline';
import type { QualityPreset } from '../types/worldport';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  return [c, ctx];
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizePbr(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
  anisotropy = 8
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function resizeCanvas(src: HTMLCanvasElement, size: number): HTMLCanvasElement {
  if (src.width === size && src.height === size) return src;
  const [c, ctx] = makeCanvas(size, size);
  ctx.drawImage(src, 0, 0, size, size);
  return c;
}

export interface ArchvizPBRSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
}

/**
 * Honed warm Italian travertine slab flooring with subtle vein mineral drift,
 * hairline architectural grout lines, and physically balanced satin roughness.
 */
export function createTravertineFloorPBR(
  repeatX = 4,
  repeatY = 4,
  quality: QualityPreset = 'ULTRA'
): ArchvizPBRSet {
  const q = getQualityTextureParams(quality);
  const size = Math.max(128, Math.round(512 * q.resolutionScale));
  const [cCan, cCtx] = makeCanvas(512, 512);
  const [rCan, rCtx] = makeCanvas(512, 512);
  const [bCan, bCtx] = makeCanvas(512, 512);
  const rng = makeRng(7101);

  cCtx.fillStyle = '#d4cdc2';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8c8c8c';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  const cols = 4;
  const rows = 4;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = 204 + Math.floor((rng() - 0.5) * 18);
      cCtx.fillStyle = `rgb(${shade + 5}, ${shade}, ${shade - 9})`;
      cCtx.fillRect(c * tw + 2, r * th + 2, tw - 4, th - 4);

      const roughV = 112 + Math.floor((rng() - 0.5) * 34);
      rCtx.fillStyle = `rgb(${roughV}, ${roughV}, ${roughV})`;
      rCtx.fillRect(c * tw + 2, r * th + 2, tw - 4, th - 4);

      // Subtle sedimentary travertine mineral veining
      cCtx.save();
      cCtx.beginPath();
      cCtx.rect(c * tw + 2, r * th + 2, tw - 4, th - 4);
      cCtx.clip();
      for (let v = 0; v < 10; v++) {
        const vy = r * th + rng() * th;
        cCtx.strokeStyle = `rgba(162, 148, 130, ${0.14 + rng() * 0.16})`;
        cCtx.lineWidth = 1.2 + rng() * 2.5;
        cCtx.beginPath();
        cCtx.moveTo(c * tw, vy);
        cCtx.bezierCurveTo(
          c * tw + tw * 0.35,
          vy + (rng() - 0.5) * 12,
          c * tw + tw * 0.65,
          vy + (rng() - 0.5) * 12,
          c * tw + tw,
          vy + (rng() - 0.5) * 6
        );
        cCtx.stroke();
      }
      cCtx.restore();

      // Recessed micro grout joint
      cCtx.strokeStyle = 'rgba(128, 120, 108, 0.45)';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(c * tw, r * th, tw, th);
      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 3;
      bCtx.strokeRect(c * tw, r * th, tw, th);
      rCtx.strokeStyle = '#d8d8d8';
      rCtx.lineWidth = 3;
      rCtx.strokeRect(c * tw, r * th, tw, th);
    }
  }

  const cScaled = resizeCanvas(cCan, size);
  const rScaled = resizeCanvas(rCan, size);
  const bScaled = resizeCanvas(bCan, size);
  const map = finalizePbr(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = finalizePbr(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = finalizePbr(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 1.85,
    aoStrength: 1.45,
    aoMin: 0.62,
    repeatX,
    repeatY,
    anisotropy: q.anisotropy,
  });
  return {
    map,
    roughnessMap,
    bumpMap,
    normalMap,
    aoMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      disposeNA();
    },
  };
}

/**
 * European warm oak plank flooring with organic wood grain, slight plank tone shifts,
 * beveled seams, and matched satin roughness + normal/AO relief.
 */
export function createWarmOakPlankPBR(
  repeatX = 3,
  repeatY = 3,
  quality: QualityPreset = 'ULTRA'
): ArchvizPBRSet {
  const q = getQualityTextureParams(quality);
  const outSize = Math.max(128, Math.round(512 * q.resolutionScale));
  const size = 512;
  const [cCan, cCtx] = makeCanvas(size, size);
  const [rCan, rCtx] = makeCanvas(size, size);
  const [bCan, bCtx] = makeCanvas(size, size);
  const rng = makeRng(8202);

  cCtx.fillStyle = '#9f7c58';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#969696';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const plankH = 32;
  for (let row = 0; row < size / plankH; row++) {
    const y = row * plankH;
    const xOffset = Math.floor(rng() * 140);
    for (let x = -xOffset; x < size; x += 180) {
      const w = 180;
      const baseR = 148 + Math.floor((rng() - 0.5) * 24);
      const baseG = 114 + Math.floor((rng() - 0.5) * 20);
      const baseB = 82 + Math.floor((rng() - 0.5) * 16);
      cCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      cCtx.fillRect(x, y + 1, w - 2, plankH - 2);

      const roughV = 128 + Math.floor((rng() - 0.5) * 32);
      rCtx.fillStyle = `rgb(${roughV},${roughV},${roughV})`;
      rCtx.fillRect(x, y + 1, w - 2, plankH - 2);

      for (let g = 0; g < 6; g++) {
        cCtx.strokeStyle = `rgba(74, 52, 32, ${0.12 + rng() * 0.14})`;
        cCtx.lineWidth = 1;
        const gy = y + 3 + rng() * (plankH - 6);
        cCtx.beginPath();
        cCtx.moveTo(x, gy);
        cCtx.bezierCurveTo(x + w * 0.3, gy + (rng() - 0.5) * 3, x + w * 0.7, gy + (rng() - 0.5) * 3, x + w, gy);
        cCtx.stroke();
      }

      bCtx.strokeStyle = '#303030';
      bCtx.lineWidth = 1.5;
      bCtx.strokeRect(x, y, w, plankH);
      cCtx.strokeStyle = 'rgba(56, 38, 22, 0.55)';
      cCtx.lineWidth = 1.2;
      cCtx.strokeRect(x, y, w, plankH);
    }
  }

  const cScaled = resizeCanvas(cCan, outSize);
  const rScaled = resizeCanvas(rCan, outSize);
  const bScaled = resizeCanvas(bCan, outSize);
  const map = finalizePbr(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = finalizePbr(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = finalizePbr(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 1.75,
    aoStrength: 1.4,
    aoMin: 0.6,
    repeatX,
    repeatY,
    anisotropy: q.anisotropy,
  });
  return {
    map,
    roughnessMap,
    bumpMap,
    normalMap,
    aoMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      disposeNA();
    },
  };
}

/**
 * Architectural vertical walnut acoustic slat wall over dark matte acoustic felt —
 * a signature finish in modern museums, flagship studios, and high-end penthouses.
 */
export function createAcousticSlatWallPBR(
  repeatX = 6,
  repeatY = 1,
  quality: QualityPreset = 'ULTRA'
): ArchvizPBRSet {
  const q = getQualityTextureParams(quality);
  const outSize = Math.max(128, Math.round(256 * q.resolutionScale));
  const w = 256;
  const h = 256;
  const [cCan, cCtx] = makeCanvas(w, h);
  const [rCan, rCtx] = makeCanvas(w, h);
  const [bCan, bCtx] = makeCanvas(w, h);
  const rng = makeRng(9103);

  // Dark acoustic felt backing
  cCtx.fillStyle = '#1f232b';
  cCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#f2f2f2';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, w, h);

  const stride = 16;
  const slatW = 10;
  for (let x = 0; x < w; x += stride) {
    const shade = Math.floor((rng() - 0.5) * 18);
    const grad = cCtx.createLinearGradient(x, 0, x + slatW, 0);
    grad.addColorStop(0, `rgb(${94 + shade}, ${66 + shade}, ${44 + shade})`);
    grad.addColorStop(0.5, `rgb(${124 + shade}, ${88 + shade}, ${58 + shade})`);
    grad.addColorStop(1, `rgb(${84 + shade}, ${58 + shade}, ${38 + shade})`);
    cCtx.fillStyle = grad;
    cCtx.fillRect(x, 0, slatW, h);

    rCtx.fillStyle = '#9c9c9c';
    rCtx.fillRect(x, 0, slatW, h);
    bCtx.fillStyle = '#dcdcdc';
    bCtx.fillRect(x + 1, 0, slatW - 2, h);
  }

  const cScaled = resizeCanvas(cCan, outSize);
  const rScaled = resizeCanvas(rCan, outSize);
  const bScaled = resizeCanvas(bCan, outSize);
  const map = finalizePbr(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = finalizePbr(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = finalizePbr(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 2.35,
    aoStrength: 1.75,
    aoMin: 0.45,
    repeatX,
    repeatY,
    anisotropy: q.anisotropy,
  });
  return {
    map,
    roughnessMap,
    bumpMap,
    normalMap,
    aoMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      disposeNA();
    },
  };
}

/**
 * Soft multi-layered radial ambient occlusion contact-shadow decal texture.
 * Placed 0.008m above floors underneath pedestals, furniture, and planters
 * so every interior piece reads physically grounded with zero real-time shadow cost.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(10, 12, 16, 0.58)');
  g.addColorStop(0.45, 'rgba(10, 12, 16, 0.34)');
  g.addColorStop(0.75, 'rgba(10, 12, 16, 0.1)');
  g.addColorStop(1, 'rgba(10, 12, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
