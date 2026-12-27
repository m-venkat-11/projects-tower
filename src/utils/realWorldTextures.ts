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
  if (!ctx) throw new Error('2D canvas context unavailable');
  return [c, ctx];
}

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  srgb: boolean,
  anisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function scaleCanvasIfNeeded(src: HTMLCanvasElement, targetSize: number): HTMLCanvasElement {
  if (src.width === targetSize && src.height === targetSize) return src;
  const [scaled, ctx] = makeCanvas(targetSize, targetSize);
  ctx.drawImage(src, 0, 0, targetSize, targetSize);
  return scaled;
}

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
}

/**
 * Tileable weathered Manhattan asphalt (aggregate grain, longitudinal tire wear polish,
 * damp road patches, tar repair seams) with albedo, roughness, tangent-space normal,
 * cavity AO, and bump maps scaled by rendering profile.
 */
export function createAsphaltTextures(
  repeatX = 18,
  repeatY = 26,
  quality: QualityPreset = 'ULTRA'
): PBRTextureSet {
  const q = getQualityTextureParams(quality);
  const size = Math.max(128, Math.round(512 * q.resolutionScale));
  const [cCan, cCtx] = makeCanvas(512, 512);
  const [rCan, rCtx] = makeCanvas(512, 512);
  const [bCan, bCtx] = makeCanvas(512, 512);
  const rand = makePrng(4001);

  // Base weathered warm-charcoal asphalt
  cCtx.fillStyle = '#2d3138';
  cCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#d6d6d6'; // Rough matte aggregate (~0.84)
  rCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle longitudinal tire-track wear lanes (slightly darker & smoother)
  for (const tx of [105, 190, 322, 407]) {
    const gradC = cCtx.createLinearGradient(tx - 32, 0, tx + 32, 0);
    gradC.addColorStop(0, 'rgba(20, 22, 26, 0)');
    gradC.addColorStop(0.5, 'rgba(18, 20, 24, 0.36)');
    gradC.addColorStop(1, 'rgba(20, 22, 26, 0)');
    cCtx.fillStyle = gradC;
    cCtx.fillRect(tx - 32, 0, 64, 512);

    const gradR = rCtx.createLinearGradient(tx - 30, 0, tx + 30, 0);
    gradR.addColorStop(0, 'rgba(128, 128, 128, 0)');
    gradR.addColorStop(0.5, 'rgba(72, 72, 72, 0.62)');
    gradR.addColorStop(1, 'rgba(128, 128, 128, 0)');
    rCtx.fillStyle = gradR;
    rCtx.fillRect(tx - 30, 0, 60, 512);
  }

  // Subtle damp/wet micro-sheen patches along gutter edges & wheel tracks (ULTRA/BALANCED)
  if (q.enableWetRoads) {
    for (let w = 0; w < 6; w++) {
      const wx = (w % 2 === 0 ? 78 : 378) + (rand() - 0.5) * 44;
      const wy = rand() * 512;
      const radius = 36 + rand() * 48;
      const wetGrad = rCtx.createRadialGradient(wx, wy, 4, wx, wy, radius);
      wetGrad.addColorStop(0, 'rgba(42, 42, 42, 0.72)');
      wetGrad.addColorStop(0.55, 'rgba(74, 74, 74, 0.42)');
      wetGrad.addColorStop(1, 'rgba(160, 160, 160, 0)');
      rCtx.fillStyle = wetGrad;
      rCtx.fillRect(wx - radius, wy - radius, radius * 2, radius * 2);

      // Damp asphalt also darkens slightly in albedo
      const tintGrad = cCtx.createRadialGradient(wx, wy, 4, wx, wy, radius);
      tintGrad.addColorStop(0, 'rgba(16, 18, 22, 0.34)');
      tintGrad.addColorStop(1, 'rgba(16, 18, 22, 0)');
      cCtx.fillStyle = tintGrad;
      cCtx.fillRect(wx - radius, wy - radius, radius * 2, radius * 2);
    }
  }

  // Fine mineral aggregate stone speckle (color + bump height)
  for (let i = 0; i < 16000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + (rand() > 0.85 ? 1.6 : 0.8);
    const v = 30 + Math.floor(rand() * 44);
    cCtx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    cCtx.fillRect(x, y, s, s);

    const bv = 92 + Math.floor(rand() * 72);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  // Subtle asphalt repair patches & tar seams
  for (let p = 0; p < 4; p++) {
    const px = rand() * 422;
    const py = rand() * 422;
    const pw = 40 + rand() * 55;
    const ph = 35 + rand() * 60;
    cCtx.fillStyle = `rgba(34, 37, 43, ${0.35 + rand() * 0.2})`;
    cCtx.fillRect(px, py, pw, ph);
    cCtx.strokeStyle = 'rgba(18, 20, 24, 0.55)';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(px, py, pw, ph);
    bCtx.strokeStyle = '#525252';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(px, py, pw, ph);
  }

  const cScaled = scaleCanvasIfNeeded(cCan, size);
  const rScaled = scaleCanvasIfNeeded(rCan, size);
  const bScaled = scaleCanvasIfNeeded(bCan, size);

  const map = configureTex(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = configureTex(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = configureTex(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 2.35,
    aoStrength: 1.3,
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
 * Tileable Midtown concrete pedestrian sidewalk flags with crisp expansion joints,
 * surface grit, and curb darkening along edges.
 */
export function createSidewalkConcreteTextures(
  repeatX = 4,
  repeatY = 3,
  quality: QualityPreset = 'ULTRA'
): PBRTextureSet {
  const q = getQualityTextureParams(quality);
  const size = Math.max(128, Math.round(512 * q.resolutionScale));
  const [cCan, cCtx] = makeCanvas(512, 512);
  const [rCan, rCtx] = makeCanvas(512, 512);
  const [bCan, bCtx] = makeCanvas(512, 512);
  const rand = makePrng(5107);

  cCtx.fillStyle = '#8b8d8e';
  cCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, 512);

  const tiles = 8;
  const step = 512 / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 128 + Math.floor((rand() - 0.5) * 20);
      const warm = Math.floor((rand() - 0.4) * 8);
      cCtx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.5)}, ${shade - warm * 0.3})`;
      cCtx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);

      const rv = 185 + Math.floor((rand() - 0.5) * 32);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(tx * step + 2, ty * step + 2, step - 4, step - 4);
    }
  }

  // Expansion joints
  cCtx.strokeStyle = '#53565a';
  cCtx.lineWidth = 3;
  bCtx.strokeStyle = '#404040';
  bCtx.lineWidth = 4;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, 512);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(512, p);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, 512);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(512, p);
    bCtx.stroke();
  }

  // Subtle concrete weathering grain
  for (let i = 0; i < 6500; i++) {
    const v = 100 + Math.floor(rand() * 56);
    cCtx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    cCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }

  const cScaled = scaleCanvasIfNeeded(cCan, size);
  const rScaled = scaleCanvasIfNeeded(rCan, size);
  const bScaled = scaleCanvasIfNeeded(bCan, size);

  const map = configureTex(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = configureTex(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = configureTex(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 2.1,
    aoStrength: 1.55,
    aoMin: 0.56,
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
 * Architectural flamed granite pavers for the Central Midtown Tower Plaza.
 */
export function createPlazaGraniteTextures(
  repeatX = 12,
  repeatY = 10,
  quality: QualityPreset = 'ULTRA'
): PBRTextureSet {
  const q = getQualityTextureParams(quality);
  const size = Math.max(128, Math.round(512 * q.resolutionScale));
  const [cCan, cCtx] = makeCanvas(512, 512);
  const [rCan, rCtx] = makeCanvas(512, 512);
  const [bCan, bCtx] = makeCanvas(512, 512);
  const rand = makePrng(6203);

  cCtx.fillStyle = '#3b414a';
  cCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, 512, 512);

  const cols = 4;
  const rows = 8;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let ry = 0; ry < rows; ry++) {
    const off = (ry % 2) * (cw * 0.5);
    for (let cx = -1; cx <= cols; cx++) {
      const shade = 74 + Math.floor((rand() - 0.5) * 18);
      cCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      cCtx.fillRect(cx * cw + off + 2, ry * ch + 2, cw - 4, ch - 4);
      const rv = 115 + Math.floor((rand() - 0.5) * 35);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(cx * cw + off + 2, ry * ch + 2, cw - 4, ch - 4);
      bCtx.fillStyle = '#a4a4a4';
      bCtx.fillRect(cx * cw + off + 2, ry * ch + 2, cw - 4, ch - 4);
    }
  }

  for (let i = 0; i < 6000; i++) {
    const v = 50 + Math.floor(rand() * 80);
    cCtx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.16)`;
    cCtx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }

  const cScaled = scaleCanvasIfNeeded(cCan, size);
  const rScaled = scaleCanvasIfNeeded(rCan, size);
  const bScaled = scaleCanvasIfNeeded(bCan, size);

  const map = configureTex(cScaled, repeatX, repeatY, true, q.anisotropy);
  const roughnessMap = configureTex(rScaled, repeatX, repeatY, false, q.anisotropy);
  const bumpMap = configureTex(bScaled, repeatX, repeatY, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 2.0,
    aoStrength: 1.5,
    aoMin: 0.58,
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
 * Tileable tar-and-gravel roof membrane texture with seam lines and subtle pooling.
 */
export function createRoofBallastTexture(): THREE.CanvasTexture {
  const size = 512;
  const [cCan, cCtx] = makeCanvas(size, size);
  const rand = makePrng(7309);

  cCtx.fillStyle = '#4e5259';
  cCtx.fillRect(0, 0, size, size);

  // Rolled bitumen seam strips
  cCtx.fillStyle = '#42464d';
  for (let y = 0; y < size; y += 64) {
    cCtx.fillRect(0, y, size, 4);
  }

  // Fine gravel ballast texture
  for (let i = 0; i < 9000; i++) {
    const v = 60 + Math.floor(rand() * 48);
    cCtx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    cCtx.fillRect(rand() * size, rand() * size, 2.2, 2.2);
  }

  // Subtle dirt/water stain patches
  for (let i = 0; i < 6; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 35 + rand() * 55;
    const g = cCtx.createRadialGradient(px, py, 4, px, py, r);
    g.addColorStop(0, 'rgba(30, 32, 36, 0.35)');
    g.addColorStop(1, 'rgba(30, 32, 36, 0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  // Crisp concrete parapet coping rim around texture border
  cCtx.strokeStyle = '#777b82';
  cCtx.lineWidth = 14;
  cCtx.strokeRect(7, 7, size - 14, size - 14);

  return configureTex(cCan, 1, 1, true, 4);
}

/**
 * Tileable seamless masonry/limestone micro-grain map used inside GLSL InteriorMappedMaterial
 * so brick, limestone, and concrete frames look tactile instead of flat CSS solid fills.
 */
export function createMasonryGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const [cCan, cCtx] = makeCanvas(size, size);
  const rand = makePrng(8419);

  cCtx.fillStyle = '#cfcfcf';
  cCtx.fillRect(0, 0, size, size);

  // Subtle running-bond stone/brick courses
  const rows = 16;
  const rh = size / rows;
  const bw = 32;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let x = -bw; x < size; x += bw) {
      const shade = 195 + Math.floor((rand() - 0.5) * 42);
      cCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
      cCtx.fillRect(x + off + 1, r * rh + 1, bw - 2, rh - 2);
    }
  }
  for (let i = 0; i < 4500; i++) {
    const v = 160 + Math.floor(rand() * 75);
    cCtx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    cCtx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  return configureTex(cCan, 1, 1, false, 4);
}

/**
 * High-detail 4x4 (16 room) photorealistic interior room atlas (1024x1024)
 * with realistic suspended ceiling grid troffers, drawn venetian blinds, wooden/carpet floors,
 * partition walls, and varied evening lighting (mix of unlit twilight, warm amber, cool LED).
 */
export function createInteriorAtlasV2(): THREE.CanvasTexture {
  const size = 1024;
  const cells = 4;
  const cs = size / cells;
  const [cCan, ctx] = makeCanvas(size, size);
  const rand = makePrng(9917);

  for (let ry = 0; ry < cells; ry++) {
    for (let rx = 0; rx < cells; rx++) {
      const x0 = rx * cs;
      const y0 = ry * cs;
      const idx = ry * cells + rx;

      // Realistic occupancy distribution: ~50% dark/dim, ~35% warm amber, ~15% cool LED office
      const mode =
        idx % 5 === 0 || idx === 1 || idx === 6 || idx === 11
          ? 'dark'
          : idx % 7 === 2 || idx === 13
            ? 'cool'
            : 'warm';

      // Back wall gradient from shaded ceiling corner -> warm core -> dark floor
      const g = ctx.createLinearGradient(x0, y0, x0, y0 + cs);
      if (mode === 'warm') {
        g.addColorStop(0, '#544334');
        g.addColorStop(0.28, '#9e7e5c');
        g.addColorStop(0.68, '#7a5d42');
        g.addColorStop(1, '#2b211a');
      } else if (mode === 'cool') {
        g.addColorStop(0, '#364657');
        g.addColorStop(0.28, '#6e8ead');
        g.addColorStop(0.68, '#4c6580');
        g.addColorStop(1, '#1d2733');
      } else {
        g.addColorStop(0, '#0d141f');
        g.addColorStop(0.45, '#192433');
        g.addColorStop(0.85, '#111924');
        g.addColorStop(1, '#080c12');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x0, y0, cs, cs);

      // Perspective ceiling plane (top 22%)
      ctx.fillStyle = mode === 'warm' ? '#6e5c4a' : mode === 'cool' ? '#495c70' : '#0f1620';
      ctx.fillRect(x0, y0, cs, cs * 0.2);

      // Recessed ceiling troffer fluorescent fixtures (authentic corporate office look!)
      if (mode !== 'dark') {
        const lampColor = mode === 'warm' ? '#fff0cf' : '#dff2ff';
        const haloColor = mode === 'warm' ? 'rgba(255, 224, 168, 0.32)' : 'rgba(180, 224, 255, 0.28)';
        for (const lx of [36, 140]) {
          ctx.fillStyle = haloColor;
          ctx.fillRect(x0 + lx - 6, y0 + 16, 92, 24);
          ctx.fillStyle = lampColor;
          ctx.fillRect(x0 + lx, y0 + 21, 80, 11);
        }
        // Secondary deeper ceiling row
        ctx.fillStyle = lampColor;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(x0 + 54, y0 + 44, 56, 6);
        ctx.fillRect(x0 + 148, y0 + 44, 56, 6);
        ctx.globalAlpha = 1.0;
      }

      // Perspective floor plane (bottom 18%)
      ctx.fillStyle = mode === 'warm' ? '#3d2c20' : mode === 'cool' ? '#24303e' : '#0a0f16';
      ctx.fillRect(x0, y0 + cs * 0.82, cs, cs * 0.18);

      // Vertical interior core column / wall partition silhouettes
      ctx.fillStyle = mode === 'dark' ? 'rgba(6, 10, 15, 0.82)' : 'rgba(22, 24, 29, 0.55)';
      if (idx % 3 !== 1) {
        ctx.fillRect(x0 + (idx % 2 === 0 ? 18 : cs - 42), y0 + cs * 0.2, 24, cs * 0.65);
      }
      // Office desks & chairs silhouette row
      ctx.fillRect(x0 + 28, y0 + cs * 0.68, cs - 56, cs * 0.16);
      if (mode !== 'dark') {
        // Chair backs & subtle monitors
        for (let d = 0; d < 3; d++) {
          ctx.fillStyle = 'rgba(20, 22, 28, 0.65)';
          ctx.fillRect(x0 + 44 + d * 64, y0 + cs * 0.58, 28, 34);
          if (rand() > 0.45) {
            ctx.fillStyle = 'rgba(176, 226, 255, 0.42)';
            ctx.fillRect(x0 + 50 + d * 64, y0 + cs * 0.62, 18, 12);
          }
        }
      }

      // Partial venetian blinds drawn down from top (authentic lived-in skyscraper facade variation!)
      const blindDrop = idx % 4 === 0 ? 0.48 : idx % 3 === 1 ? 0.25 : 0;
      if (blindDrop > 0) {
        const dropPx = Math.floor(cs * blindDrop);
        ctx.fillStyle = mode === 'dark' ? 'rgba(14, 20, 28, 0.62)' : 'rgba(32, 34, 38, 0.36)';
        ctx.fillRect(x0, y0, cs, dropPx);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (let by = 6; by < dropPx; by += 8) {
          ctx.fillRect(x0, y0 + by, cs, 2);
        }
      }
    }
  }

  return configureTex(cCan, 1, 1, true, 4);
}

/**
 * Generates ultra-clean architectural low-iron glass pane bump + roughness maps
 * for the central Avengers Tower (NO baked fake yellow squares — real 3D mullions & interiors shine through!).
 */
export function createTowerGlassPaneMaps(quality: QualityPreset = 'ULTRA'): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
} {
  const q = getQualityTextureParams(quality);
  const size = Math.max(128, Math.round(512 * q.resolutionScale));
  const [rCan, rCtx] = makeCanvas(512, 512);
  const [bCan, bCtx] = makeCanvas(512, 512);
  const rand = makePrng(31415);

  rCtx.fillStyle = '#0e0e0e'; // Glossy architectural float glass (~0.055 roughness)
  rCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 12;
  const cw = 512 / cols;
  const ch = 512 / rows;

  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      // Subtle pane-to-pane glass oil-canning warp normal shift (makes curved skyscrapers look photoreal!)
      const bVal = 118 + Math.floor((rand() - 0.5) * 20);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(cx * cw + 2, ry * ch + 2, cw - 4, ch - 4);

      const rVal = 10 + Math.floor(rand() * 14);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(cx * cw + 2, ry * ch + 2, cw - 4, ch - 4);
    }
  }

  // Dark silicone structural glazing gasket joints
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 3;
  rCtx.strokeStyle = '#5c5c5c';
  rCtx.lineWidth = 3;
  for (let i = 0; i <= cols; i++) {
    bCtx.beginPath();
    bCtx.moveTo(i * cw, 0);
    bCtx.lineTo(i * cw, 512);
    bCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(i * cw, 0);
    rCtx.lineTo(i * cw, 512);
    rCtx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    bCtx.beginPath();
    bCtx.moveTo(0, j * ch);
    bCtx.lineTo(512, j * ch);
    bCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, j * ch);
    rCtx.lineTo(512, j * ch);
    rCtx.stroke();
  }

  const rScaled = scaleCanvasIfNeeded(rCan, size);
  const bScaled = scaleCanvasIfNeeded(bCan, size);
  const roughnessMap = configureTex(rScaled, 3, 5, false, q.anisotropy);
  const bumpMap = configureTex(bScaled, 3, 5, false, q.anisotropy);
  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(bScaled, {
    normalStrength: 1.55,
    aoStrength: 1.25,
    aoMin: 0.68,
    repeatX: 3,
    repeatY: 5,
    anisotropy: q.anisotropy,
  });

  return {
    roughnessMap,
    bumpMap,
    normalMap,
    aoMap,
    dispose: () => {
      roughnessMap.dispose();
      bumpMap.dispose();
      disposeNA();
    },
  };
}

/**
 * Generates subtle tileable cedar stave wood map for classic NYC rooftop water towers.
 */
export function createCedarWaterTowerTexture(): THREE.CanvasTexture {
  const size = 128;
  const [cCan, ctx] = makeCanvas(size, size);
  const rand = makePrng(2287);
  ctx.fillStyle = '#73543d';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 6) {
    const t = Math.floor((rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${115 + t},${84 + Math.floor(t * 0.75)},${61 + Math.floor(t * 0.55)})`;
    ctx.fillRect(x, 0, 5, size);
  }
  // Iron tension hoops
  ctx.fillStyle = '#2c2f34';
  for (const hy of [24, 52, 78, 102]) {
    ctx.fillRect(0, hy, size, 3);
  }
  return configureTex(cCan, 2, 1, true, 4);
}
