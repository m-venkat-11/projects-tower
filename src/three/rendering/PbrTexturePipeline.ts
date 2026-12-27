import * as THREE from 'three';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import type { QualityPreset } from '../../types/worldport';

export interface QualityTextureParams {
  preset: QualityPreset;
  resolutionScale: number;
  anisotropy: number;
  enableNormalMaps: boolean;
  enableAOMaps: boolean;
  enableWetRoads: boolean;
}

export function getQualityTextureParams(preset: QualityPreset): QualityTextureParams {
  switch (preset) {
    case 'LITE':
      return {
        preset,
        resolutionScale: 0.25,
        anisotropy: 1,
        enableNormalMaps: false,
        enableAOMaps: false,
        enableWetRoads: false,
      };
    case 'BALANCED':
      return {
        preset,
        resolutionScale: 0.5,
        anisotropy: 4,
        enableNormalMaps: true,
        enableAOMaps: true,
        enableWetRoads: true,
      };
    case 'ULTRA':
    default:
      return {
        preset: 'ULTRA',
        resolutionScale: 1,
        anisotropy: 8,
        enableNormalMaps: true,
        enableAOMaps: true,
        enableWetRoads: true,
      };
  }
}

export interface NormalAndAOMaps {
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
}

export interface HeightConversionOptions {
  normalStrength?: number;
  aoStrength?: number;
  aoMin?: number;
  repeatX?: number;
  repeatY?: number;
  anisotropy?: number;
}

/**
 * Pure Sobel tangent-space normal + cavity ambient occlusion synthesis from a
 * grayscale height buffer [0..255]. Works seamlessly in both WebGL runtimes and
 * headless Node/Vitest tests.
 */
export function synthesizeNormalAndAOBuffers(
  heightLuminance: Uint8Array,
  width: number,
  height: number,
  options: { normalStrength?: number; aoStrength?: number; aoMin?: number } = {}
): { normalData: Uint8Array; aoData: Uint8Array } {
  const normalStrength = options.normalStrength ?? 2.2;
  const aoStrength = options.aoStrength ?? 1.45;
  const aoMin = options.aoMin ?? 0.52;

  const pixelCount = width * height;
  const normalData = new Uint8Array(pixelCount * 4);
  const aoData = new Uint8Array(pixelCount * 4);

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % width) + width) % width;
    const wy = ((y % height) + height) % height;
    return heightLuminance[wy * width + wx] / 255;
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // 3x3 Sobel filter for continuous, noise-resistant tangent-space normals
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const c = sampleH(x, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * normalStrength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * normalStrength;

      // Right-handed tangent-space (+X right, +Y up/canvas-top, +Z outward)
      const nx = -dX;
      const ny = dY;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const outIdx = (y * width + x) * 4;
      normalData[outIdx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      normalData[outIdx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      normalData[outIdx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      normalData[outIdx + 3] = 255;

      // Multi-ring cavity ambient occlusion: only occludes recessed seams/crevices
      const nearAvg = (t + b + l + r) * 0.25;
      const farAvg =
        (sampleH(x - 3, y) +
          sampleH(x + 3, y) +
          sampleH(x, y - 3) +
          sampleH(x, y + 3) +
          sampleH(x - 2, y - 2) +
          sampleH(x + 2, y + 2) +
          sampleH(x - 2, y + 2) +
          sampleH(x + 2, y - 2)) /
        8;

      const cavityDelta = Math.max(0, nearAvg - c) * 0.65 + Math.max(0, farAvg - c) * 0.35;
      const ao = Math.max(aoMin, Math.min(1, 1 - cavityDelta * aoStrength));
      const aoByte = Math.round(ao * 255);
      aoData[outIdx] = aoByte;
      aoData[outIdx + 1] = aoByte;
      aoData[outIdx + 2] = aoByte;
      aoData[outIdx + 3] = 255;
    }
  }

  return { normalData, aoData };
}

function buildDataTexture(
  data: Uint8Array,
  width: number,
  height: number,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.channel = 0;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a 2D heightmap HTMLCanvasElement into paired tangent-space normalMap
 * and crevice aoMap DataTextures with proper mipmapping and UV tiling.
 */
export function buildNormalAndAOMapsFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  options: HeightConversionOptions = {}
): NormalAndAOMaps {
  const width = heightCanvas.width;
  const height = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for normal/AO extraction');
  }

  const rgba = ctx.getImageData(0, 0, width, height).data;
  const luminance = new Uint8Array(width * height);
  for (let i = 0; i < luminance.length; i++) {
    const p = i * 4;
    luminance[i] = Math.round(rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114);
  }

  const { normalData, aoData } = synthesizeNormalAndAOBuffers(luminance, width, height, options);
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  const anisotropy = options.anisotropy ?? 8;

  const normalMap = buildDataTexture(normalData, width, height, repeatX, repeatY, anisotropy);
  const aoMap = buildDataTexture(aoData, width, height, repeatX, repeatY, anisotropy);

  return {
    normalMap,
    aoMap,
    dispose: () => {
      normalMap.dispose();
      aoMap.dispose();
    },
  };
}

