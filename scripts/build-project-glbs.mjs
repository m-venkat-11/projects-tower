import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

const OUT_DIR = path.resolve('public/models/projects');

function makeMatrix(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

function appendGeo(doc, buffer, mesh, geo, material, matrix = null) {
  const working = geo.clone();
  if (matrix) working.applyMatrix4(matrix);
  if (!working.getAttribute('normal')) working.computeVertexNormals();
  if (!working.getAttribute('uv')) {
    const posAttr = working.getAttribute('position');
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArr[i * 2] = (posAttr.getX(i) + posAttr.getZ(i)) * 0.4;
      uvArr[i * 2 + 1] = posAttr.getY(i) * 0.4;
    }
    working.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  }

  const posData = new Float32Array(working.getAttribute('position').array);
  const normData = new Float32Array(working.getAttribute('normal').array);
  const uvData = new Float32Array(working.getAttribute('uv').array);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posData).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normData).setBuffer(buffer))
    .setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(uvData).setBuffer(buffer))
    .setMaterial(material);

  const idxAttr = working.getIndex();
  if (idxAttr) {
    const arr = idxAttr.array;
    const typed = posData.length / 3 > 65535 ? new Uint32Array(arr) : new Uint16Array(arr);
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(typed).setBuffer(buffer));
  }

  mesh.addPrimitive(prim);
  working.dispose();
  geo.dispose();
}

function createMaterialLibrary(doc) {
  return {
    glassBlue: doc
      .createMaterial('Proj_GlassBlue')
      .setBaseColorFactor([0.16, 0.45, 0.72, 0.72])
      .setMetallicFactor(0.32)
      .setRoughnessFactor(0.08)
      .setAlphaMode('BLEND')
      .setDoubleSided(true),
    titanium: doc
      .createMaterial('Proj_Titanium')
      .setBaseColorFactor([0.74, 0.79, 0.85, 1.0])
      .setMetallicFactor(0.86)
      .setRoughnessFactor(0.24),
    darkSteel: doc
      .createMaterial('Proj_DarkSteel')
      .setBaseColorFactor([0.18, 0.23, 0.31, 1.0])
      .setMetallicFactor(0.82)
      .setRoughnessFactor(0.32),
    limestone: doc
      .createMaterial('Proj_Limestone')
      .setBaseColorFactor([0.78, 0.74, 0.69, 1.0])
      .setMetallicFactor(0.08)
      .setRoughnessFactor(0.62),
    oakWood: doc
      .createMaterial('Proj_OakWood')
      .setBaseColorFactor([0.48, 0.32, 0.2, 1.0])
      .setMetallicFactor(0.06)
      .setRoughnessFactor(0.55),
    iceGlow: doc
      .createMaterial('Proj_IceGlow')
      .setBaseColorFactor([0.55, 0.88, 1.0, 1.0])
      .setEmissiveFactor([0.38, 0.8, 0.98])
      .setMetallicFactor(0.2)
      .setRoughnessFactor(0.2),
    medBeacon: doc
      .createMaterial('Proj_MedBeacon')
      .setBaseColorFactor([0.96, 0.32, 0.42, 1.0])
      .setEmissiveFactor([0.9, 0.24, 0.34])
      .setRoughnessFactor(0.25),
    ivory: doc
      .createMaterial('Proj_Ivory')
      .setBaseColorFactor([0.92, 0.93, 0.96, 1.0])
      .setRoughnessFactor(0.35),
    emeraldGreenery: doc
      .createMaterial('Proj_Greenery')
      .setBaseColorFactor([0.22, 0.46, 0.29, 1.0])
      .setRoughnessFactor(0.78),
  };
}

