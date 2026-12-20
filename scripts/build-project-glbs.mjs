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

/**
 * Generates a cleanly beveled, rounded-corner architectural body so hardware, screens,
 * billboards, and podiums read like finished industrial design instead of sharp boxes.
 */
function createRoundedBoxGeo(width, height, depth, cornerRadius = 0.06, bevel = 0.02) {
  const hw = Math.max(0.05, width * 0.5 - bevel);
  const hh = Math.max(0.05, height * 0.5 - bevel);
  const r = Math.min(cornerRadius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const d = Math.max(0.02, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -d * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a smooth continuous 3D tube along control points (GPS paths, cables, arcs).
 */
function createCurveTubeGeo(points, radius = 0.04, tubularSegments = 28) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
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
      .setBaseColorFactor([0.24, 0.58, 0.88, 0.72])
      .setMetallicFactor(0.24)
      .setRoughnessFactor(0.08)
      .setAlphaMode('BLEND')
      .setDoubleSided(true),
    titanium: doc
      .createMaterial('Proj_Titanium')
      .setBaseColorFactor([0.82, 0.86, 0.91, 1.0])
      .setMetallicFactor(0.76)
      .setRoughnessFactor(0.22),
    darkSteel: doc
      .createMaterial('Proj_DarkSteel')
      .setBaseColorFactor([0.28, 0.34, 0.43, 1.0])
      .setMetallicFactor(0.68)
      .setRoughnessFactor(0.32),
    limestone: doc
      .createMaterial('Proj_Limestone')
      .setBaseColorFactor([0.88, 0.85, 0.8, 1.0])
      .setMetallicFactor(0.06)
      .setRoughnessFactor(0.55),
    oakWood: doc
      .createMaterial('Proj_OakWood')
      .setBaseColorFactor([0.58, 0.41, 0.27, 1.0])
      .setMetallicFactor(0.05)
      .setRoughnessFactor(0.52),
    iceGlow: doc
      .createMaterial('Proj_IceGlow')
      .setBaseColorFactor([0.62, 0.92, 1.0, 1.0])
      .setEmissiveFactor([0.36, 0.78, 0.96])
      .setMetallicFactor(0.15)
      .setRoughnessFactor(0.2),
    medBeacon: doc
      .createMaterial('Proj_MedBeacon')
      .setBaseColorFactor([0.98, 0.36, 0.44, 1.0])
      .setEmissiveFactor([0.82, 0.22, 0.32])
      .setRoughnessFactor(0.24),
    ivory: doc
      .createMaterial('Proj_Ivory')
      .setBaseColorFactor([0.95, 0.96, 0.98, 1.0])
      .setRoughnessFactor(0.3),
    emeraldGreenery: doc
      .createMaterial('Proj_Greenery')
      .setBaseColorFactor([0.26, 0.56, 0.36, 1.0])
      .setRoughnessFactor(0.72),
    goldAccent: doc
      .createMaterial('Proj_GoldAccent')
      .setBaseColorFactor([0.96, 0.78, 0.32, 1.0])
      .setEmissiveFactor([0.32, 0.22, 0.04])
      .setMetallicFactor(0.86)
      .setRoughnessFactor(0.2),
    violetGlow: doc
      .createMaterial('Proj_VioletGlow')
      .setBaseColorFactor([0.74, 0.58, 0.99, 1.0])
      .setEmissiveFactor([0.46, 0.28, 0.85])
      .setMetallicFactor(0.18)
      .setRoughnessFactor(0.22),
    emeraldGlow: doc
      .createMaterial('Proj_EmeraldGlow')
      .setBaseColorFactor([0.18, 0.88, 0.58, 1.0])
      .setEmissiveFactor([0.08, 0.58, 0.34])
      .setMetallicFactor(0.16)
      .setRoughnessFactor(0.22),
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
// 1. hospital.glb — SWASTHYA CONNECT (Rural Healthcare, Ambulance & Voice)
// =========================================================================
async function buildHospitalGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_AdminBase: Rural healthcare campus platform & clean arrival pathway
  {
    const m = addGroup('Comp_AdminBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(3.1, 0.18, 2.2), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.85, 0.1, 1.95), mats.limestone, makeMatrix(0, 0.23, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.9, 0.08, 0.45), mats.emeraldGreenery, makeMatrix(-0.85, 0.32, -0.68));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.9, 0.08, 0.45), mats.emeraldGreenery, makeMatrix(0.85, 0.32, 0.68));
  }

  // Comp_EmergencyWing: 3D Ambulance Vehicle inside Emergency Triage Bay
  {
    const m = addGroup('Comp_EmergencyWing');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.05, 0.06, 0.85), mats.limestone, makeMatrix(0, 0.03, 0));
    // Ambulance van body + hood + siren bar + red emergency cross
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.74, 0.38, 0.44), mats.ivory, makeMatrix(-0.08, 0.28, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.24, 0.42), mats.glassBlue, makeMatrix(0.36, 0.21, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 0.08, 0.3), mats.medBeacon, makeMatrix(0.2, 0.51, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.22, 0.06, 0.04), mats.medBeacon, makeMatrix(-0.08, 0.3, 0.23));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.06, 0.22, 0.04), mats.medBeacon, makeMatrix(-0.08, 0.3, 0.23));
    for (const wx of [-0.26, 0.3]) {
      for (const wz of [-0.22, 0.22]) {
        appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), mats.darkSteel, makeMatrix(wx, 0.09, wz, Math.PI / 2, 0, 0));
      }
    }
  }

  // Comp_MainAtrium: Healthcare Discovery Hub crowned by oversized GPS Location Pin
  {
    const m = addGroup('Comp_MainAtrium');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.56, 0.62, 0.14, 24), mats.titanium, makeMatrix(0, 0.07, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.5, 0.54, 0.55, 20), mats.glassBlue, makeMatrix(0, 0.4, 0));
    // Oversized glowing location map teardrop pin for rural hospital discovery
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.22, 0.42, 16), mats.medBeacon, makeMatrix(0, 0.9, 0, Math.PI, 0, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.22, 16, 14), mats.medBeacon, makeMatrix(0, 1.12, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.1, 12, 12), mats.ivory, makeMatrix(0, 1.12, 0.16));
  }

  // Comp_PatientTower: Clean Rural Medical Clinic with Glowing Cross Sign
  {
    const m = addGroup('Comp_PatientTower');
    for (let lvl = 0; lvl < 3; lvl++) {
      const y = lvl * 0.42;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.98, 0.08, 0.84), mats.ivory, makeMatrix(0, y + 0.04, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.9, 0.32, 0.76), mats.glassBlue, makeMatrix(0, y + 0.24, 0));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.02, 0.08, 0.88), mats.titanium, makeMatrix(0, 1.3, 0));
    // Large glowing medical cross on clinic front wall
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.42, 0.12, 0.08), mats.medBeacon, makeMatrix(0, 0.78, 0.42));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.12, 0.42, 0.08), mats.medBeacon, makeMatrix(0, 0.78, 0.42));
  }

  // Comp_HelipadRoof: Multilingual Voice Guidance Sound-Wave Beacon Spire
  {
    const m = addGroup('Comp_HelipadRoof');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.48, 0.56, 0.1, 20), mats.darkSteel, makeMatrix(0, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.1, 0.16, 0.45, 12), mats.titanium, makeMatrix(0, 0.24, 0));
    for (const [ry, r] of [[0.24, 0.28], [0.38, 0.42], [0.52, 0.56]]) {
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(r, 0.025, 8, 24), mats.iceGlow, makeMatrix(0, ry, 0, Math.PI / 2, 0, 0));
    }
  }

  await writeOptimizedGLB(doc, 'hospital.glb');
}

