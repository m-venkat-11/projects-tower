/**
 * Fetches curated open-licensed Polyfork (CC BY 4.0) 3D models for:
 *  - Tower Interiors (`public/models/interior/*.glb`)
 *  - Manhattan City Landmarks & Waterfront Props (`public/models/city/*.glb`)
 * Normalizes every asset (centered XZ, grounded `y >= 0`, calibrated PBR roughness/metalness,
 * preserved `COLOR_0` vertex colors, quantized + Meshopt-compressed) for crisp 60fps web loading.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO(fetch)
  .setAllowNetwork(true)
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const CACHE_DIR = path.resolve('.cache/vendor-glbs');
const INTERIOR_OUT = path.resolve('public/models/interior');
const CITY_OUT = path.resolve('public/models/city');
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(INTERIOR_OUT, { recursive: true });
fs.mkdirSync(CITY_OUT, { recursive: true });

const INTERIOR_ASSETS = {
  sofa: 'https://polyfork.dev/cdn/sofa-9c0e7e.glb',
  'lounge-armchair': 'https://polyfork.dev/cdn/lounge-armchair-5a72ca.glb',
  'lounge-sofa': 'https://polyfork.dev/cdn/lounge-sofa-c34b3e.glb',
  'boardroom-table': 'https://polyfork.dev/cdn/boardroom-table-d5d666.glb',
  'coffee-table': 'https://polyfork.dev/cdn/coffee-table-acc698.glb',
  'bench-desk': 'https://polyfork.dev/cdn/bench-desk-module-23c16f.glb',
  'office-desk': 'https://polyfork.dev/cdn/faculty-office-desk-a6575a.glb',
  'meeting-chair': 'https://polyfork.dev/cdn/meeting-chair-731ce0.glb',
  'arc-floor-lamp': 'https://polyfork.dev/cdn/arc-floor-lamp-fa0b5f.glb',
  'ceiling-pendant': 'https://polyfork.dev/cdn/ceiling-pendant-d21307.glb',
  'pendant-strip': 'https://polyfork.dev/cdn/pendant-strip-light-a7006f.glb',
  houseplant: 'https://polyfork.dev/cdn/floor-houseplant-8fad17.glb',
  'planter-divider': 'https://polyfork.dev/cdn/acoustic-planter-divider-3e9130.glb',
  'wall-art': 'https://polyfork.dev/cdn/framed-wall-art-d2c8a2.glb',
  'lift-door': 'https://polyfork.dev/cdn/lift-landing-door-0e2c02.glb',
  'directory-totem': 'https://polyfork.dev/cdn/office-directory-totem-619d45.glb',
  bookcase: 'https://polyfork.dev/cdn/alcove-bookcase-83894d.glb',
  'tv-screen': 'https://polyfork.dev/cdn/flat-screen-television-97b1f3.glb',
  'desk-monitor': 'https://polyfork.dev/cdn/desk-monitor-32cfce.glb',
  'desk-keyboard': 'https://polyfork.dev/cdn/desk-keyboard-6cd4d9.glb',
  'desk-mouse': 'https://polyfork.dev/cdn/desk-mouse-2c7d42.glb',
  'conference-cam': 'https://polyfork.dev/cdn/conference-camera-bar-419e10.glb',
  sculpture: 'https://polyfork.dev/cdn/beaux-arts-bronze-forecourt-11b847.glb',
};

const CITY_ASSETS = {
  flatiron: 'https://polyfork.dev/cdn/narrow-triangular-limestone-office-38e31c.glb',
  'grand-central': 'https://polyfork.dev/cdn/beaux-arts-rail-terminal-c901c5.glb',
  'bethesda-fountain': 'https://polyfork.dev/cdn/twin-stair-park-fountain-11802b.glb',
  'brooklyn-bridge': 'https://polyfork.dev/cdn/stone-towered-suspension-bridge-cc356f.glb',
  'manhattan-bridge': 'https://polyfork.dev/cdn/arched-portal-steel-double-7aac1c.glb',
  'park-bench': 'https://polyfork.dev/cdn/park-bench-dc8b62.glb',
  'globe-lamp': 'https://polyfork.dev/cdn/globe-lamp-346cb6.glb',
  'shade-tree': 'https://polyfork.dev/cdn/broad-canopy-shade-tree-e7c4a2.glb',
  'art-deco-tower': 'https://polyfork.dev/cdn/art-deco-setback-tower-b3a788.glb',
  'office-tower': 'https://polyfork.dev/cdn/office-tower-1538cc.glb',
  'city-bus': 'https://polyfork.dev/cdn/city-bus-49fd97.glb',
  'food-truck': 'https://polyfork.dev/cdn/food-truck-3c4e0e.glb',
};

function collectWorldMeshes(scene) {
  const list = [];
  const visit = (node, parentMat) => {
    const t = node.getTranslation();
    const r = node.getRotation();
    const s = node.getScale();
    const localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2])
    );
    const worldMat = parentMat.clone().multiply(localMat);
    const mesh = node.getMesh();
    if (mesh) list.push({ mesh, worldMat });
    for (const child of node.listChildren()) visit(child, worldMat);
  };
  for (const child of scene.listChildren()) visit(child, new THREE.Matrix4());
  return list;
}

function measureWorldBounds(worldMeshes) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const tmp = [0, 0, 0];
  for (const { mesh, worldMat } of worldMeshes) {
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, tmp);
        v.set(tmp[0], tmp[1], tmp[2]).applyMatrix4(worldMat);
        box.expandByPoint(v);
      }
    }
  }
  return box;
}

async function normalizeAndOptimize(srcDoc, name) {
  const srcScene = srcDoc.getRoot().listScenes()[0];
  if (!srcScene) throw new Error(`No scene in ${name}`);
  const worldMeshes = collectWorldMeshes(srcScene);
  if (worldMeshes.length === 0) throw new Error(`No meshes in ${name}`);

  const box = measureWorldBounds(worldMeshes);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  box.getSize(rawSize);
  box.getCenter(rawCenter);
  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  // Normalize every standalone GLB so max dimension = 1.0, bottom y = 0, centered XZ
  const scaleFactor = 1.0 / maxDim;
  const shiftMat = new THREE.Matrix4()
    .makeScale(scaleFactor, scaleFactor, scaleFactor)
    .multiply(new THREE.Matrix4().makeTranslation(-rawCenter.x, -box.min.y, -rawCenter.z));

  const outDoc = new Document();
  const buffer = outDoc.createBuffer();
  const outScene = outDoc.createScene(name);
  const rootNode = outDoc.createNode(name);
  const outMesh = outDoc.createMesh(name);
  rootNode.setMesh(outMesh);
  outScene.addChild(rootNode);

  const matCache = new Map();
  const texCache = new Map();
  const vecPos = new THREE.Vector3();
  const vecNorm = new THREE.Vector3();
  const normMat = new THREE.Matrix3();
  const tmp3 = [0, 0, 0];
  const tmp4 = [0, 0, 0, 1];
  const tmp2 = [0, 0];

  for (const { mesh, worldMat } of worldMeshes) {
    const totalMat = shiftMat.clone().multiply(worldMat);
    normMat.getNormalMatrix(totalMat);

    for (const srcPrim of mesh.listPrimitives()) {
      const posAttr = srcPrim.getAttribute('POSITION');
      if (!posAttr) continue;
      const count = posAttr.getCount();
      const posArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        posAttr.getElement(i, tmp3);
        vecPos.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(totalMat);
        posArr[i * 3] = vecPos.x;
        posArr[i * 3 + 1] = vecPos.y;
        posArr[i * 3 + 2] = vecPos.z;
      }

      const normAttr = srcPrim.getAttribute('NORMAL');
      const normArr = new Float32Array(count * 3);
      if (normAttr) {
        for (let i = 0; i < count; i++) {
          normAttr.getElement(i, tmp3);
          vecNorm.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix3(normMat).normalize();
          normArr[i * 3] = vecNorm.x;
          normArr[i * 3 + 1] = vecNorm.y;
          normArr[i * 3 + 2] = vecNorm.z;
        }
      } else {
        for (let i = 0; i < count; i++) normArr[i * 3 + 1] = 1;
      }

      const colorAttr = srcPrim.getAttribute('COLOR_0');
      const uvAttr = srcPrim.getAttribute('TEXCOORD_0');
      const srcMat = srcPrim.getMaterial();
      const matKey = `${srcMat?.getName() ?? 'm'}_${Boolean(colorAttr)}_${JSON.stringify(srcMat?.getBaseColorFactor() ?? [1, 1, 1, 1])}`;
      let outMat = matCache.get(matKey);
      if (!outMat) {
        outMat = outDoc.createMaterial(srcMat?.getName() || 'PolyforkMat');
        if (srcMat) {
          outMat
            .setBaseColorFactor(srcMat.getBaseColorFactor())
            .setRoughnessFactor(Math.min(0.76, Math.max(0.32, srcMat.getRoughnessFactor())))
            .setMetallicFactor(colorAttr ? Math.min(0.28, srcMat.getMetallicFactor()) : srcMat.getMetallicFactor())
            .setEmissiveFactor(srcMat.getEmissiveFactor())
            .setDoubleSided(srcMat.getDoubleSided());
          const tex = srcMat.getBaseColorTexture();
          if (tex) {
            let copied = texCache.get(tex);
            if (!copied) {
              copied = outDoc
                .createTexture(tex.getName() || 'Tex')
                .setMimeType(tex.getMimeType())
                .setImage(tex.getImage().slice());
              texCache.set(tex, copied);
            }
            outMat.setBaseColorTexture(copied);
          }
        } else {
          outMat.setBaseColorFactor([0.82, 0.85, 0.89, 1]).setRoughnessFactor(0.48).setMetallicFactor(0.18);
        }
        matCache.set(matKey, outMat);
      }

      const prim = outDoc
        .createPrimitive()
        .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(posArr).setBuffer(buffer))
        .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(normArr).setBuffer(buffer))
        .setMaterial(outMat);

      if (uvAttr) {
        const uvArr = new Float32Array(count * 2);
        for (let i = 0; i < count; i++) {
          uvAttr.getElement(i, tmp2);
          uvArr[i * 2] = tmp2[0];
          uvArr[i * 2 + 1] = tmp2[1];
        }
        prim.setAttribute('TEXCOORD_0', outDoc.createAccessor().setType('VEC2').setArray(uvArr).setBuffer(buffer));
      }

      if (colorAttr) {
        const cSize = colorAttr.getElementSize();
        const cArr = new Float32Array(count * cSize);
        for (let i = 0; i < count; i++) {
          colorAttr.getElement(i, tmp4);
          for (let k = 0; k < cSize; k++) cArr[i * cSize + k] = tmp4[k];
        }
        prim.setAttribute(
          'COLOR_0',
          outDoc.createAccessor().setType(cSize === 4 ? 'VEC4' : 'VEC3').setArray(cArr).setBuffer(buffer)
        );
      }

      const idxAttr = srcPrim.getIndices();
      if (idxAttr) {
        const idxCount = idxAttr.getCount();
        const typed = count > 65535 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
        for (let i = 0; i < idxCount; i++) typed[i] = idxAttr.getScalar(i);
        prim.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
      }

      outMesh.addPrimitive(prim);
    }
  }

  await outDoc.transform(
    dedup(),
    prune(),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  return io.writeBinary(outDoc);
}

async function processGroup(entries, outDir, label) {
  let totalBytes = 0;
  let ok = 0;
  let fail = 0;
  for (const [name, url] of Object.entries(entries)) {
    const cacheFile = path.join(CACHE_DIR, `asset_${name}.glb`);
    const outFile = path.join(outDir, `${name}.glb`);
    try {
      let srcDoc;
      if (fs.existsSync(cacheFile) && fs.statSync(cacheFile).size > 200) {
        srcDoc = await io.read(cacheFile);
      } else {
        srcDoc = await io.read(url);
        const rawBin = await io.writeBinary(srcDoc);
        fs.writeFileSync(cacheFile, rawBin);
      }
      const optimized = await normalizeAndOptimize(srcDoc, name);
      fs.writeFileSync(outFile, optimized);
      totalBytes += optimized.byteLength;
      ok++;
      console.log(`[${label}] ${name}.glb -> ${(optimized.byteLength / 1024).toFixed(1)} KB`);
    } catch (err) {
      fail++;
      console.error(`[${label}] FAILED ${name} (${url}):`, err.message);
    }
  }
  console.log(`\n${label} summary: ${ok} ok, ${fail} failed, total ${(totalBytes / 1024).toFixed(1)} KB\n`);
  return fail;
}

const f1 = await processGroup(INTERIOR_ASSETS, INTERIOR_OUT, 'INTERIOR');
const f2 = await processGroup(CITY_ASSETS, CITY_OUT, 'CITY');
if (f1 + f2 > 0) process.exit(1);
