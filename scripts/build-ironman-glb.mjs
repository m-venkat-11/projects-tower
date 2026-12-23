/**
 * Compiles & optimizes the LLIypuk CC-BY-4.0 Iron Man Mark 85 PBR model
 * (sourced from `xxjun9527/jarvis-holographic` MIT repo -> Sketchfab `8da781aa74024366844b36444c650d69`)
 * into a crisp, web-ready Meshopt-compressed GLB at `public/models/hero/ironman-mark85.glb`.
 *
 * Strips unstable external MR/gem clutter and bakes 4 explicit PBR materials directly into the GLB:
 *  - `IM_Armor_Red` (satin candy-crimson automotive armor)
 *  - `IM_Armor_Gold` (rich saturated metallic titanium-gold plates)
 *  - `IM_Armor_Gunmetal` (dark machined inner mechanical frame)
 *  - `IM_Core_Glow` (ONLY Arc Reactor, optical eye slits & palm repulsors)
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize, simplify, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;

const RAW_FILE = path.resolve('.cache/vendor-glbs/ironman-mark85-raw.glb');
const OUT_FILE = path.resolve('public/models/hero/ironman-mark85.glb');

if (!fs.existsSync(RAW_FILE)) {
  throw new Error('Missing .cache/vendor-glbs/ironman-mark85-raw.glb');
}

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

const srcDoc = await io.read(RAW_FILE);
const srcScene = srcDoc.getRoot().listScenes()[0];

const worldMeshes = [];
const walk = (node, parentMat) => {
  const matArr = node.getMatrix();
  let localMat;
  if (matArr) {
    localMat = new THREE.Matrix4().fromArray(matArr);
  } else {
    const t = node.getTranslation();
    const r = node.getRotation();
    const s = node.getScale();
    localMat = new THREE.Matrix4().compose(
      new THREE.Vector3(t[0], t[1], t[2]),
      new THREE.Quaternion(r[0], r[1], r[2], r[3]),
      new THREE.Vector3(s[0], s[1], s[2])
    );
  }
  const worldMat = parentMat.clone().multiply(localMat);
  const mesh = node.getMesh();
  if (mesh) worldMeshes.push({ mesh, worldMat });
  for (const child of node.listChildren()) walk(child, worldMat);
};
for (const child of srcScene.listChildren()) walk(child, new THREE.Matrix4());

// Measure bounds strictly over structural armor meshes (exclude glove gem dust)
const box = new THREE.Box3();
const v = new THREE.Vector3();
const tmp3 = [0, 0, 0];
for (const { mesh, worldMat } of worldMeshes) {
  for (const prim of mesh.listPrimitives()) {
    const mn = prim.getMaterial()?.getName() || '';
    if (mn !== 'Mat.1' && mn !== 'Mat.2' && mn !== 'material') continue;
    const pos = prim.getAttribute('POSITION');
    if (!pos) continue;
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, tmp3);
      v.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(worldMat);
      box.expandByPoint(v);
    }
  }
}

const size = new THREE.Vector3();
const center = new THREE.Vector3();
box.getSize(size);
box.getCenter(center);
const scaleFactor = 1.0 / Math.max(size.y, 0.001);
const shiftMat = new THREE.Matrix4()
  .makeScale(scaleFactor, scaleFactor, scaleFactor)
  .multiply(new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z));

const outDoc = new Document();
const buffer = outDoc.createBuffer('ironman');
const outScene = outDoc.createScene('IronMan_Mark85');
const rootNode = outDoc.createNode('IronMan_Suit');
outScene.addChild(rootNode);

// Calibrated Linear-RGB PBR Materials matching Mark III/IV warm gold, candy crimson, and brushed silver-titanium
const matRed = outDoc
  .createMaterial('IM_Armor_Red')
  .setBaseColorFactor([0.58, 0.018, 0.02, 1])
  .setMetallicFactor(0.36)
  .setRoughnessFactor(0.32)
  .setEmissiveFactor([0, 0, 0]);

const matGold = outDoc
  .createMaterial('IM_Armor_Gold')
  .setBaseColorFactor([0.84, 0.46, 0.026, 1])
  .setMetallicFactor(0.52)
  .setRoughnessFactor(0.26)
  .setEmissiveFactor([0, 0, 0]);

const matGunmetal = outDoc
  .createMaterial('IM_Armor_Gunmetal')
  .setBaseColorFactor([0.14, 0.16, 0.19, 1])
  .setMetallicFactor(0.74)
  .setRoughnessFactor(0.34)
  .setEmissiveFactor([0, 0, 0]);

const matGlow = outDoc
  .createMaterial('IM_Core_Glow')
  .setBaseColorFactor([0.92, 0.98, 1.0, 1])
  .setMetallicFactor(0.0)
  .setRoughnessFactor(0.12)
  .setEmissiveFactor([0.85, 0.96, 1.0]);

const buckets = new Map([
  ['IM_Armor_Red', { mat: matRed, pos: [], norm: [], idx: [], vertexOffset: 0 }],
  ['IM_Armor_Gold', { mat: matGold, pos: [], norm: [], idx: [], vertexOffset: 0 }],
  ['IM_Armor_Gunmetal', { mat: matGunmetal, pos: [], norm: [], idx: [], vertexOffset: 0 }],
  ['IM_Core_Glow', { mat: matGlow, pos: [], norm: [], idx: [], vertexOffset: 0 }],
]);

const normMat = new THREE.Matrix3();
const pA = new THREE.Vector3();
const pB = new THREE.Vector3();
const pC = new THREE.Vector3();
const nA = new THREE.Vector3();
const nB = new THREE.Vector3();
const nC = new THREE.Vector3();

for (const { mesh, worldMat } of worldMeshes) {
  const totalMat = shiftMat.clone().multiply(worldMat);
  normMat.getNormalMatrix(totalMat);

  for (const srcPrim of mesh.listPrimitives()) {
    const srcName = srcPrim.getMaterial()?.getName() || '';
    let targetKey = null;
    if (srcName === 'Mat.1') targetKey = 'IM_Armor_Red';
    else if (srcName === 'Mat.2') targetKey = 'IM_Armor_Gold';
    else if (srcName === 'material') targetKey = 'IM_Armor_Gunmetal';
    else if (srcName === 'material_3') targetKey = 'IM_Core_Glow';
    if (!targetKey) continue;

    const posAttr = srcPrim.getAttribute('POSITION');
    if (!posAttr) continue;
    const normAttr = srcPrim.getAttribute('NORMAL');
    const idxAttr = srcPrim.getIndices();
    const triTotal = idxAttr ? idxAttr.getCount() : posAttr.getCount();

    const readV = (vi, outP, outN) => {
      posAttr.getElement(vi, tmp3);
      outP.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix4(totalMat);
      if (normAttr) {
        normAttr.getElement(vi, tmp3);
        outN.set(tmp3[0], tmp3[1], tmp3[2]).applyMatrix3(normMat).normalize();
      } else {
        outN.set(0, 1, 0);
      }
    };

    const bucket = buckets.get(targetKey);
    for (let k = 0; k < triTotal; k += 3) {
      const i0 = idxAttr ? idxAttr.getScalar(k) : k;
      const i1 = idxAttr ? idxAttr.getScalar(k + 1) : k + 1;
      const i2 = idxAttr ? idxAttr.getScalar(k + 2) : k + 2;
      readV(i0, pA, nA);
      readV(i1, pB, nB);
      readV(i2, pC, nC);

      const off = bucket.vertexOffset;
      bucket.pos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, pC.x, pC.y, pC.z);
      bucket.norm.push(nA.x, nA.y, nA.z, nB.x, nB.y, nB.z, nC.x, nC.y, nC.z);
      bucket.idx.push(off, off + 1, off + 2);
      bucket.vertexOffset += 3;
    }
  }
}

for (const [key, b] of buckets.entries()) {
  if (b.vertexOffset === 0) continue;
  const mesh = outDoc.createMesh(key);
  const node = outDoc.createNode(key);
  node.setMesh(mesh);
  rootNode.addChild(node);

  const prim = outDoc
    .createPrimitive()
    .setAttribute('POSITION', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(b.pos)).setBuffer(buffer))
    .setAttribute('NORMAL', outDoc.createAccessor().setType('VEC3').setArray(new Float32Array(b.norm)).setBuffer(buffer))
    .setMaterial(b.mat);

  const typedIdx = b.vertexOffset > 65535 ? new Uint32Array(b.idx) : new Uint16Array(b.idx);
  prim.setIndices(outDoc.createAccessor().setType('SCALAR').setArray(typedIdx).setBuffer(buffer));
  mesh.addPrimitive(prim);
}

await outDoc.transform(
  weld({ tolerance: 0.0004 }),
  simplify({ simplifier: MeshoptSimplifier, ratio: 0.036, error: 0.0025 }),
  prune(),
  dedup(),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' })
);

let finalTris = 0;
for (const m of outDoc.getRoot().listMeshes()) {
  for (const p of m.listPrimitives()) finalTris += (p.getIndices()?.getCount() || 0) / 3;
}

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
const bin = await io.writeBinary(outDoc);
fs.writeFileSync(OUT_FILE, bin);
console.log(`Built clean 4-mat Mark 85 ${OUT_FILE}: ${finalTris} tris, ${(bin.byteLength / 1024).toFixed(1)} KB`);