// =========================================================================
// 2. ai-core.glb — Exposed Quantum Crystal Processor & Open Gimbal Frame
// =========================================================================
async function buildAICoreGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_ConsolePedestal');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.38, 1.5, 0.2, 8), mats.darkSteel, makeMatrix(0, 0.1, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.06, 1.2, 0.12, 8), mats.titanium, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.12, 0.028, 8, 32), mats.iceGlow, makeMatrix(0, 0.33, 0, Math.PI / 2, 0, 0));
  }
  {
    const m = addGroup('Comp_DataRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.95, 0.07, 10, 32), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.8, 0.032, 8, 32), mats.iceGlow, makeMatrix(0, 0.06, 0, Math.PI / 2 + 0.18, 0, 0));
  }
  {
    const m = addGroup('Comp_QuantumCore');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.52, 0), mats.glassBlue, makeMatrix(0, 0, 0));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.3, 0), mats.iceGlow, makeMatrix(0, 0, 0));
  }
  for (const name of ['Comp_AnalyticsFinL', 'Comp_AnalyticsFinR']) {
    const m = addGroup(name);
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.22, 1.32, 0.84), mats.darkSteel);
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.05, 1.16, 0.1), mats.iceGlow, makeMatrix(0, 0, 0.43));
  }

  await writeOptimizedGLB(doc, 'ai-core.glb');
}

// =========================================================================
// 3. music-studio.glb — PIXEL AUDIO DECK (Avengers HUD Music Player)
// =========================================================================
async function buildMusicStudioGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_MixerConsole: Futuristic Stark-HUD circular & octagonal audio console deck
  {
    const m = addGroup('Comp_MixerConsole');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.48, 0.18, 8), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.22, 0.032, 8, 32), mats.iceGlow, makeMatrix(0, 0.2, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.95, 0.025, 8, 28), mats.medBeacon, makeMatrix(0, 0.22, 0, Math.PI / 2, 0, 0));
    // Tactile playback transport pads (Previous, Play Triangle, Next)
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.26, 0.06, 0.22), mats.titanium, makeMatrix(-0.42, 0.21, 0.72));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 3), mats.iceGlow, makeMatrix(0, 0.22, 0.72, 0, Math.PI / 2, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.26, 0.06, 0.22), mats.titanium, makeMatrix(0.42, 0.21, 0.72));
  }

  // Comp_SynthDeck: Spinning Vinyl Hologram + 9 Live 3D Equalizer Spectrum Bars
  {
    const m = addGroup('Comp_SynthDeck');
    // Futuristic HUD turntable disc
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.56, 0.56, 0.06, 28), mats.darkSteel, makeMatrix(-0.42, 0.02, -0.05));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.42, 0.025, 8, 28), mats.iceGlow, makeMatrix(-0.42, 0.06, -0.05, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 16), mats.goldAccent, makeMatrix(-0.42, 0.06, -0.05));
    // 9 Staggered glowing equalizer spectrum columns
    const heights = [0.22, 0.42, 0.65, 0.48, 0.78, 0.56, 0.34, 0.6, 0.28];
    heights.forEach((h, i) => {
      const bx = 0.05 + i * 0.11;
      const barMat = i % 3 === 0 ? mats.medBeacon : mats.iceGlow;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.075, h, 0.12), barMat, makeMatrix(bx, h * 0.5, -0.05));
    });
  }

  // Comp_SpeakerArray: Angled Avengers-HUD Curved Acoustic Wings & Visor Display
  {
    const m = addGroup('Comp_SpeakerArray');
    for (const [sx, ry] of [[-0.88, 0.35], [0.88, -0.35]]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.92, 0.36), mats.darkSteel, makeMatrix(sx, 0, 0, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.17, 0.03, 10, 20), mats.iceGlow, makeMatrix(sx, -0.08, 0.19, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.09, 0.02, 8, 16), mats.medBeacon, makeMatrix(sx, 0.24, 0.19, 0, ry, 0));
    }
    // Sweeping Avengers-HUD curved visor arch across top
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.84, 0.045, 8, 28, Math.PI), mats.glassBlue, makeMatrix(0, 0.42, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.92, 0.28, 0.06), mats.glassBlue, makeMatrix(0, 0.45, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.04, 0.07), mats.iceGlow, makeMatrix(0, 0.46, 0.03));
  }

  await writeOptimizedGLB(doc, 'music-studio.glb');
}