/**
 * Synthesizes fine anisotropic brushed titanium / aluminum normal + roughness + AO
 * maps for structural mullions, exoskeletal columns, and tower trim.
 */
export function createBrushedMetalMaps(
  repeatX = 3,
  repeatY = 6,
  anisotropy = 8
): {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
  dispose: () => void;
} {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  const hCanvas = document.createElement('canvas');
  rCanvas.width = hCanvas.width = size;
  rCanvas.height = hCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const hCtx = hCanvas.getContext('2d')!;

  rCtx.fillStyle = '#484848'; // Base brushed titanium roughness (~0.28)
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#828282';
  hCtx.fillRect(0, 0, size, size);

  let s = 1337;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  // Horizontal directional brushed hairline grain
  for (let y = 0; y < size; y++) {
    const band = Math.floor((rand() - 0.5) * 26);
    const rv = Math.max(44, Math.min(118, 72 + band));
    const hv = Math.max(100, Math.min(165, 130 + band));
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, size, 1);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(0, y, size, 1);

    // Subtle localized micro-scratches
    if (rand() < 0.22) {
      const sx = rand() * size;
      const len = 24 + rand() * 88;
      hCtx.fillStyle = rand() > 0.5 ? '#a8a8a8' : '#585858';
      hCtx.fillRect(sx, y, len, 1);
    }
  }

  // Subtle architectural panel seam every 64px vertically
  for (const sy of [0, 128]) {
    hCtx.fillStyle = '#363636';
    hCtx.fillRect(0, sy, size, 2);
    rCtx.fillStyle = '#929292';
    rCtx.fillRect(0, sy, size, 2);
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = anisotropy;
  roughnessMap.needsUpdate = true;

  const { normalMap, aoMap, dispose: disposeNA } = buildNormalAndAOMapsFromHeightCanvas(hCanvas, {
    normalStrength: 1.45,
    aoStrength: 1.15,
    aoMin: 0.72,
    repeatX,
    repeatY,
    anisotropy,
  });

  return {
    roughnessMap,
    normalMap,
    aoMap,
    dispose: () => {
      roughnessMap.dispose();
      disposeNA();
    },
  };
}

let sharedKtx2Loader: KTX2Loader | null = null;
const ktx2TextureCache = new Map<string, Promise<THREE.CompressedTexture | null>>();

/**
 * Configures the shared Three.js KTX2Loader pointing at local /basis/ WASM
 * transcoder binaries bundled in public/basis/.
 */
export function ensureKtx2Loader(renderer: THREE.WebGLRenderer, transcoderPath = '/basis/'): KTX2Loader {
  if (!sharedKtx2Loader) {
    sharedKtx2Loader = new KTX2Loader().setTranscoderPath(transcoderPath);
  }
  sharedKtx2Loader.detectSupport(renderer);
  return sharedKtx2Loader;
}

/**
 * Loads and caches a GPU-compressed KTX2 texture when available, returning null
 * cleanly if uninitialized or missing so procedural PBR maps act as fallback.
 */
export function loadKtx2Texture(
  url: string,
  options: { srgb?: boolean; repeatX?: number; repeatY?: number; anisotropy?: number } = {}
): Promise<THREE.CompressedTexture | null> {
  if (!sharedKtx2Loader) {
    return Promise.resolve(null);
  }
  const existing = ktx2TextureCache.get(url);
  if (existing) return existing;

  const loader = sharedKtx2Loader;
  const promise = new Promise<THREE.CompressedTexture | null>((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        if (options.repeatX && options.repeatY) {
          tex.repeat.set(options.repeatX, options.repeatY);
        }
        tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.anisotropy = options.anisotropy ?? 4;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      () => resolve(null)
    );
  });

  ktx2TextureCache.set(url, promise);
  return promise;
}