async function writeOptimizedGLB(doc, filename) {
  await doc.transform(
    dedup(),
    prune(),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bytes = await io.writeBinary(doc);
  const fullPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(fullPath, bytes);
  console.log(`Generated ${fullPath} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
}

function createProjectDoc() {
  const doc = new Document();
  const buffer = doc.createBuffer('ProjectBuffer');
  const scene = doc.createScene('ProjectScene');
  const mats = createMaterialLibrary(doc);
  const addGroup = (name) => {
    const node = doc.createNode(name);
    const mesh = doc.createMesh(name);
    node.setMesh(mesh);
    scene.addChild(node);
    return mesh;
  };
  return { doc, buffer, mats, addGroup };
}

// =========================================================================
// 1. hospital.glb — Multi-Wing Clinical Campus (Zero overlaps, crisp details)
// =========================================================================
async function buildHospitalGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_AdminBase: Stepped campus podium + landscaped courtyards + entrance colonnade
  {
    const m = addGroup('Comp_AdminBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(3.35, 0.2, 2.35), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(3.05, 0.12, 2.1), mats.limestone, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.75, 0.05, 1.82), mats.oakWood, makeMatrix(0, 0.34, 0));
    // Courtyard planter beds at front-right
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.95, 0.08, 0.38), mats.emeraldGreenery, makeMatrix(0.85, 0.38, 0.72));
    // Front entrance portico pillars (cleanly aligned east of Emergency wing)
    for (const x of [0.22, 0.72, 1.22]) {
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.045, 0.055, 0.36, 10), mats.titanium, makeMatrix(x, 0.54, 0.94));
    }
  }

  // Comp_EmergencyWing: Flush ambulance porte-cochere + glazed triage bay + glowing cross
  {
    const m = addGroup('Comp_EmergencyWing');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.1, 0.08, 0.88), mats.limestone, makeMatrix(0, 0.04, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.94, 0.04, 0.74), mats.oakWood, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.0, 0.62, 0.8), mats.glassBlue, makeMatrix(0, 0.41, 0));
    for (const x of [-0.5, -0.17, 0.17, 0.5]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.045, 0.66, 0.84), mats.titanium, makeMatrix(x, 0.41, 0));
    }
    // Ambulance arrival overhang & illuminated medical cross
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.26, 0.07, 1.06), mats.titanium, makeMatrix(0, 0.75, 0.1));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.36, 0.09, 0.09), mats.medBeacon, makeMatrix(0, 0.83, 0.54));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.09, 0.09, 0.36), mats.medBeacon, makeMatrix(0, 0.83, 0.54));
  }

  // Comp_MainAtrium: Open-ended glazed circular rotunda + dual internal decks + dome skylight
  {
    const m = addGroup('Comp_MainAtrium');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.58, 0.62, 0.07, 22), mats.oakWood, makeMatrix(0, 0.05, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 22), mats.limestone, makeMatrix(0, 0.52, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.62, 0.68, 1.02, 24, 1, true), mats.glassBlue, makeMatrix(0, 0.53, 0));
    for (const y of [0.05, 0.52, 1.02]) {
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.67 - y * 0.04, 0.032, 8, 24), mats.titanium, makeMatrix(0, y, 0, Math.PI / 2, 0, 0));
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.035, 1.04, 0.04), mats.darkSteel, makeMatrix(Math.cos(a) * 0.65, 0.53, Math.sin(a) * 0.65, 0, -a, 0));
    }
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.62, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), mats.glassBlue, makeMatrix(0, 0.96, 0));
  }

  // Comp_PatientTower: 4-story hospital tower with interior warm floors & vertical fins
  {
    const m = addGroup('Comp_PatientTower');
    for (let lvl = 0; lvl < 4; lvl++) {
      const y = lvl * 0.36;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.02, 0.07, 0.88), mats.limestone, makeMatrix(0, y + 0.035, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.84, 0.04, 0.72), mats.oakWood, makeMatrix(0, y + 0.09, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.94, 0.27, 0.8), mats.glassBlue, makeMatrix(0, y + 0.21, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.06, 0.09, 0.92), mats.titanium, makeMatrix(0, 1.48, 0));
    for (const z of [-0.34, 0, 0.34]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.05, 1.48, 0.035), mats.titanium, makeMatrix(0, 0.74, z));
    }
  }

  // Comp_HelipadRoof: Cantilevered rooftop helipad truss & illuminated H pad
  {
    const m = addGroup('Comp_HelipadRoof');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.66, 0.56, 0.1, 24), mats.darkSteel, makeMatrix(0, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.66, 0.03, 8, 24), mats.titanium, makeMatrix(0, 0.08, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.RingGeometry(0.35, 0.43, 24), mats.iceGlow, makeMatrix(0, 0.06, 0, -Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.3, 0.02, 0.06), mats.iceGlow, makeMatrix(0, 0.065, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.06, 0.02, 0.3), mats.iceGlow, makeMatrix(-0.12, 0.065, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.06, 0.02, 0.3), mats.iceGlow, makeMatrix(0.12, 0.065, 0));
  }

  await writeOptimizedGLB(doc, 'hospital.glb');
}

// =========================================================================
// 2. ai-core.glb — Exposed Quantum Crystal Processor & Open Gimbal Frame
// =========================================================================
async function buildAICoreGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_ConsolePedestal
  {
    const m = addGroup('Comp_ConsolePedestal');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.38, 1.5, 0.2, 8), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.06, 1.2, 0.12, 8), mats.titanium, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.12, 0.028, 8, 32), mats.iceGlow, makeMatrix(0, 0.33, 0, Math.PI / 2, 0, 0));
  }

  // Comp_DataRing
  {
    const m = addGroup('Comp_DataRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.95, 0.07, 10, 32), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.8, 0.032, 8, 32), mats.iceGlow, makeMatrix(0, 0.06, 0, Math.PI / 2 + 0.18, 0, 0));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.12, 0.15, 0.18), mats.darkSteel, makeMatrix(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, 0, -a, 0));
    }
  }

  // Comp_QuantumCore: Open titanium containment gimbals + vertical pylons revealing sapphire core!
  {
    const m = addGroup('Comp_QuantumCore');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.52, 0), mats.glassBlue, makeMatrix(0, 0, 0));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.3, 0), mats.iceGlow, makeMatrix(0, 0, 0));
    // Open intersecting titanium gimbal containment rings
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.68, 0.032, 8, 28), mats.titanium, makeMatrix(0, 0, 0, 0.45, 0.4, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.68, 0.032, 8, 28), mats.titanium, makeMatrix(0, 0, 0, -0.45, -0.4, Math.PI / 2));
    // 4 slender vertical containment stanchions linking top & bottom cryogenic emitters
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6), mats.titanium, makeMatrix(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56));
    }
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.42, 0.58, 0.12, 12), mats.darkSteel, makeMatrix(0, -0.72, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.58, 0.42, 0.12, 12), mats.darkSteel, makeMatrix(0, 0.72, 0));
  }

  // Comp_AnalyticsFinL & Comp_AnalyticsFinR (Cleanly placed outside ring at X = +-1.22!)
  for (const name of ['Comp_AnalyticsFinL', 'Comp_AnalyticsFinR']) {
    const m = addGroup(name);
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.22, 1.32, 0.84), mats.darkSteel);
    for (const y of [-0.42, -0.14, 0.14, 0.42]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.28, 0.05, 0.9), mats.titanium, makeMatrix(0, y, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.05, 1.16, 0.1), mats.iceGlow, makeMatrix(0, 0, 0.43));
  }

  await writeOptimizedGLB(doc, 'ai-core.glb');
}

// =========================================================================
// 3. music-studio.glb — Spatial Audio Mastering Suite
// =========================================================================
async function buildMusicStudioGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_MixerConsole: Grounded desk chassis + faders + angled glass meter bridge + speaker pedestals
  {
    const m = addGroup('Comp_MixerConsole');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.2, 0.28, 1.36), mats.darkSteel, makeMatrix(0, 0.14, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 0.36, 1.4), mats.oakWood, makeMatrix(-1.08, 0.18, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 0.36, 1.4), mats.oakWood, makeMatrix(1.08, 0.18, 0));
    for (let f = -0.78; f <= 0.78; f += 0.195) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.045, 0.04, 0.5), mats.titanium, makeMatrix(f, 0.29, 0.22));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.065, 0.07, 0.1), mats.iceGlow, makeMatrix(f, 0.32, 0.16 + Math.sin(f * 3) * 0.14));
    }
    // Glass VU Meter Bridge + Monitor Tower Stand Supports
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.9, 0.26, 0.1), mats.glassBlue, makeMatrix(0, 0.39, -0.44, -0.32, 0, 0));
    for (const sx of [-0.78, 0.78]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.24, 0.32), mats.titanium, makeMatrix(sx, 0.38, -0.5));
    }
  }

  // Comp_SynthDeck: Cleanly grounded synthesizer chassis with realistic keyboard & OLED wave display
  {
    const m = addGroup('Comp_SynthDeck');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.72, 0.14, 0.68), mats.titanium, makeMatrix(0, -0.02, 0, 0.14, 0, 0));
    // White natural keys (tight realistic pitch)
    for (let i = -10; i <= 10; i++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.056, 0.045, 0.3), mats.ivory, makeMatrix(i * 0.064, 0.045, 0.11, 0.14, 0, 0));
    }
    // Raised sharp/flat black keys
    for (let i = -9; i <= 9; i++) {
      if ((i + 12) % 7 === 2 || (i + 12) % 7 === 6) continue;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.034, 0.055, 0.18), mats.darkSteel, makeMatrix(i * 0.064 + 0.032, 0.075, 0.04, 0.14, 0, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.38, 0.04, 0.09), mats.iceGlow, makeMatrix(0, 0.08, -0.2, 0.14, 0, 0));
  }

  // Comp_SpeakerArray
  {
    const m = addGroup('Comp_SpeakerArray');
    for (const sx of [-0.78, 0.78]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.9, 0.54), mats.darkSteel, makeMatrix(sx, 0, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.17, 0.028, 10, 20), mats.titanium, makeMatrix(sx, -0.1, 0.28));
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.13, 0.05, 0.07, 16), mats.oakWood, makeMatrix(sx, -0.1, 0.25, Math.PI / 2, 0, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.085, 0.018, 8, 16), mats.iceGlow, makeMatrix(sx, 0.23, 0.28));
    }
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.78, 0.036, 8, 24, Math.PI), mats.titanium, makeMatrix(0, 0.44, 0));
  }

  await writeOptimizedGLB(doc, 'music-studio.glb');
}

// =========================================================================
// 4. commerce-hub.glb — Biophilic Geodesic Glass Campus (Zero buried mesh!)
// =========================================================================
async function buildCommerceHubGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_FulfillmentHub
  {
    const m = addGroup('Comp_FulfillmentHub');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.5, 1.62, 0.2, 28), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.3, 1.38, 0.08, 28), mats.oakWood, makeMatrix(0, 0.24, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.42, 0.045, 6, 28), mats.emeraldGreenery, makeMatrix(0, 0.24, 0, Math.PI / 2, 0, 0));
  }

  // Comp_CatalogDome: Grounded dome base + transparent conservatory hemisphere + titanium geodesic ribs!
  {
    const m = addGroup('Comp_CatalogDome');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.76, 0.8, 0.12, 20), mats.limestone, makeMatrix(0, 0.06, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.62, 0.62, 0.05, 18), mats.oakWood, makeMatrix(0, 0.15, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.74, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.glassBlue, makeMatrix(0, 0.1, 0));
    // Structural geodesic meridian ribs hugging exterior
    for (let r = 0; r < 3; r++) {
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.75, 0.025, 6, 24, Math.PI), mats.titanium, makeMatrix(0, 0.1, 0, 0, (r / 3) * Math.PI, 0));
    }
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.76, 0.035, 8, 24), mats.titanium, makeMatrix(0, 0.12, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.24, 0.025, 8, 16), mats.iceGlow, makeMatrix(0, 0.82, 0, Math.PI / 2, 0, 0));
  }

  // Comp_StorefrontPavilion
  {
    const m = addGroup('Comp_StorefrontPavilion');
    for (let lvl = 0; lvl < 3; lvl++) {
      const y = lvl * 0.34;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.04, 0.065, 0.84), mats.limestone, makeMatrix(0, y + 0.03, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.94, 0.26, 0.72), mats.glassBlue, makeMatrix(0, y + 0.19, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.06, 0.07, 0.84), mats.emeraldGreenery, makeMatrix(0, 1.05, 0));
  }

  // Comp_CheckoutAtrium (Clean skybridge span linking Dome & Pavilion)
  {
    const m = addGroup('Comp_CheckoutAtrium');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.05, 0.22, 0.38), mats.glassBlue);
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.1, 0.05, 0.42), mats.titanium, makeMatrix(0, 0.13, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.1, 0.05, 0.42), mats.titanium, makeMatrix(0, -0.13, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16), mats.iceGlow);
  }

  await writeOptimizedGLB(doc, 'commerce-hub.glb');
}

// =========================================================================
// 5. library-center.glb — Non-Intersecting Rotunda, Archive Stacks & Theater
// =========================================================================
async function buildLibraryCenterGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_KnowledgePlaza
  {
    const m = addGroup('Comp_KnowledgePlaza');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.55, 1.66, 0.18, 32), mats.limestone, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.44, 0.08, 32), mats.oakWood, makeMatrix(0, 0.22, 0));
    appendGeo(doc, buffer, m, new THREE.RingGeometry(0.98, 1.14, 32), mats.glassBlue, makeMatrix(0, 0.27, 0, -Math.PI / 2, 0, 0));
  }

  // Comp_LibraryAtrium (Compact r=0.64 central glass reading rotunda clearing both flanking wings!)
  {
    const m = addGroup('Comp_LibraryAtrium');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.62, 0.66, 1.12, 22, 1, true), mats.glassBlue, makeMatrix(0, 0.56, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.54, 0.56, 0.06, 20), mats.oakWood, makeMatrix(0, 0.52, 0));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.035, 1.14, 0.06), mats.titanium, makeMatrix(Math.cos(a) * 0.64, 0.56, Math.sin(a) * 0.64, 0, -a, 0));
    }
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.64, 0.045, 8, 24), mats.limestone, makeMatrix(0, 1.12, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.26, 0.032, 8, 20), mats.iceGlow, makeMatrix(0, 1.15, 0, Math.PI / 2, 0, 0));
  }

  // Comp_ArchiveStacks (Cleanly west wing, zero overlap with rotunda!)
  {
    const m = addGroup('Comp_ArchiveStacks');
    for (let s = 0; s < 4; s++) {
      const y = s * 0.28;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.055, 0.74), mats.oakWood, makeMatrix(0, y + 0.03, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.68, 0.21, 0.64), mats.glassBlue, makeMatrix(0, y + 0.16, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.78, 0.07, 0.76), mats.titanium, makeMatrix(0, 1.16, 0));
  }

  // Comp_LectureTheater (Cleanly east semicircular amphitheater wing!)
  {
    const m = addGroup('Comp_LectureTheater');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.64, 0.72, 0.48, 18, 1, false, 0, Math.PI), mats.limestone, makeMatrix(0, 0.24, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.66, 0.66, 0.07, 18, 1, false, 0, Math.PI), mats.oakWood, makeMatrix(0, 0.51, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.16, 0.05, 0.1), mats.iceGlow, makeMatrix(0, 0.48, -0.04));
  }

  await writeOptimizedGLB(doc, 'library-center.glb');
}

// =========================================================================
// 6. finance-vault.glb — Cleanly Separated Vault, Trading Floor & Clearing Tower
// =========================================================================
async function buildFinanceVaultGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_TreasuryBase
  {
    const m = addGroup('Comp_TreasuryBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(3.1, 0.2, 2.25), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.75, 0.12, 1.95), mats.limestone, makeMatrix(0, 0.26, 0));
    for (const x of [-1.05, -0.35, 0.35, 1.05]) {
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.05, 0.06, 0.56, 10), mats.titanium, makeMatrix(x, 0.54, 0.92));
    }
  }

  // Comp_VaultCore (Sculpted titanium vault drum + spoked locking door cleanly clear of colonnade)
  {
    const m = addGroup('Comp_VaultCore');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.54, 0.56, 0.88, 22), mats.darkSteel, makeMatrix(0, 0.44, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.56, 0.04, 8, 22), mats.titanium, makeMatrix(0, 0.44, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.26, 0.035, 8, 20), mats.iceGlow, makeMatrix(0, 0.44, 0.56));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.42, 0.04, 0.04), mats.titanium, makeMatrix(0, 0.44, 0.58));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.04, 0.42, 0.04), mats.titanium, makeMatrix(0, 0.44, 0.58));
  }

  // Comp_TradingFloor (Compact east glass trading hall)
  {
    const m = addGroup('Comp_TradingFloor');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.12, 0.58, 0.96), mats.glassBlue, makeMatrix(0, 0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.0, 0.05, 0.82), mats.oakWood, makeMatrix(0, 0.04, 0));
    for (const x of [-0.54, -0.18, 0.18, 0.54]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.045, 0.62, 1.0), mats.titanium, makeMatrix(x, 0.3, 0));
    }
  }

  // Comp_ClearingTower
  {
    const m = addGroup('Comp_ClearingTower');
    for (let lvl = 0; lvl < 4; lvl++) {
      const s = 1 - lvl * 0.09;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.8 * s, 0.26, 0.8 * s), mats.glassBlue, makeMatrix(0, lvl * 0.32 + 0.13, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.86 * s, 0.055, 0.86 * s), mats.titanium, makeMatrix(0, lvl * 0.32 + 0.28, 0));
    }
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.035, 0.1, 0.46, 8), mats.iceGlow, makeMatrix(0, 1.54, 0));
  }

  await writeOptimizedGLB(doc, 'finance-vault.glb');
}

// =========================================================================
// 7. worldport-tower.glb — Futuristic 3D Portfolio City & Skyscraper Model
// =========================================================================
async function buildWorldportTowerGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_CityPlinth');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.45, 1.56, 0.18, 28), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.32, 1.38, 0.06, 28), mats.glassBlue, makeMatrix(0, 0.21, 0));
    for (const [bx, bz, h] of [[-0.85, 0.52, 0.42], [0.88, 0.46, 0.36], [-0.74, -0.68, 0.5], [0.78, -0.62, 0.44]]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.32, h, 0.32), mats.limestone, makeMatrix(bx, 0.24 + h * 0.5, bz));
    }
  }
  {
    const m = addGroup('Comp_TowerSpine');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.36, 0.52, 1.35, 16), mats.glassBlue, makeMatrix(-0.08, 0.68, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.18, 1.48, 0.52), mats.titanium, makeMatrix(-0.34, 0.74, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.12, 0.16, 0.65, 12), mats.darkSteel, makeMatrix(-0.22, 1.55, 0));
  }
  {
    const m = addGroup('Comp_SkyDeck');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.95, 0.12, 0.58), mats.titanium, makeMatrix(0.24, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.88, 0.24, 0.5), mats.glassBlue, makeMatrix(0.24, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.96, 0.08, 0.58), mats.titanium, makeMatrix(0.24, 0.4, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.18, 0.028, 8, 20), mats.iceGlow, makeMatrix(-0.18, 0.26, 0.32));
  }
  {
    const m = addGroup('Comp_NavRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.74, 0.028, 8, 32), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.08, 0.06, 0.14), mats.titanium, makeMatrix(Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74, 0, -a, 0));
    }
  }

  await writeOptimizedGLB(doc, 'worldport-tower.glb');
}

// =========================================================================
// 8. gylphpad-controller.glb — Smartphone Wireless Touchpad & Air Mouse
// =========================================================================
async function buildGylphPadGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_ChargerDock');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.22, 1.34, 0.16, 24), mats.darkSteel, makeMatrix(0, 0.08, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.36, 0.14, 0.88), mats.titanium, makeMatrix(0, 0.22, -0.18, -0.25, 0, 0));
  }
  {
    const m = addGroup('Comp_PhoneBody');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.86, 0.1, 1.62), mats.titanium, makeMatrix(0, 0.05, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.78, 0.04, 1.54), mats.darkSteel, makeMatrix(0, 0.11, 0));
  }
  {
    const m = addGroup('Comp_TouchGlass');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.74, 0.04, 1.44), mats.glassBlue, makeMatrix(0, 0.02, 0));
    appendGeo(doc, buffer, m, new THREE.RingGeometry(0.18, 0.23, 24), mats.iceGlow, makeMatrix(0, 0.05, -0.12, -Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.02, 0.28), mats.iceGlow, makeMatrix(0, 0.045, 0.45));
  }
  {
    const m = addGroup('Comp_GyroGimbal');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.78, 0.032, 8, 28), mats.iceGlow, makeMatrix(0, 0, 0, 0.45, 0.2, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.64, 0.026, 8, 24), mats.titanium, makeMatrix(0, 0, 0, -0.35, 0, 0.5));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.18, 0), mats.iceGlow);
  }

  await writeOptimizedGLB(doc, 'gylphpad-controller.glb');
}

// =========================================================================
// 9. duelverse-arena.glb — Multiplayer Room & Mini-Game Platform
// =========================================================================
async function buildDuelVerseArenaGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_LobbyHub');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.52, 0.18, 8), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.2, 1.24, 0.05, 8), mats.titanium, makeMatrix(0, 0.2, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.24, 0.03, 8, 8), mats.iceGlow, makeMatrix(0, 0.24, 0, Math.PI / 2, 0, 0));
  }
  {
    const m = addGroup('Comp_PlayerPods');
    for (const px of [-0.74, 0.74]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.44, 0.72), mats.darkSteel, makeMatrix(px, 0.22, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.34, 0.06), mats.glassBlue, makeMatrix(px, 0.56, -0.22, -0.28, 0, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.36, 0.04, 0.12), mats.iceGlow, makeMatrix(px, 0.46, 0.14));
    }
  }
  {
    const m = addGroup('Comp_ScoreboardArch');
    for (const ax of [-0.92, 0.92]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 1.15, 0.2), mats.titanium, makeMatrix(ax, 0.57, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.92, 0.44, 0.16), mats.darkSteel, makeMatrix(0, 1.12, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.72, 0.3, 0.06), mats.glassBlue, makeMatrix(0, 1.12, 0.09));
  }
  {
    const m = addGroup('Comp_MiniGameHolo');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.38, 0), mats.iceGlow);
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.52, 0.025, 8, 24), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'duelverse-arena.glb');
}

// =========================================================================
// 10. digital-room.glb — Utility Organizer Desk & Multi-Link Vault
// =========================================================================
async function buildDigitalRoomGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_IndexCore');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.46, 0.18, 24), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.16, 1.22, 0.06, 24), mats.oakWood, makeMatrix(0, 0.21, 0));
  }
  {
    const m = addGroup('Comp_RoomDesk');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.95, 0.1, 0.96), mats.oakWood, makeMatrix(0, 0.54, 0.08));
    for (const lx of [-0.84, 0.84]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.1, 0.54, 0.84), mats.titanium, makeMatrix(lx, 0.27, 0.08));
    }
  }
  {
    const m = addGroup('Comp_LinkVault');
    for (let i = 0; i < 3; i++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.34, 0.42), mats.darkSteel, makeMatrix(-0.56 + i * 0.56, 0.18, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.36, 0.05, 0.04), mats.iceGlow, makeMatrix(-0.56 + i * 0.56, 0.22, 0.22));
    }
  }
  {
    const m = addGroup('Comp_MediaWall');
    for (const [mx, ry] of [[-0.64, 0.28], [0, 0], [0.64, -0.28]]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.56, 0.62, 0.06), mats.darkSteel, makeMatrix(mx, 0.34, -0.1, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.5, 0.04), mats.glassBlue, makeMatrix(mx, 0.34, -0.06, 0, ry, 0));
    }
  }

  await writeOptimizedGLB(doc, 'digital-room.glb');
}

// =========================================================================
// 11. meridian-news.glb — AI News Aggregation & Political Dashboard
// =========================================================================
async function buildMeridianNewsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_BroadcastDesk');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.54, 0.18, 24), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.95, 1.05, 0.36, 18, 1, false, -0.9, 1.8), mats.titanium, makeMatrix(0, 0.36, 0.12));
  }
  {
    const m = addGroup('Comp_TickerWall');
    for (const [wx, ry] of [[-0.68, 0.35], [0, 0], [0.68, -0.35]]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.78, 0.07), mats.darkSteel, makeMatrix(wx, 0.42, 0, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.66, 0.05), mats.glassBlue, makeMatrix(wx, 0.42, 0.03, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.46, 0.06, 0.04), mats.iceGlow, makeMatrix(wx, 0.64, 0.04, 0, ry, 0));
    }
  }
  {
    const m = addGroup('Comp_AIRadarTools');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.72, 0.48), mats.darkSteel, makeMatrix(0, 0.36, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.52, 0.08, 0.5), mats.iceGlow, makeMatrix(0, 0.56, 0));
  }
  {
    const m = addGroup('Comp_RefreshBeacon');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.05, 0.08, 0.52, 8), mats.titanium, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45), mats.glassBlue, makeMatrix(0, 0.58, 0, -Math.PI * 0.75, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.38, 0.025, 8, 24), mats.iceGlow, makeMatrix(0, 0.62, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'meridian-news.glb');
}

// =========================================================================
// 12. aego-emergency.glb — Healthcare Mobile Emergency Companion
// =========================================================================
async function buildAegoEmergencyGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_EmergencyBase');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.48, 0.18, 28), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.18, 1.24, 0.08, 28), mats.ivory, makeMatrix(0, 0.22, 0));
  }
  {
    const m = addGroup('Comp_EmergencyBeacon');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.58, 1.15, 0.42), mats.ivory, makeMatrix(0, 0.58, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.34, 0.1, 0.08), mats.medBeacon, makeMatrix(0, 0.9, 0.22));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.1, 0.34, 0.08), mats.medBeacon, makeMatrix(0, 0.9, 0.22));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.16, 0.22, 0.16, 16), mats.medBeacon, makeMatrix(0, 1.22, 0));
  }
  {
    const m = addGroup('Comp_ChatGlass');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.82, 0.98, 0.08), mats.glassBlue, makeMatrix(0, 0.5, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.12, 0.05), mats.iceGlow, makeMatrix(-0.08, 0.68, 0.05));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.12, 0.05), mats.ivory, makeMatrix(0.08, 0.44, 0.05));
  }
  {
    const m = addGroup('Comp_ThemeFrame');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.76, 0.04, 8, 28), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.52, 0.08, 0.52), mats.darkSteel, makeMatrix(-0.36, 0.05, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.52, 0.08, 0.52), mats.ivory, makeMatrix(0.36, 0.05, 0));
  }

  await writeOptimizedGLB(doc, 'aego-emergency.glb');
}

// =========================================================================
// 13. ad-evidence.glb — AI Advertising Claim Verification Platform
// =========================================================================
async function buildAdEvidenceGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_VerifyBase');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.4, 1.52, 0.18, 6), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.2, 1.28, 0.08, 6), mats.limestone, makeMatrix(0, 0.22, 0));
  }
  {
    const m = addGroup('Comp_SourcePillars');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.78, 0.24), mats.titanium, makeMatrix(Math.cos(a) * 0.85, 0.4, Math.sin(a) * 0.85, 0, -a, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.16, 0.12, 0.16), mats.iceGlow, makeMatrix(Math.cos(a) * 0.85, 0.84, Math.sin(a) * 0.85, 0, -a, 0));
    }
  }
  {
    const m = addGroup('Comp_ClaimPrism');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.46, 0), mats.glassBlue);
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.24, 0), mats.iceGlow);
  }
  {
    const m = addGroup('Comp_AuditLens');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.54, 0.05, 8, 28), mats.titanium);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.48, 0.48, 0.04, 24), mats.glassBlue, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'ad-evidence.glb');
}

// =========================================================================
// 14. v-vision-engine.glb — Interactive C Execution & Memory Visualizer
// =========================================================================
async function buildVVisionEngineGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_TerminalBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.4, 0.2, 1.8), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.15, 0.08, 1.55), mats.titanium, makeMatrix(0, 0.24, 0));
  }
  {
    const m = addGroup('Comp_MemoryStack');
    for (let lvl = 0; lvl < 4; lvl++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.74, 0.22, 0.74), lvl % 2 === 0 ? mats.glassBlue : mats.titanium, makeMatrix(0, 0.14 + lvl * 0.28, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.52, 0.08, 0.52), mats.iceGlow, makeMatrix(0, 1.24, 0));
  }
  {
    const m = addGroup('Comp_PointerGraph');
    for (const px of [-0.66, 0.66]) {
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.2, 14, 14), mats.iceGlow, makeMatrix(px, 0.3, 0));
    }
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.04, 0.04, 1.32, 8), mats.titanium, makeMatrix(0, 0.3, 0, 0, 0, Math.PI / 2));
  }
  {
    const m = addGroup('Comp_ExecutionHalo');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.86, 0.036, 8, 28), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.12, 0.38, 0.08), mats.darkSteel, makeMatrix(0, 0.15, -0.78));
  }

  await writeOptimizedGLB(doc, 'v-vision-engine.glb');
}

// =========================================================================
// 15. pathwise-gps.glb — GPS Journey Recorder & Memory Replay Map
// =========================================================================
async function buildPathWiseGpsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_TerrainMap');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.55, 0.18, 1.95), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.3, 0.08, 1.72), mats.limestone, makeMatrix(0, 0.22, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.05, 0.1, 0.8), mats.emeraldGreenery, makeMatrix(-0.45, 0.26, -0.3));
  }
  {
    const m = addGroup('Comp_RoutePath');
    for (const [rx, rz, ry, len] of [[-0.55, 0.32, 0.3, 0.9], [0.05, 0.0, -0.45, 0.95], [0.58, -0.28, 0.2, 0.85]]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(len, 0.07, 0.12), mats.iceGlow, makeMatrix(rx, 0.05, rz, 0, ry, 0));
    }
  }
  {
    const m = addGroup('Comp_LandmarkPins');
    for (const [px, pz] of [[-0.78, 0.42], [0.0, 0.05], [0.76, -0.38]]) {
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8), mats.titanium, makeMatrix(px, 0.18, pz));
      appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.14, 0.26, 10), mats.medBeacon, makeMatrix(px, 0.45, pz, Math.PI, 0, 0));
    }
  }
  {
    const m = addGroup('Comp_GpsTracker');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.88, 0.1), mats.titanium, makeMatrix(0, 0.44, 0, -0.22, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.44, 0.72, 0.06), mats.glassBlue, makeMatrix(0, 0.45, 0.04, -0.22, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.32, 0.024, 8, 24), mats.iceGlow, makeMatrix(0, 0.96, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'pathwise-gps.glb');
}

async function main() {
  await MeshoptEncoder.ready;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  await buildHospitalGLB();
  await buildAICoreGLB();
  await buildMusicStudioGLB();
  await buildCommerceHubGLB();
  await buildLibraryCenterGLB();
  await buildFinanceVaultGLB();
  await buildWorldportTowerGLB();
  await buildGylphPadGLB();
  await buildDuelVerseArenaGLB();
  await buildDigitalRoomGLB();
  await buildMeridianNewsGLB();
  await buildAegoEmergencyGLB();
  await buildAdEvidenceGLB();
  await buildVVisionEngineGLB();
  await buildPathWiseGpsGLB();
}

main().catch((err) => {
  console.error('Failed building project GLBs:', err);
  process.exit(1);
});