// =========================================================================
// 4. commerce-hub.glb — BRACO OMNIPULSE (AI E-Commerce & Pricing Analytics)
// =========================================================================
async function buildCommerceHubGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_FulfillmentHub: Analytics dashboard stage & trend baseline
  {
    const m = addGroup('Comp_FulfillmentHub');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.54, 0.18, 28), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.24, 1.3, 0.06, 28), mats.titanium, makeMatrix(0, 0.21, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.28, 0.03, 6, 32), mats.goldAccent, makeMatrix(0, 0.25, 0, Math.PI / 2, 0, 0));
  }

  // Comp_CatalogDome: Competitor Pricing Rising 3D Bar Chart & Deal Radar Scope
  {
    const m = addGroup('Comp_CatalogDome');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.12, 0.08, 0.86), mats.darkSteel, makeMatrix(0, 0.04, 0));
    const bars = [
      [-0.38, 0.32, mats.iceGlow],
      [-0.14, 0.56, mats.emeraldGlow],
      [0.12, 0.84, mats.goldAccent],
      [0.38, 0.64, mats.iceGlow],
    ];
    bars.forEach(([bx, h, mat]) => {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.18, h, 0.26), mat, makeMatrix(bx, 0.08 + h * 0.5, 0));
    });
    // Translucent deal radar dome over pricing chart
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.54, 0.025, 8, 24), mats.titanium, makeMatrix(0, 1.02, 0, Math.PI / 2, 0, 0));
  }

  // Comp_StorefrontPavilion: Localized Advertisement Billboard + E-Commerce Kiosk
  {
    const m = addGroup('Comp_StorefrontPavilion');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.92, 0.14, 0.66), mats.titanium, makeMatrix(0, 0.07, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.86, 0.96, 0.1), mats.darkSteel, makeMatrix(0, 0.6, -0.18));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.78, 0.06), mats.glassBlue, makeMatrix(0, 0.6, -0.12));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.14, 0.07), mats.goldAccent, makeMatrix(0, 0.78, -0.1));
    // Sculpted Shopping Bag / Retail Marker beside ad screen
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.32, 0.34, 0.24), mats.emeraldGlow, makeMatrix(0, 0.32, 0.16));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.1, 0.022, 8, 16, Math.PI), mats.titanium, makeMatrix(0, 0.49, 0.16));
  }

  // Comp_CheckoutAtrium: Creator Recommendations Spotlight Ring & Megaphone Bridge
  {
    const m = addGroup('Comp_CheckoutAtrium');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.46, 0.035, 8, 24), mats.goldAccent, makeMatrix(0, 0.16, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.24, 0.42, 16), mats.iceGlow, makeMatrix(0, 0.34, 0, 0, 0, -Math.PI * 0.35));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.18, 14, 14), mats.goldAccent, makeMatrix(-0.22, 0.38, 0));
  }

  await writeOptimizedGLB(doc, 'commerce-hub.glb');
}

// =========================================================================
// 5. library-center.glb — STUDY VAULT (Cosmic Glassmorphism Vault & Books)
// =========================================================================
async function buildLibraryCenterGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_KnowledgePlaza: Obsidian cosmic glassmorphism circular stage
  {
    const m = addGroup('Comp_KnowledgePlaza');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.44, 1.56, 0.18, 32), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.26, 1.32, 0.07, 32), mats.glassBlue, makeMatrix(0, 0.21, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.28, 0.032, 8, 36), mats.violetGlow, makeMatrix(0, 0.26, 0, Math.PI / 2, 0, 0));
  }

  // Comp_LibraryAtrium: Cosmic Orbiting Planet Vault Chamber
  {
    const m = addGroup('Comp_LibraryAtrium');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.92, 1.05, 0.92), mats.glassBlue, makeMatrix(0, 0.56, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.26, 18, 16), mats.violetGlow, makeMatrix(0, 0.6, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.42, 0.028, 8, 28), mats.iceGlow, makeMatrix(0, 0.6, 0, 0.55, 0.35, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.46, 0.02, 8, 28), mats.goldAccent, makeMatrix(0, 0.6, 0, -0.45, -0.2, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.96, 0.07, 0.96), mats.titanium, makeMatrix(0, 1.1, 0));
  }

  // Comp_ArchiveStacks: Stacked Colorful Study Books + Frosted UI Cards
  {
    const m = addGroup('Comp_ArchiveStacks');
    const bookColors = [mats.medBeacon, mats.iceGlow, mats.violetGlow, mats.goldAccent];
    bookColors.forEach((mat, b) => {
      const y = 0.08 + b * 0.14;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.68 - b * 0.04, 0.1, 0.52), mat, makeMatrix(0, y, 0, 0, b * 0.16, 0));
    });
    // Vertical glassmorphic floating UI resource card behind books
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.64, 0.72, 0.06), mats.glassBlue, makeMatrix(0, 0.85, -0.18));
  }

  // Comp_LectureTheater: Heavy Spoked Vault Lock Door (literally representing VAULT!)
  {
    const m = addGroup('Comp_LectureTheater');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.48, 0.48, 0.18, 22), mats.titanium, makeMatrix(0, 0.5, 0, 0, Math.PI / 2, Math.PI / 2));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.32, 0.036, 8, 20), mats.violetGlow, makeMatrix(0.11, 0.5, 0, 0, Math.PI / 2, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.05, 0.52, 0.05), mats.goldAccent, makeMatrix(0.11, 0.5, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.05, 0.05, 0.52), mats.goldAccent, makeMatrix(0.11, 0.5, 0));
  }

  await writeOptimizedGLB(doc, 'library-center.glb');
}

// =========================================================================
// 6. finance-vault.glb — CURRENCY CONVERTER (Live API + Swap Coins + Fallback)
// =========================================================================
async function buildFinanceVaultGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_TreasuryBase: Sleek glass FX converter keypad & numeric input console
  {
    const m = addGroup('Comp_TreasuryBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.85, 0.18, 2.05), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.55, 0.08, 1.78), mats.titanium, makeMatrix(0, 0.22, 0));
    // Raised numeric calculator keypad keys along front deck
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.18, 0.05, 0.14), mats.glassBlue, makeMatrix(-0.35 + col * 0.24, 0.28, 0.45 + row * 0.22));
      }
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.1, 0.05, 0.18), mats.emeraldGlow, makeMatrix(0, 0.28, 0.2));
  }

  // Comp_VaultCore: Armored Fallback Rate Safeguard Vault Drum
  {
    const m = addGroup('Comp_VaultCore');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.48, 0.52, 0.84, 22), mats.darkSteel, makeMatrix(0, 0.42, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.5, 0.04, 8, 24), mats.titanium, makeMatrix(0, 0.72, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.24, 0.036, 8, 20), mats.emeraldGlow, makeMatrix(0, 0.44, 0.49));
  }

  // Comp_TradingFloor: Twin Upright Gold Currency Coins + Glowing Bidirectional Swap Arrows
  {
    const m = addGroup('Comp_TradingFloor');
    // Coin A (left) and Coin B (right) upright currency medallions
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.36, 0.36, 0.09, 24), mats.goldAccent, makeMatrix(-0.38, 0.56, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.36, 0.36, 0.09, 24), mats.titanium, makeMatrix(0.38, 0.56, 0, Math.PI / 2, 0, 0));
    // Bidirectional <-> exchange arrows between the two currencies
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.06, 0.06), mats.iceGlow, makeMatrix(0, 0.68, 0.14));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.09, 0.16, 8), mats.iceGlow, makeMatrix(0.28, 0.68, 0.14, 0, 0, -Math.PI / 2));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.06, 0.06), mats.emeraldGlow, makeMatrix(0, 0.44, 0.14));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.09, 0.16, 8), mats.emeraldGlow, makeMatrix(-0.28, 0.44, 0.14, 0, 0, Math.PI / 2));
  }

  // Comp_ClearingTower: Illuminated Exchange-Rate Board + Live API Relay Dish
  {
    const m = addGroup('Comp_ClearingTower');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.95, 1.08, 0.24), mats.darkSteel, makeMatrix(0, 0.54, 0));
    for (let r = 0; r < 4; r++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.11, 0.05), r % 2 === 0 ? mats.emeraldGlow : mats.goldAccent, makeMatrix(0, 0.24 + r * 0.22, 0.14));
    }
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.26, 0.028, 8, 20), mats.iceGlow, makeMatrix(0, 1.24, 0, Math.PI / 4, 0, 0));
  }

  await writeOptimizedGLB(doc, 'finance-vault.glb');
}

// =========================================================================
// 7. worldport-tower.glb — WORLDPORT (Futuristic City & Avengers Tower)
// =========================================================================
async function buildWorldportTowerGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_CityPlinth');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.48, 1.6, 0.16, 32), mats.darkSteel, makeMatrix(0, 0.08, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.42, 0.05, 32), mats.glassBlue, makeMatrix(0, 0.19, 0));
    const blocks = [
      [-0.95, 0.45, 0.48], [0.92, 0.52, 0.38], [-0.82, -0.68, 0.56],
      [0.84, -0.66, 0.44], [-0.36, 0.96, 0.36], [0.42, -0.92, 0.5],
    ];
    for (const [bx, bz, h] of blocks) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.28, h, 0.28), mats.limestone, makeMatrix(bx, 0.22 + h * 0.5, bz));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.04, 0.24), mats.iceGlow, makeMatrix(bx, 0.22 + h, bz));
    }
  }
  {
    const m = addGroup('Comp_TowerSpine');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.32, 0.54, 1.38, 20), mats.glassBlue, makeMatrix(-0.1, 0.7, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.18, 1.56, 0.44), mats.titanium, makeMatrix(-0.36, 0.78, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.06, 1.42, 0.06), mats.iceGlow, makeMatrix(-0.38, 0.76, 0.24));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.06, 0.16, 0.72, 12), mats.titanium, makeMatrix(-0.26, 1.65, 0));
  }
  {
    const m = addGroup('Comp_SkyDeck');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.98, 0.1, 0.58), mats.titanium, makeMatrix(0.22, 0.08, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.88, 0.24, 0.5), mats.glassBlue, makeMatrix(0.22, 0.25, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.98, 0.08, 0.58), mats.titanium, makeMatrix(0.22, 0.4, 0));
    // Sculpted V-Arrow Emblem Beacon Ring on side of penthouse
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.19, 0.032, 8, 24), mats.iceGlow, makeMatrix(-0.18, 0.24, 0.34));
  }
  {
    const m = addGroup('Comp_NavRing');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.72, 0.03, 8, 32), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.09, 0.07, 0.16), mats.goldAccent, makeMatrix(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72, 0, -a, 0));
    }
  }

  await writeOptimizedGLB(doc, 'worldport-tower.glb');
}

// =========================================================================
// 8. gylphpad-controller.glb — GylphPad (Android Smartphone -> Laptop Air Mouse)
// =========================================================================
async function buildGylphPadGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_ChargerDock: Tilted Target Laptop displaying Desktop Cursor Screen
  {
    const m = addGroup('Comp_ChargerDock');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.32, 1.44, 0.14, 28), mats.darkSteel, makeMatrix(0, 0.07, 0));
    // Open Laptop Base Keyboard + Angled Display Screen on rear-right
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.22, 0.06, 0.76), mats.titanium, makeMatrix(0.32, 0.18, -0.34, 0, -0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.22, 0.76, 0.06), mats.darkSteel, makeMatrix(0.42, 0.56, -0.68, -0.18, -0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.12, 0.64, 0.04), mats.glassBlue, makeMatrix(0.42, 0.56, -0.64, -0.18, -0.3, 0));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.07, 0.16, 4), mats.iceGlow, makeMatrix(0.44, 0.58, -0.6, 0, 0, 0.45));
  }

  // Comp_PhoneBody: Android Smartphone Body Held Forward-Left as Wireless Touchpad
  {
    const m = addGroup('Comp_PhoneBody');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.72, 0.1, 1.32), mats.titanium, makeMatrix(-0.42, 0.1, 0.36, 0.25, 0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.66, 0.04, 1.24), mats.darkSteel, makeMatrix(-0.42, 0.15, 0.34, 0.25, 0.3, 0));
  }

  // Comp_TouchGlass: Capacitive Glass Touchpad + Crosshair + Left/Right Click Pads
  {
    const m = addGroup('Comp_TouchGlass');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.04, 1.16), mats.glassBlue, makeMatrix(-0.42, 0.08, 0.34, 0.25, 0.3, 0));
    appendGeo(doc, buffer, m, new THREE.RingGeometry(0.14, 0.19, 24), mats.iceGlow, makeMatrix(-0.44, 0.14, 0.28, -Math.PI / 2 + 0.25, 0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.03, 0.22), mats.iceGlow, makeMatrix(-0.56, 0.02, 0.68, 0.25, 0.3, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.03, 0.22), mats.emeraldGlow, makeMatrix(-0.3, 0.02, 0.76, 0.25, 0.3, 0));
  }

  // Comp_GyroGimbal: Air-Mouse Gyroscope Gimbals + Bluetooth Wave Arcs to Laptop
  {
    const m = addGroup('Comp_GyroGimbal');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.56, 0.028, 8, 28), mats.iceGlow, makeMatrix(-0.36, 0, 0.18, 0.45, 0.2, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.44, 0.024, 8, 24), mats.goldAccent, makeMatrix(-0.36, 0, 0.18, -0.35, 0, 0.5));
    // Glowing Bluetooth radio arcs connecting smartphone to laptop
    for (const r of [0.22, 0.36, 0.5]) {
      appendGeo(doc, buffer, m, new THREE.TorusGeometry(r, 0.022, 6, 18, Math.PI * 0.65), mats.iceGlow, makeMatrix(0.05, 0.1, -0.18, Math.PI / 2, 0, -0.8));
    }
  }

  await writeOptimizedGLB(doc, 'gylphpad-controller.glb');
}

// =========================================================================
// 9. duelverse-arena.glb — DUELVERSE (Multiplayer Rooms, Controllers & Scoreboard)
// =========================================================================
async function buildDuelVerseArenaGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_LobbyHub: Multiplayer Gaming Room Deck with 3x3 Mini-Game Tile Board
  {
    const m = addGroup('Comp_LobbyHub');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.54, 0.18, 8), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(1.24, 0.03, 8, 8), mats.iceGlow, makeMatrix(0, 0.2, 0, Math.PI / 2, 0, 0));
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        const tileMat = (gx + gz) % 2 === 0 ? mats.glassBlue : mats.violetGlow;
        appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.04, 0.24), tileMat, makeMatrix(gx * 0.28, 0.2, gz * 0.28));
      }
    }
  }

  // Comp_PlayerPods: Two Sculpted 3D Game Controllers (P1 vs P2!)
  {
    const m = addGroup('Comp_PlayerPods');
    for (const [px, accent] of [[-0.86, mats.iceGlow], [0.86, mats.medBeacon]]) {
      // Main Gamepad bridge + twin ergonomic handles + buttons
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.42, 0.12, 0.62), mats.darkSteel, makeMatrix(px, 0.22, 0));
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10), mats.titanium, makeMatrix(px, 0.12, -0.26, 0.4, 0, 0));
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.1, 0.12, 0.34, 10), mats.titanium, makeMatrix(px, 0.12, 0.26, -0.4, 0, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 0.06, 0.24), accent, makeMatrix(px, 0.3, 0));
    }
  }

  // Comp_ScoreboardArch: Live Dual-Team Scoreboard Archway
  {
    const m = addGroup('Comp_ScoreboardArch');
    for (const ax of [-0.94, 0.94]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.14, 1.15, 0.18), mats.titanium, makeMatrix(ax, 0.57, -0.18));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.96, 0.44, 0.14), mats.darkSteel, makeMatrix(0, 1.12, -0.18));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.26, 0.06), mats.iceGlow, makeMatrix(-0.46, 1.12, -0.1));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.26, 0.06), mats.medBeacon, makeMatrix(0.46, 1.12, -0.1));
  }

  // Comp_MiniGameHolo: Multi-Game Champion Crown Cube + Portal Ring
  {
    const m = addGroup('Comp_MiniGameHolo');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.32, 0), mats.goldAccent);
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.5, 0.028, 8, 24), mats.violetGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
  }

  await writeOptimizedGLB(doc, 'duelverse-arena.glb');
}

// =========================================================================
// 10. digital-room.glb — VENKAT'S DIGITAL ROOM (YouTube, Drive & Info Vault)
// =========================================================================
async function buildDigitalRoomGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  {
    const m = addGroup('Comp_IndexCore');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.38, 1.48, 0.18, 24), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.2, 1.26, 0.06, 24), mats.oakWood, makeMatrix(0, 0.21, 0));
  }
  {
    const m = addGroup('Comp_RoomDesk');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(1.88, 0.1, 0.92), mats.oakWood, makeMatrix(0, 0.54, 0.14));
    for (const lx of [-0.8, 0.8]) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.1, 0.54, 0.8), mats.titanium, makeMatrix(lx, 0.27, 0.14));
    }
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.95, 0.04, 0.34), mats.titanium, makeMatrix(0, 0.61, 0.26));
  }
  // Comp_LinkVault: Sculpted Color-Coded Link Organizer Compartments & Cloud Triangle
  {
    const m = addGroup('Comp_LinkVault');
    const drawerMats = [mats.medBeacon, mats.goldAccent, mats.emeraldGlow];
    drawerMats.forEach((mat, i) => {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.46, 0.32, 0.4), mats.darkSteel, makeMatrix(-0.56 + i * 0.56, 0.16, 0.12));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.32, 0.08, 0.04), mat, makeMatrix(-0.56 + i * 0.56, 0.2, 0.34));
    });
  }
  // Comp_MediaWall: YouTube Play Tile (Red Box + ▶ Triangle) & Drive Storage Panel
  {
    const m = addGroup('Comp_MediaWall');
    // Left screen: Sculpted YouTube Screen with Play Wedge
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.84, 0.62, 0.08), mats.medBeacon, makeMatrix(-0.48, 0.36, -0.06, 0, 0.22, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 3), mats.ivory, makeMatrix(-0.48, 0.36, 0, Math.PI / 2, 0, -Math.PI / 2));
    // Right screen: Drive & Information Link Folder Matrix
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.84, 0.62, 0.08), mats.glassBlue, makeMatrix(0.48, 0.36, -0.06, 0, -0.22, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.18, 0.22, 0.06, 3), mats.goldAccent, makeMatrix(0.48, 0.42, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.56, 0.08, 0.06), mats.emeraldGlow, makeMatrix(0.48, 0.2, 0, 0, -0.22, 0));
  }

  await writeOptimizedGLB(doc, 'digital-room.glb');
}

// =========================================================================
// 11. meridian-news.glb — MERIDIAN BRIEF (News Globe + 3 Feeds + 6h Refresh)
// =========================================================================
async function buildMeridianNewsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_BroadcastDesk: Newsroom anchor pedestal + holographic World Globe
  {
    const m = addGroup('Comp_BroadcastDesk');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.54, 0.18, 24), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.88, 0.96, 0.32, 18, 1, false, -0.9, 1.8), mats.titanium, makeMatrix(0, 0.34, 0.14));
    // News Globe Hologram centered on anchor desk
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.28, 16, 14), mats.glassBlue, makeMatrix(-0.24, 0.68, 0.18));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.32, 0.02, 8, 24), mats.iceGlow, makeMatrix(-0.24, 0.68, 0.18, 0.45, 0, 0));
  }

  // Comp_TickerWall: Tri-Panel Regional / AP Politics / Central Politics Feed Screens
  {
    const m = addGroup('Comp_TickerWall');
    const feedColors = [mats.iceGlow, mats.goldAccent, mats.emeraldGlow];
    [[-0.68, 0.32], [0, 0], [0.68, -0.32]].forEach(([wx, ry], idx) => {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.82, 0.07), mats.darkSteel, makeMatrix(wx, 0.44, -0.05, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.54, 0.68, 0.05), mats.glassBlue, makeMatrix(wx, 0.44, -0.02, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.46, 0.08, 0.04), feedColors[idx], makeMatrix(wx, 0.68, -0.01, 0, ry, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.44, 0.06, 0.04), mats.ivory, makeMatrix(wx, 0.48, -0.01, 0, ry, 0));
    });
  }

  // Comp_AIRadarTools: AI Tools Showcase Module beside Broadcast Desk
  {
    const m = addGroup('Comp_AIRadarTools');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.56, 0.52, 0.42), mats.darkSteel, makeMatrix(0.38, 0.28, 0.1));
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.18, 0), mats.violetGlow, makeMatrix(0.38, 0.68, 0.1));
  }

  // Comp_RefreshBeacon: 6-Hour Auto-Refresh Satellite Dish + Orbital Clock Ring
  {
    const m = addGroup('Comp_RefreshBeacon');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.05, 0.08, 0.48, 8), mats.titanium, makeMatrix(0, 0.24, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.46, 0.032, 8, 28, Math.PI * 1.65), mats.emeraldGlow, makeMatrix(0, 0.56, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.06, 0.22, 0.04), mats.goldAccent, makeMatrix(0, 0.64, 0));
  }

  await writeOptimizedGLB(doc, 'meridian-news.glb');
}

// =========================================================================
// 12. aego-emergency.glb — AEGO (Mobile Emergency UI + Chat + Dark/Light Modes)
// =========================================================================
async function buildAegoEmergencyGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_EmergencyBase: Light & Dark Mode Dual Mobile Platform
  {
    const m = addGroup('Comp_EmergencyBase');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.36, 1.48, 0.18, 28), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.18, 1.24, 0.07, 28, 1, false, 0, Math.PI), mats.ivory, makeMatrix(0, 0.21, 0));
  }

  // Comp_EmergencyBeacon: Mobile Emergency Screen + Glowing Red Medical Cross
  {
    const m = addGroup('Comp_EmergencyBeacon');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.68, 1.18, 0.12), mats.titanium, makeMatrix(0.18, 0.6, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.58, 1.02, 0.08), mats.darkSteel, makeMatrix(0.18, 0.6, 0.05));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.36, 0.1, 0.06), mats.medBeacon, makeMatrix(0.18, 0.84, 0.1));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.1, 0.36, 0.06), mats.medBeacon, makeMatrix(0.18, 0.84, 0.1));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.46, 0.18, 0.06), mats.medBeacon, makeMatrix(0.18, 0.36, 0.1));
  }

  // Comp_ChatGlass: Integrated Stacked Healthcare Chat Bubbles
  {
    const m = addGroup('Comp_ChatGlass');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.76, 0.92, 0.06), mats.glassBlue, makeMatrix(0, 0.5, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.16, 0.06), mats.iceGlow, makeMatrix(-0.1, 0.72, 0.05));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.48, 0.16, 0.06), mats.ivory, makeMatrix(0.1, 0.48, 0.05));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.44, 0.16, 0.06), mats.emeraldGlow, makeMatrix(-0.1, 0.24, 0.05));
  }

  // Comp_ThemeFrame: Sun vs Crescent Light/Dark UI Halo Ring
  {
    const m = addGroup('Comp_ThemeFrame');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.74, 0.036, 8, 28), mats.titanium, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 12, 12), mats.goldAccent, makeMatrix(-0.56, 0.06, 0));
    appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 12, 12), mats.iceGlow, makeMatrix(0.56, 0.06, 0));
  }

  await writeOptimizedGLB(doc, 'aego-emergency.glb');
}

// =========================================================================
// 13. ad-evidence.glb — AD-EVIDENCE (Ad Claims -> 5 Evidence Sources -> Verdict Lens)
// =========================================================================
async function buildAdEvidenceGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_VerifyBase: Verification Plinth + Extracted Advertising Claim Billboard
  {
    const m = addGroup('Comp_VerifyBase');
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.42, 1.54, 0.18, 6), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(1.22, 1.3, 0.08, 6), mats.limestone, makeMatrix(0, 0.22, 0));
    // Extracted advertisement card facing front
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.88, 0.44, 0.08), mats.goldAccent, makeMatrix(0, 0.44, 0.72, -0.35, 0, 0));
  }

  // Comp_SourcePillars: 5 Evidence Verification Pillars (Brand, Product, Retailer, Independent, Consumer)
  {
    const m = addGroup('Comp_SourcePillars');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * 0.88;
      const pz = Math.sin(a) * 0.88;
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.22, 0.76, 0.22), mats.titanium, makeMatrix(px, 0.38, pz, 0, -a, 0));
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.16, 0.14, 0.16), mats.emeraldGlow, makeMatrix(px, 0.82, pz, 0, -a, 0));
      // Laser verification conduit beam pointing inward toward center truth prism
      appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), mats.iceGlow, makeMatrix(px * 0.5, 0.65, pz * 0.5, 0, -a, Math.PI / 2));
    }
  }

  // Comp_ClaimPrism: Central Claim Extraction Optical Prism
  {
    const m = addGroup('Comp_ClaimPrism');
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.42, 0), mats.glassBlue);
    appendGeo(doc, buffer, m, new THREE.OctahedronGeometry(0.22, 0), mats.iceGlow);
  }

  // Comp_AuditLens: Magnifying Glass Ring & Green Verified Checkmark
  {
    const m = addGroup('Comp_AuditLens');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.46, 0.055, 8, 28), mats.titanium);
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), mats.glassBlue, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.04, 0.05, 0.46, 8), mats.darkSteel, makeMatrix(0.44, -0.44, 0, 0, 0, 0.78));
    // Sculpted Checkmark Bars Inside Magnifying Glass
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.18, 0.06, 0.06), mats.emeraldGlow, makeMatrix(-0.08, -0.04, 0.04, 0, 0, -0.6));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.32, 0.06, 0.06), mats.emeraldGlow, makeMatrix(0.08, 0.04, 0.04, 0, 0, 0.75));
  }

  await writeOptimizedGLB(doc, 'ad-evidence.glb');
}

// =========================================================================
// 14. v-vision-engine.glb — V-VISION (C Code Terminal -> Array Cells & Pointers)
// =========================================================================
async function buildVVisionEngineGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_TerminalBase: C Programming Code Editor Terminal + Green Execute Trigger
  {
    const m = addGroup('Comp_TerminalBase');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.55, 0.18, 1.9), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.3, 0.06, 1.65), mats.titanium, makeMatrix(0, 0.21, 0));
    // Tilted C code window screen on left half
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.95, 0.76, 0.07), mats.darkSteel, makeMatrix(-0.6, 0.64, -0.25, -0.18, 0.25, 0));
    for (let ln = 0; ln < 4; ln++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.72 - ln * 0.1, 0.07, 0.04), ln === 1 ? mats.goldAccent : mats.iceGlow, makeMatrix(-0.6, 0.44 + ln * 0.14, -0.21 + ln * 0.02, -0.18, 0.25, 0));
    }
    // Green Execute C Program Wedge Button
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.14, 0.14, 0.06, 3), mats.emeraldGlow, makeMatrix(-0.6, 0.26, 0.42, 0, Math.PI / 2, 0));
  }

  // Comp_MemoryStack: Vertical RAM Variable Stack + Indexed Array Cells Grid
  {
    const m = addGroup('Comp_MemoryStack');
    // Vertical stack frames
    for (let lvl = 0; lvl < 3; lvl++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.62, 0.22, 0.54), lvl === 2 ? mats.iceGlow : mats.glassBlue, makeMatrix(0.54, 0.14 + lvl * 0.28, -0.32));
    }
    // Horizontal 4-cell Array[0..3] Memory Strip
    for (let ai = 0; ai < 4; ai++) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.28, 0.22, 0.28), ai === 2 ? mats.goldAccent : mats.glassBlue, makeMatrix(-0.12 + ai * 0.32, 0.14, 0.35));
    }
  }

  // Comp_PointerGraph: Linked Data Structure Node Spheres + Arrow Bridges
  {
    const m = addGroup('Comp_PointerGraph');
    for (const [px, accent] of [[-0.56, mats.iceGlow], [0.0, mats.violetGlow], [0.56, mats.emeraldGlow]]) {
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.18, 14, 14), accent, makeMatrix(px, 0.24, 0));
    }
    // Directional arrow shafts linking memory nodes
    appendGeo(doc, buffer, m, new THREE.CylinderGeometry(0.035, 0.035, 1.12, 8), mats.titanium, makeMatrix(0, 0.24, 0, 0, 0, Math.PI / 2));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.075, 0.16, 8), mats.goldAccent, makeMatrix(0.32, 0.24, 0, 0, 0, -Math.PI / 2));
  }

  // Comp_ExecutionHalo: Function Call Frame Orbital Ring
  {
    const m = addGroup('Comp_ExecutionHalo');
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.82, 0.034, 8, 28), mats.iceGlow, makeMatrix(0, 0, 0, Math.PI / 2, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.96, 0.26, 0.06), mats.violetGlow, makeMatrix(0, 0.12, -0.74));
  }

  await writeOptimizedGLB(doc, 'v-vision-engine.glb');
}

// =========================================================================
// 15. pathwise-gps.glb — PATHWISE (Road Map + Landmarks + Glowing GPS Route)
// =========================================================================
async function buildPathWiseGpsGLB() {
  const { doc, buffer, mats, addGroup } = createProjectDoc();

  // Comp_TerrainMap: Layered City Roads, Park Blocks & Miniature Buildings
  {
    const m = addGroup('Comp_TerrainMap');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.6, 0.18, 1.98), mats.darkSteel, makeMatrix(0, 0.09, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.36, 0.07, 1.74), mats.limestone, makeMatrix(0, 0.21, 0));
    // Sculpted street grid + neighborhood landmark blocks & park
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(2.36, 0.03, 0.22), mats.darkSteel, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.22, 0.03, 1.74), mats.darkSteel, makeMatrix(0, 0.26, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.75, 0.06, 0.56), mats.emeraldGreenery, makeMatrix(-0.62, 0.27, -0.45));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.26, 0.34, 0.26), mats.titanium, makeMatrix(0.58, 0.4, -0.48));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.24, 0.26, 0.32), mats.ivory, makeMatrix(-0.68, 0.36, 0.46));
  }

  // Comp_RoutePath: Elevated Glowing Cyan GPS Tracked Journey Ribbon
  {
    const m = addGroup('Comp_RoutePath');
    const segments = [
      [-0.65, 0.44, 0.25, 0.72],
      [-0.12, 0.14, -0.58, 0.68],
      [0.36, -0.18, 0.35, 0.68],
      [0.78, -0.42, -0.2, 0.48],
    ];
    for (const [rx, rz, ry, len] of segments) {
      appendGeo(doc, buffer, m, new THREE.BoxGeometry(len, 0.07, 0.11), mats.iceGlow, makeMatrix(rx, 0.06, rz, 0, ry, 0));
    }
  }

  // Comp_LandmarkPins: Oversized Iconic Red GPS Teardrop Pins along Route
  {
    const m = addGroup('Comp_LandmarkPins');
    for (const [px, pz, mat] of [[-0.82, 0.52, mats.emeraldGlow], [-0.04, 0.08, mats.goldAccent], [0.82, -0.46, mats.medBeacon]]) {
      appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.14, 0.28, 12), mat, makeMatrix(px, 0.18, pz, Math.PI, 0, 0));
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.14, 12, 12), mat, makeMatrix(px, 0.34, pz));
      appendGeo(doc, buffer, m, new THREE.SphereGeometry(0.06, 8, 8), mats.ivory, makeMatrix(px, 0.34, pz + 0.1));
    }
  }

  // Comp_GpsTracker: Hovering Native Android Navigation Phone with Directional Route Arrow
  {
    const m = addGroup('Comp_GpsTracker');
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.56, 0.92, 0.1), mats.titanium, makeMatrix(0, 0.46, 0, -0.25, 0, 0));
    appendGeo(doc, buffer, m, new THREE.BoxGeometry(0.46, 0.74, 0.06), mats.glassBlue, makeMatrix(0, 0.47, 0.04, -0.25, 0, 0));
    appendGeo(doc, buffer, m, new THREE.ConeGeometry(0.12, 0.26, 4), mats.iceGlow, makeMatrix(0, 0.48, 0.08, -0.25, 0, 0));
    appendGeo(doc, buffer, m, new THREE.TorusGeometry(0.34, 0.024, 8, 24), mats.emeraldGlow, makeMatrix(0, 1.0, -0.1, Math.PI / 2, 0, 0));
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
