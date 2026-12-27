import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, quantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const OUT_DIR = path.resolve('public/models/projects');
const BASE_H = 0.12; // Elevated turntable stage top height so every object stands proudly above pedestal

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({
    'meshopt.decoder': MeshoptDecoder,
    'meshopt.encoder': MeshoptEncoder,
  });

/**
 * Shared museum-grade PBR palette factory per GLB Document
 */
function createPalette(doc) {
  const mk = (name, rgba, metal = 0.15, rough = 0.4, emissive = null, doubleSided = false) => {
    const m = doc
      .createMaterial(name)
      .setBaseColorFactor(rgba)
      .setMetallicFactor(metal)
      .setRoughnessFactor(rough)
      .setDoubleSided(doubleSided);
    if (emissive) m.setEmissiveFactor(emissive);
    if (rgba[3] < 0.99) m.setAlphaMode('BLEND');
    return m;
  };

  return {
    darkAlloy: mk('DarkAlloy', [0.16, 0.19, 0.24, 1], 0.84, 0.28),
    titanium: mk('BrushedTitanium', [0.62, 0.67, 0.74, 1], 0.88, 0.24),
    chrome: mk('PolishedChrome', [0.85, 0.88, 0.92, 1], 0.96, 0.12),
    gold: mk('AnodizedGold', [0.88, 0.68, 0.26, 1], 0.92, 0.2),
    copper: mk('CopperCoil', [0.8, 0.45, 0.28, 1], 0.88, 0.25),
    matteSlate: mk('MatteSlate', [0.11, 0.13, 0.17, 1], 0.1, 0.62),
    ceramic: mk('CeramicIvory', [0.92, 0.91, 0.88, 1], 0.08, 0.26),
    walnut: mk('SatinWalnut', [0.36, 0.23, 0.14, 1], 0.06, 0.56),
    glass: mk('SapphireGlass', [0.56, 0.82, 0.98, 0.36], 0.12, 0.06, null, true),
    glassDark: mk('SmokedGlass', [0.18, 0.28, 0.42, 0.52], 0.18, 0.08, null, true),
    screenDark: mk('OledBlack', [0.05, 0.07, 0.11, 1], 0.15, 0.12),
    cyanGlow: mk('CyanLED', [0.45, 0.86, 1.0, 1], 0.1, 0.2, [0.18, 0.62, 0.92]),
    blueGlow: mk('BlueLED', [0.32, 0.62, 0.98, 1], 0.1, 0.2, [0.12, 0.42, 0.88]),
    emeraldGlow: mk('EmeraldLED', [0.24, 0.88, 0.62, 1], 0.1, 0.22, [0.08, 0.68, 0.42]),
    amberGlow: mk('AmberLED', [0.98, 0.72, 0.24, 1], 0.1, 0.22, [0.82, 0.48, 0.1]),
    coralGlow: mk('CoralLED', [0.96, 0.36, 0.34, 1], 0.1, 0.22, [0.82, 0.2, 0.18]),
    violetGlow: mk('VioletLED', [0.68, 0.5, 0.98, 1], 0.1, 0.22, [0.44, 0.28, 0.85]),
    whiteGlow: mk('WhiteLED', [0.96, 0.98, 1.0, 1], 0.08, 0.2, [0.75, 0.82, 0.92]),
  };
}

/**
 * Adds a Three.js BufferGeometry transformed cleanly into a GLTF mesh group
 */
function addGeo(doc, buf, mesh, geo, mat, opts = {}) {
  const g = geo.clone();
  if (opts.scale) g.scale(opts.scale[0], opts.scale[1], opts.scale[2]);
  if (opts.rot) {
    const m = new THREE.Matrix4().makeRotationFromEuler(
      new THREE.Euler(opts.rot[0], opts.rot[1], opts.rot[2])
    );
    g.applyMatrix4(m);
  }
  if (opts.pos) g.translate(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (!g.getAttribute('normal')) g.computeVertexNormals();

  const nonIndexed = g.index ? g.toNonIndexed() : g;
  nonIndexed.computeVertexNormals();
  const posAttr = nonIndexed.getAttribute('position');
  const normAttr = nonIndexed.getAttribute('normal');
  const posArr = new Float32Array(posAttr.array);
  const normArr = new Float32Array(normAttr.array);

  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(posArr).setBuffer(buf))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normArr).setBuffer(buf))
    .setMaterial(mat);
  mesh.addPrimitive(prim);

  if (nonIndexed !== g) nonIndexed.dispose();
  g.dispose();
  geo.dispose();
}

function addBox(doc, buf, mesh, w, h, d, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const geo = new THREE.BoxGeometry(w, h, d);
  addGeo(doc, buf, mesh, geo, mat, { pos, rot });
}

function addRoundedSlab(doc, buf, mesh, w, d, h, radius, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const hw = w / 2 - radius;
  const hd = d / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -d / 2);
  shape.lineTo(hw, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -hd);
  shape.lineTo(w / 2, hd);
  shape.quadraticCurveTo(w / 2, d / 2, hw, d / 2);
  shape.lineTo(-hw, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, hd);
  shape.lineTo(-w / 2, -hd);
  shape.quadraticCurveTo(-w / 2, -d / 2, -hw, -d / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: Math.min(0.014, radius * 0.28),
    bevelThickness: Math.min(0.014, h * 0.22),
  });
  geo.rotateX(-Math.PI / 2);
  // Normalize extruded bottom cleanly to local y = 0
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y, 0);
  addGeo(doc, buf, mesh, geo, mat, { pos, rot });
}

function addCyl(
  doc,
  buf,
  mesh,
  rTop,
  rBot,
  h,
  mat,
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  segs = 24,
  thetaStart = 0,
  thetaLength = Math.PI * 2
) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, false, thetaStart, thetaLength);
  addGeo(doc, buf, mesh, geo, mat, { pos, rot });
}

function addTorus(doc, buf, mesh, r, tube, mat, pos = [0, 0, 0], rot = [Math.PI / 2, 0, 0]) {
  const geo = new THREE.TorusGeometry(r, tube, 12, 48);
  addGeo(doc, buf, mesh, geo, mat, { pos, rot });
}

/**
 * Elevating Turntable Base (y = 0 .. 0.12) mounted cleanly in every project's base group
 * so objects sit proud above the gallery pedestal instead of looking sunken or flat.
 */
function addExhibitionStage(doc, buf, mesh, P, accentMat) {
  addCyl(doc, buf, mesh, 0.86, 0.9, 0.04, P.darkAlloy, [0, 0.02, 0], [0, 0, 0], 40);
  addCyl(doc, buf, mesh, 0.78, 0.84, 0.05, P.titanium, [0, 0.065, 0], [0, 0, 0], 40);
  addCyl(doc, buf, mesh, 0.74, 0.74, 0.03, P.matteSlate, [0, 0.105, 0], [0, 0, 0], 40);
  addTorus(doc, buf, mesh, 0.81, 0.011, accentMat, [0, 0.09, 0]);
}

function addStandStrut(doc, buf, mesh, P, x, z, bottomY, topY) {
  const h = Math.max(0.05, topY - bottomY);
  addCyl(doc, buf, mesh, 0.018, 0.024, h, P.chrome, [x, bottomY + h / 2, z], [0, 0, 0], 14);
  addCyl(doc, buf, mesh, 0.065, 0.08, 0.025, P.titanium, [x, bottomY + 0.0125, z], [0, 0, 0], 18);
}

/**
 * 14 Sculpted Architectural & Hardware Diorama Builders
 */
const BUILDERS = {
  'worldport-tower.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_CityPlinth: (doc, buf, m, P) => {
        // Architectural gridded Manhattan base flanking the tower
        addRoundedSlab(doc, buf, m, 1.18, 1.18, 0.08, 0.08, P.matteSlate, [0, BASE_H, 0]);
        for (const [bx, bz, bw, bh, bd] of [
          [-0.4, -0.34, 0.22, 0.42, 0.22],
          [0.42, -0.32, 0.2, 0.36, 0.24],
          [-0.44, 0.24, 0.2, 0.28, 0.2],
          [0.44, 0.26, 0.22, 0.32, 0.2],
          [-0.36, 0.0, 0.16, 0.56, 0.18],
        ]) {
          addBox(doc, buf, m, bw, bh, bd, P.titanium, [bx, BASE_H + 0.08 + bh / 2, bz]);
          addBox(doc, buf, m, bw + 0.01, bh * 0.72, bd + 0.01, P.glassDark, [bx, BASE_H + 0.08 + bh * 0.55, bz]);
        }
      },
      Comp_TowerSpine: (doc, buf, m, P) => {
        // Central Avengers-inspired curved glass monolith
        addCyl(doc, buf, m, 0.17, 0.26, 0.96, P.glass, [0, BASE_H + 0.56, -0.02], [0, 0, 0], 24);
        addCyl(doc, buf, m, 0.11, 0.2, 0.94, P.darkAlloy, [0, BASE_H + 0.55, -0.02], [0, 0, 0], 18);
        // Sculpted structural vertical titanium fin blades
        for (const a of [0.4, -0.4, Math.PI - 0.3]) {
          addBox(
            doc, buf, m, 0.04, 1.18, 0.18, P.titanium,
            [Math.sin(a) * 0.2, BASE_H + 0.67, Math.cos(a) * 0.2],
            [0, a, 0]
          );
        }
        // Tapered crown spire
        addCyl(doc, buf, m, 0.012, 0.055, 0.52, P.chrome, [-0.04, BASE_H + 1.28, -0.04], [0, 0, 0], 16);
        addCyl(doc, buf, m, 0.022, 0.022, 0.04, P.cyanGlow, [-0.04, BASE_H + 1.54, -0.04], [0, 0, 0], 12);
      },
      Comp_SkyDeck: (doc, buf, m, P) => {
        // Cantilevered upper landing deck projecting cleanly at +X/+Z
        addBox(doc, buf, m, 0.52, 0.05, 0.38, P.titanium, [0.16, BASE_H + 0.92, 0.04]);
        addBox(doc, buf, m, 0.5, 0.018, 0.36, P.cyanGlow, [0.16, BASE_H + 0.955, 0.04]);
        addBox(doc, buf, m, 0.44, 0.18, 0.32, P.glass, [0.14, BASE_H + 1.04, 0.04]);
      },
      Comp_NavRing: (doc, buf, m, P) => {
        // Twin precision gyroscope orbital rings
        addTorus(doc, buf, m, 0.62, 0.016, P.gold, [0, BASE_H + 0.84, 0], [1.18, 0.35, 0]);
        addTorus(doc, buf, m, 0.5, 0.012, P.cyanGlow, [0, BASE_H + 0.84, 0], [-1.05, 0.42, 0.2]);
      },
    },
  },

  'gylphpad-controller.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_ChargerDock: (doc, buf, m, P) => {
        // Open anodized aluminum Laptop target host behind phone
        addRoundedSlab(doc, buf, m, 1.06, 0.72, 0.05, 0.05, P.titanium, [0.0, BASE_H, -0.22]);
        addBox(doc, buf, m, 0.92, 0.012, 0.46, P.matteSlate, [0, BASE_H + 0.055, -0.18]);
        // Laptop lid angled cleanly
        addBox(doc, buf, m, 1.04, 0.66, 0.036, P.darkAlloy, [0, BASE_H + 0.34, -0.58], [-0.26, 0, 0]);
        addBox(doc, buf, m, 0.96, 0.58, 0.014, P.screenDark, [0, BASE_H + 0.34, -0.56], [-0.26, 0, 0]);
        // Cursor & crisp telemetry window graphics on laptop screen
        addBox(doc, buf, m, 0.42, 0.26, 0.012, P.cyanGlow, [-0.18, BASE_H + 0.4, -0.55], [-0.26, 0, 0]);
        addBox(doc, buf, m, 0.32, 0.38, 0.012, P.blueGlow, [0.24, BASE_H + 0.34, -0.54], [-0.26, 0, 0]);
      },
      Comp_PhoneBody: (doc, buf, m, P) => {
        // Angled Aluminum Smartphone Controller Cradle mounted cleanly front-center
        addStandStrut(doc, buf, m, P, 0, 0.36, BASE_H, BASE_H + 0.24);
        addRoundedSlab(doc, buf, m, 0.52, 0.05, 0.88, 0.06, P.darkAlloy, [0, BASE_H + 0.16, 0.36], [-0.46, 0, 0]);
        addCyl(doc, buf, m, 0.045, 0.045, 0.04, P.chrome, [0, BASE_H + 0.78, 0.16], [Math.PI / 2 - 0.46, 0, 0], 18);
      },
      Comp_TouchGlass: (doc, buf, m, P) => {
        // Illuminated capacitive Multi-Touch Trackpad Glass + Left/Right mouse triggers
        addBox(doc, buf, m, 0.46, 0.78, 0.02, P.screenDark, [0, BASE_H + 0.54, 0.2], [-0.46, 0, 0]);
        addBox(doc, buf, m, 0.41, 0.48, 0.014, P.glass, [0, BASE_H + 0.62, 0.18], [-0.46, 0, 0]);
        addBox(doc, buf, m, 0.18, 0.14, 0.016, P.cyanGlow, [-0.11, BASE_H + 0.33, 0.32], [-0.46, 0, 0]);
        addBox(doc, buf, m, 0.18, 0.14, 0.016, P.blueGlow, [0.11, BASE_H + 0.33, 0.32], [-0.46, 0, 0]);
      },
      Comp_GyroGimbal: (doc, buf, m, P) => {
        // Floating 3-axis Gyroscope Air-Mouse calibration gimbal rings + sensor sphere
        const gyY = BASE_H + 0.92;
        addStandStrut(doc, buf, m, P, 0.5, 0.24, BASE_H, gyY - 0.18);
        addTorus(doc, buf, m, 0.22, 0.014, P.gold, [0.5, gyY, 0.24], [0.4, 0.6, 0]);
        addTorus(doc, buf, m, 0.16, 0.012, P.cyanGlow, [0.5, gyY, 0.24], [-0.6, 0.2, 0.4]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.08, 1), P.chrome, { pos: [0.5, gyY, 0.24] });
      },
    },
  },

  'hospital.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_AdminBase: (doc, buf, m, P) => {
        // Modern Community Healthcare Pavilion wing
        addRoundedSlab(doc, buf, m, 1.18, 0.96, 0.08, 0.08, P.titanium, [0, BASE_H, -0.06]);
        addBox(doc, buf, m, 0.92, 0.54, 0.58, P.ceramic, [-0.08, BASE_H + 0.35, -0.14]);
        addBox(doc, buf, m, 0.94, 0.22, 0.6, P.glass, [-0.08, BASE_H + 0.36, -0.14]);
      },
      Comp_EmergencyWing: (doc, buf, m, P) => {
        // Prominent Architectural Medical Plus Beacon
        const cx = 0.0, cz = 0.18, cy = BASE_H + 0.88;
        addStandStrut(doc, buf, m, P, cx, cz, BASE_H + 0.08, cy - 0.22);
        addBox(doc, buf, m, 0.16, 0.52, 0.12, P.coralGlow, [cx, cy, cz]);
        addBox(doc, buf, m, 0.52, 0.16, 0.12, P.coralGlow, [cx, cy, cz]);
        addBox(doc, buf, m, 0.2, 0.56, 0.08, P.ceramic, [cx, cy, cz - 0.03]);
        addBox(doc, buf, m, 0.56, 0.2, 0.08, P.ceramic, [cx, cy, cz - 0.03]);
      },
      Comp_MainAtrium: (doc, buf, m, P) => {
        // GPS Location Map Pin for nearby clinic discovery
        addStandStrut(doc, buf, m, P, -0.44, 0.28, BASE_H + 0.08, BASE_H + 0.42);
        addCyl(doc, buf, m, 0.16, 0.02, 0.28, P.emeraldGlow, [-0.44, BASE_H + 0.56, 0.28], [0, 0, 0], 18);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.16, 20, 14), P.emeraldGlow, { pos: [-0.44, BASE_H + 0.74, 0.28] });
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.08, 16, 12), P.ceramic, { pos: [-0.44, BASE_H + 0.74, 0.36] });
      },
      Comp_PatientTower: (doc, buf, m, P) => {
        // Offline-ready Telemedicine Stanchion Terminal on East wing
        addBox(doc, buf, m, 0.28, 0.78, 0.24, P.darkAlloy, [0.46, BASE_H + 0.47, -0.02]);
        addBox(doc, buf, m, 0.22, 0.52, 0.02, P.emeraldGlow, [0.46, BASE_H + 0.56, 0.1]);
      },
      Comp_HelipadRoof: (doc, buf, m, P) => {
        // Multilingual Acoustic Sound-Wave Halos crowned over pavilion
        addTorus(doc, buf, m, 0.44, 0.015, P.cyanGlow, [0, BASE_H + 1.24, 0.04], [Math.PI / 2, 0, 0]);
        addTorus(doc, buf, m, 0.3, 0.014, P.emeraldGlow, [0, BASE_H + 1.36, 0.04], [Math.PI / 2, 0, 0]);
      },
    },
  },

  'duelverse-arena.glb': {
    accent: 'amberGlow',
    groups: {
      Comp_LobbyHub: (doc, buf, m, P) => {
        // Illuminated hexagonal Esports Arena Stage
        addCyl(doc, buf, m, 0.74, 0.78, 0.08, P.darkAlloy, [0, BASE_H + 0.04, 0], [0, 0, 0], 6);
        addCyl(doc, buf, m, 0.64, 0.64, 0.02, P.glassDark, [0, BASE_H + 0.09, 0], [0, 0, 0], 6);
        addTorus(doc, buf, m, 0.66, 0.015, P.amberGlow, [0, BASE_H + 0.09, 0]);
      },
      Comp_PlayerPods: (doc, buf, m, P) => {
        // Two symmetric Ergonomic Esports Controller Stations facing center arena
        for (const sx of [-1, 1]) {
          const px = sx * 0.42;
          const matAccent = sx < 0 ? P.cyanGlow : P.coralGlow;
          addBox(doc, buf, m, 0.24, 0.44, 0.32, P.titanium, [px, BASE_H + 0.31, 0.06]);
          addBox(doc, buf, m, 0.04, 0.32, 0.36, matAccent, [px - sx * 0.1, BASE_H + 0.56, 0.06]);
          // Joystick spheres
          addCyl(doc, buf, m, 0.015, 0.015, 0.12, P.chrome, [px - sx * 0.02, BASE_H + 0.59, 0.12], [0, 0, 0], 10);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.04, 14, 10), matAccent, { pos: [px - sx * 0.02, BASE_H + 0.66, 0.12] });
        }
      },
      Comp_ScoreboardArch: (doc, buf, m, P) => {
        // Overhead Suspended Live Match Scoreboard Jumbotron Arch
        for (const sx of [-0.52, 0.52]) {
          addStandStrut(doc, buf, m, P, sx, -0.32, BASE_H + 0.09, BASE_H + 1.04);
        }
        addBox(doc, buf, m, 1.12, 0.34, 0.14, P.darkAlloy, [0, BASE_H + 1.06, -0.32]);
        addBox(doc, buf, m, 0.98, 0.24, 0.16, P.screenDark, [0, BASE_H + 1.06, -0.32]);
        addBox(doc, buf, m, 0.38, 0.14, 0.17, P.cyanGlow, [-0.26, BASE_H + 1.06, -0.32]);
        addBox(doc, buf, m, 0.38, 0.14, 0.17, P.coralGlow, [0.26, BASE_H + 1.06, -0.32]);
      },
      Comp_MiniGameHolo: (doc, buf, m, P) => {
        // Hovering Championship Victory Trophy / Arena Core Crystal
        addCyl(doc, buf, m, 0.12, 0.18, 0.16, P.gold, [0, BASE_H + 0.18, 0.02], [0, 0, 0], 18);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.24, 0), P.amberGlow, { pos: [0, BASE_H + 0.56, 0.02] });
        addTorus(doc, buf, m, 0.32, 0.014, P.gold, [0, BASE_H + 0.56, 0.02], [0.45, 0.2, 0]);
      },
    },
  },

  'music-studio.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_MixerConsole: (doc, buf, m, P) => {
        // Angled Stark HUD Tactile DJ & Equalizer Mixing Console
        addBox(doc, buf, m, 0.98, 0.2, 0.58, P.darkAlloy, [0, BASE_H + 0.1, 0.12], [0.16, 0, 0]);
        addBox(doc, buf, m, 0.9, 0.04, 0.5, P.matteSlate, [0, BASE_H + 0.2, 0.12], [0.16, 0, 0]);
        // Twin Jog Wheels
        for (const x of [-0.28, 0.28]) {
          addCyl(doc, buf, m, 0.14, 0.15, 0.045, P.chrome, [x, BASE_H + 0.24, 0.18], [0.16, 0, 0], 28);
          addTorus(doc, buf, m, 0.145, 0.01, P.cyanGlow, [x, BASE_H + 0.24, 0.18], [Math.PI / 2 + 0.16, 0, 0]);
        }
        // Center EQ Spectrum Faders
        for (let i = -3; i <= 3; i++) {
          const fh = 0.08 + Math.abs(Math.sin(i * 0.9)) * 0.18;
          addBox(doc, buf, m, 0.032, fh, 0.032, i % 2 === 0 ? P.cyanGlow : P.coralGlow, [i * 0.055, BASE_H + 0.24 + fh / 2, 0.0]);
        }
      },
      Comp_SynthDeck: (doc, buf, m, P) => {
        // Curved Spider-Man/Avengers-inspired Transparent HUD Audio Display Arc
        for (const sx of [-0.42, 0.42]) {
          addStandStrut(doc, buf, m, P, sx, -0.26, BASE_H + 0.06, BASE_H + 0.72);
        }
        addBox(doc, buf, m, 1.02, 0.54, 0.04, P.glass, [0, BASE_H + 0.86, -0.26], [0.06, 0, 0]);
        addBox(doc, buf, m, 1.04, 0.04, 0.06, P.titanium, [0, BASE_H + 1.13, -0.26], [0.06, 0, 0]);
        addBox(doc, buf, m, 1.04, 0.04, 0.06, P.titanium, [0, BASE_H + 0.59, -0.26], [0.06, 0, 0]);
        // Waveform bars inside glass visor
        for (let i = -6; i <= 6; i++) {
          const wh = 0.08 + Math.cos(i * 0.55) ** 2 * 0.26;
          addBox(doc, buf, m, 0.036, wh, 0.02, i % 2 === 0 ? P.cyanGlow : P.blueGlow, [i * 0.072, BASE_H + 0.86, -0.24]);
        }
      },
      Comp_SpeakerArray: (doc, buf, m, P) => {
        // Twin Acoustic Studio Reference Monitor Towers with Copper Cones
        for (const sx of [-1, 1]) {
          const px = sx * 0.64;
          addBox(doc, buf, m, 0.26, 0.76, 0.3, P.darkAlloy, [px, BASE_H + 0.38, -0.06], [0, -sx * 0.28, 0]);
          addTorus(doc, buf, m, 0.085, 0.015, P.copper, [px - sx * 0.02, BASE_H + 0.34, 0.08], [0, -sx * 0.28, 0]);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.055, 16, 12), P.matteSlate, { pos: [px - sx * 0.02, BASE_H + 0.34, 0.08] });
          addTorus(doc, buf, m, 0.05, 0.01, P.cyanGlow, [px - sx * 0.02, BASE_H + 0.58, 0.08], [0, -sx * 0.28, 0]);
        }
      },
    },
  },

  'digital-room.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_IndexCore: (doc, buf, m, P) => {
        // Sleek Architect Oak & Slate Sanctuary Floor Base
        addRoundedSlab(doc, buf, m, 1.24, 1.1, 0.06, 0.07, P.walnut, [0, BASE_H, 0]);
      },
      Comp_LinkVault: (doc, buf, m, P) => {
        // Modular Color-Coded Cloud & Drive Knowledge Rack
        addBox(doc, buf, m, 0.38, 0.96, 0.34, P.darkAlloy, [-0.38, BASE_H + 0.54, -0.22]);
        for (const [ry, mat] of [
          [0.24, P.cyanGlow],
          [0.44, P.emeraldGlow],
          [0.64, P.amberGlow],
          [0.84, P.coralGlow],
        ]) {
          addBox(doc, buf, m, 0.32, 0.1, 0.36, mat, [-0.38, BASE_H + ry, -0.22]);
        }
      },
      Comp_RoomDesk: (doc, buf, m, P) => {
        // Minimalist Dual-Screen Developer Desk
        addBox(doc, buf, m, 0.64, 0.05, 0.44, P.walnut, [0.22, BASE_H + 0.42, 0.18]);
        for (const lx of [-0.26, 0.26]) {
          addBox(doc, buf, m, 0.04, 0.36, 0.36, P.titanium, [0.22 + lx, BASE_H + 0.24, 0.18]);
        }
        addBox(doc, buf, m, 0.44, 0.26, 0.03, P.screenDark, [0.22, BASE_H + 0.62, 0.06]);
        addBox(doc, buf, m, 0.4, 0.22, 0.014, P.blueGlow, [0.22, BASE_H + 0.62, 0.08]);
      },
      Comp_MediaWall: (doc, buf, m, P) => {
        // Elevated Curved Media & Video Archive Display
        addStandStrut(doc, buf, m, P, 0.22, -0.34, BASE_H + 0.06, BASE_H + 0.86);
        addBox(doc, buf, m, 0.72, 0.44, 0.04, P.darkAlloy, [0.22, BASE_H + 1.06, -0.34]);
        addBox(doc, buf, m, 0.64, 0.36, 0.02, P.coralGlow, [0.22, BASE_H + 1.06, -0.31]);
      },
    },
  },

  'meridian-news.glb': {
    accent: 'amberGlow',
    groups: {
      Comp_BroadcastDesk: (doc, buf, m, P) => {
        // Curved Broadcast Newsroom Desk
        addCyl(doc, buf, m, 0.58, 0.64, 0.28, P.titanium, [0, BASE_H + 0.14, 0.14], [0, 0, 0], 24, Math.PI, Math.PI);
        addBox(doc, buf, m, 0.96, 0.06, 0.42, P.darkAlloy, [0, BASE_H + 0.3, 0.12]);
        addBox(doc, buf, m, 0.84, 0.04, 0.04, P.amberGlow, [0, BASE_H + 0.24, 0.32]);
      },
      Comp_TickerWall: (doc, buf, m, P) => {
        // Multi-Pane Regional & Geopolitics Live News Matrix
        addBox(doc, buf, m, 1.08, 0.62, 0.05, P.darkAlloy, [0, BASE_H + 0.76, -0.34]);
        addBox(doc, buf, m, 0.98, 0.12, 0.03, P.amberGlow, [0, BASE_H + 0.96, -0.3]);
        addBox(doc, buf, m, 0.46, 0.34, 0.03, P.cyanGlow, [-0.25, BASE_H + 0.68, -0.3]);
        addBox(doc, buf, m, 0.46, 0.34, 0.03, P.blueGlow, [0.25, BASE_H + 0.68, -0.3]);
      },
      Comp_AIRadarTools: (doc, buf, m, P) => {
        // Brushed Brass Meridian World Globe
        addStandStrut(doc, buf, m, P, 0, 0.08, BASE_H + 0.32, BASE_H + 0.58);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.24, 28, 20), P.glassDark, { pos: [0, BASE_H + 0.72, 0.08] });
        addTorus(doc, buf, m, 0.28, 0.015, P.gold, [0, BASE_H + 0.72, 0.08], [0.35, 0.4, 0]);
        addTorus(doc, buf, m, 0.25, 0.01, P.amberGlow, [0, BASE_H + 0.72, 0.08], [Math.PI / 2, 0, 0]);
      },
      Comp_RefreshBeacon: (doc, buf, m, P) => {
        // Rooftop 6-Hour Auto-Refresh Satellite Dish
        addStandStrut(doc, buf, m, P, 0.42, -0.34, BASE_H + 1.04, BASE_H + 1.24);
        addCyl(doc, buf, m, 0.22, 0.03, 0.1, P.chrome, [0.42, BASE_H + 1.32, -0.34], [0.5, -0.4, 0], 20);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.04, 12, 10), P.amberGlow, { pos: [0.42, BASE_H + 1.44, -0.26] });
      },
    },
  },

  'aego-emergency.glb': {
    accent: 'coralGlow',
    groups: {
      Comp_EmergencyBase: (doc, buf, m, P) => {
        // Brushed Ceramic & Medical Alloy Base Cradle + Handheld Mobile Medical Device
        addRoundedSlab(doc, buf, m, 0.86, 0.76, 0.08, 0.08, P.ceramic, [0, BASE_H, 0.04]);
        addStandStrut(doc, buf, m, P, -0.18, 0.14, BASE_H + 0.08, BASE_H + 0.28);
        addRoundedSlab(doc, buf, m, 0.46, 0.055, 0.82, 0.055, P.darkAlloy, [-0.18, BASE_H + 0.2, 0.14], [-0.28, 0.18, 0]);
        addBox(doc, buf, m, 0.4, 0.72, 0.02, P.matteSlate, [-0.15, BASE_H + 0.56, 0.06], [-0.28, 0.18, 0]);
        addBox(doc, buf, m, 0.34, 0.16, 0.015, P.coralGlow, [-0.15, BASE_H + 0.76, -0.01], [-0.28, 0.18, 0]);
      },
      Comp_EmergencyBeacon: (doc, buf, m, P) => {
        // Emergency SOS Beacon + Sculpted First-Aid Cross Prism
        addStandStrut(doc, buf, m, P, 0.38, -0.08, BASE_H + 0.08, BASE_H + 0.44);
        addBox(doc, buf, m, 0.14, 0.44, 0.12, P.coralGlow, [0.38, BASE_H + 0.72, -0.08]);
        addBox(doc, buf, m, 0.44, 0.14, 0.12, P.coralGlow, [0.38, BASE_H + 0.72, -0.08]);
      },
      Comp_ChatGlass: (doc, buf, m, P) => {
        // Suspended Translucent Medical AI Chat Bubble Cards
        addStandStrut(doc, buf, m, P, 0.26, 0.22, BASE_H + 0.08, BASE_H + 0.46);
        addBox(doc, buf, m, 0.42, 0.22, 0.03, P.glass, [0.26, BASE_H + 0.62, 0.22]);
        addBox(doc, buf, m, 0.32, 0.05, 0.04, P.emeraldGlow, [0.26, BASE_H + 0.65, 0.22]);
      },
      Comp_ThemeFrame: (doc, buf, m, P) => {
        // Light & Dark Theme Symmetry Halo (Split Ivory / Slate Dual Frame)
        addBox(doc, buf, m, 0.36, 0.04, 0.06, P.ceramic, [-0.18, BASE_H + 1.18, 0]);
        addBox(doc, buf, m, 0.36, 0.04, 0.06, P.darkAlloy, [0.18, BASE_H + 1.18, 0]);
        addTorus(doc, buf, m, 0.56, 0.014, P.coralGlow, [0, BASE_H + 0.76, 0], [Math.PI / 2, 0, 0]);
      },
    },
  },

  'library-center.glb': {
    accent: 'violetGlow',
    groups: {
      Comp_KnowledgePlaza: (doc, buf, m, P) => {
        // Cosmic Glassmorphism Tiered Plinth
        addCyl(doc, buf, m, 0.7, 0.76, 0.1, P.matteSlate, [0, BASE_H + 0.05, 0], [0, 0, 0], 32);
        addTorus(doc, buf, m, 0.72, 0.014, P.violetGlow, [0, BASE_H + 0.1, 0]);
      },
      Comp_ArchiveStacks: (doc, buf, m, P) => {
        // Two Architectural Knowledge Archive Shelves holding color-coded volumes
        for (const sx of [-0.42, 0.42]) {
          addBox(doc, buf, m, 0.34, 0.92, 0.24, P.titanium, [sx, BASE_H + 0.56, -0.18]);
          for (const [by, mat] of [
            [0.24, P.cyanGlow],
            [0.48, P.violetGlow],
            [0.72, P.amberGlow],
          ]) {
            addBox(doc, buf, m, 0.26, 0.14, 0.18, mat, [sx, BASE_H + by + 0.04, -0.15]);
          }
        }
      },
      Comp_LibraryAtrium: (doc, buf, m, P) => {
        // Suspended Translucent Cosmic Glassmorphism Vault Prism
        addStandStrut(doc, buf, m, P, 0, 0.06, BASE_H + 0.1, BASE_H + 0.42);
        addBox(doc, buf, m, 0.44, 0.58, 0.44, P.glass, [0, BASE_H + 0.72, 0.06], [0, Math.PI / 4, 0]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.16, 0), P.violetGlow, { pos: [0, BASE_H + 0.72, 0.06] });
      },
      Comp_LectureTheater: (doc, buf, m, P) => {
        // Front Quick-Access Bookmark Navigation Tablet Bar
        addBox(doc, buf, m, 0.72, 0.06, 0.26, P.darkAlloy, [0, BASE_H + 0.18, 0.44], [0.35, 0, 0]);
        for (let i = -2; i <= 2; i++) {
          addBox(doc, buf, m, 0.1, 0.04, 0.16, P.cyanGlow, [i * 0.13, BASE_H + 0.22, 0.44], [0.35, 0, 0]);
        }
      },
    },
  },

  'commerce-hub.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_FulfillmentHub: (doc, buf, m, P) => {
        // Polished Analytics Platform Deck + 3D Rising Performance Bars
        addRoundedSlab(doc, buf, m, 1.18, 0.96, 0.08, 0.08, P.darkAlloy, [0, BASE_H, 0]);
      },
      Comp_CatalogDome: (doc, buf, m, P) => {
        // Illuminated Multi-Series 3D Competitor Price Analytics Bar Matrix
        const heights = [0.28, 0.46, 0.68, 0.52, 0.88];
        const mats = [P.titanium, P.blueGlow, P.emeraldGlow, P.amberGlow, P.emeraldGlow];
        heights.forEach((bh, i) => {
          const x = -0.36 + i * 0.18;
          addBox(doc, buf, m, 0.12, bh, 0.16, mats[i], [x, BASE_H + 0.08 + bh / 2, -0.16]);
        });
      },
      Comp_StorefrontPavilion: (doc, buf, m, P) => {
        // Curved Holographic Localized Ad Screen floating forward
        addStandStrut(doc, buf, m, P, 0.34, 0.26, BASE_H + 0.08, BASE_H + 0.48);
        addBox(doc, buf, m, 0.48, 0.34, 0.03, P.glass, [0.34, BASE_H + 0.66, 0.26], [0, -0.24, 0]);
        addBox(doc, buf, m, 0.4, 0.1, 0.04, P.emeraldGlow, [0.34, BASE_H + 0.72, 0.26], [0, -0.24, 0]);
      },
      Comp_CheckoutAtrium: (doc, buf, m, P) => {
        // Inverted Funnel Telemetry Node for Creator Conversion Performance
        addStandStrut(doc, buf, m, P, -0.38, 0.24, BASE_H + 0.08, BASE_H + 0.32);
        addCyl(doc, buf, m, 0.24, 0.07, 0.46, P.emeraldGlow, [-0.38, BASE_H + 0.58, 0.24], [0, 0, 0], 20);
        addTorus(doc, buf, m, 0.26, 0.014, P.gold, [-0.38, BASE_H + 0.82, 0.24]);
      },
    },
  },

  'ad-evidence.glb': {
    accent: 'blueGlow',
    groups: {
      Comp_VerifyBase: (doc, buf, m, P) => {
        // Optical Forensic Examination Plinth
        addCyl(doc, buf, m, 0.68, 0.74, 0.08, P.titanium, [0, BASE_H + 0.04, 0], [0, 0, 0], 32);
      },
      Comp_SourcePillars: (doc, buf, m, P) => {
        // 5 Symmetric Evidence Pillars (Brand, Product, Retailer, Independent, Consumer)
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * 0.75 + (i / 4) * Math.PI * 1.5;
          const r = 0.5;
          const px = Math.sin(a) * r;
          const pz = Math.cos(a) * r;
          addCyl(doc, buf, m, 0.07, 0.09, 0.68, P.darkAlloy, [px, BASE_H + 0.42, pz], [0, 0, 0], 16);
          addCyl(doc, buf, m, 0.075, 0.075, 0.06, i === 2 ? P.emeraldGlow : P.blueGlow, [px, BASE_H + 0.78, pz], [0, 0, 0], 16);
        }
      },
      Comp_ClaimPrism: (doc, buf, m, P) => {
        // Central Ad Claim Prism suspended inside the 5 verification columns
        addStandStrut(doc, buf, m, P, 0, 0, BASE_H + 0.08, BASE_H + 0.42);
        addBox(doc, buf, m, 0.44, 0.58, 0.05, P.glass, [0, BASE_H + 0.72, 0]);
        addBox(doc, buf, m, 0.34, 0.14, 0.06, P.emeraldGlow, [0, BASE_H + 0.84, 0]);
        addBox(doc, buf, m, 0.34, 0.14, 0.06, P.amberGlow, [0, BASE_H + 0.62, 0]);
      },
      Comp_AuditLens: (doc, buf, m, P) => {
        // Brushed Titanium Optical Magnifying Verification Ring & Lens floating front-upper
        addStandStrut(doc, buf, m, P, 0, 0.3, BASE_H + 0.08, BASE_H + 0.72);
        addTorus(doc, buf, m, 0.24, 0.024, P.chrome, [0, BASE_H + 0.96, 0.3], [0, 0, 0]);
        addCyl(doc, buf, m, 0.22, 0.22, 0.024, P.glass, [0, BASE_H + 0.96, 0.3], [Math.PI / 2, 0, 0], 28);
      },
    },
  },

  'v-vision-engine.glb': {
    accent: 'cyanGlow',
    groups: {
      Comp_TerminalBase: (doc, buf, m, P) => {
        // C Code Execution Terminal Workspace Screen
        addRoundedSlab(doc, buf, m, 1.16, 0.92, 0.07, 0.07, P.darkAlloy, [0, BASE_H, 0.04]);
        addBox(doc, buf, m, 0.58, 0.76, 0.05, P.matteSlate, [-0.28, BASE_H + 0.48, -0.24], [0, 0.22, 0]);
        addBox(doc, buf, m, 0.5, 0.66, 0.02, P.screenDark, [-0.28, BASE_H + 0.48, -0.21], [0, 0.22, 0]);
        // Indented C Code syntax bars
        for (const [cy, cw, mat] of [
          [0.7, 0.32, P.violetGlow],
          [0.6, 0.24, P.cyanGlow],
          [0.5, 0.38, P.emeraldGlow],
          [0.4, 0.28, P.amberGlow],
          [0.3, 0.34, P.cyanGlow],
        ]) {
          addBox(doc, buf, m, cw, 0.04, 0.02, mat, [-0.3 + cw * 0.1, BASE_H + cy, -0.19], [0, 0.22, 0]);
        }
      },
      Comp_MemoryStack: (doc, buf, m, P) => {
        // Stacked Segmented 3D Memory & Variable Frames (Stack / Heap slots)
        for (let i = 0; i < 4; i++) {
          const y = BASE_H + 0.16 + i * 0.22;
          const isPtr = i === 2;
          addBox(doc, buf, m, 0.44, 0.15, 0.36, isPtr ? P.cyanGlow : P.titanium, [0.34, y, -0.14]);
          addBox(doc, buf, m, 0.46, 0.02, 0.38, P.matteSlate, [0.34, y + 0.085, -0.14]);
        }
      },
      Comp_PointerGraph: (doc, buf, m, P) => {
        // Linked-List / Array Memory Node Graph linked with Brass Pointer Arrows
        addStandStrut(doc, buf, m, P, -0.24, 0.3, BASE_H + 0.07, BASE_H + 0.34);
        addStandStrut(doc, buf, m, P, 0.32, 0.28, BASE_H + 0.07, BASE_H + 0.34);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.14, 20, 14), P.emeraldGlow, { pos: [-0.24, BASE_H + 0.42, 0.3] });
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.14, 20, 14), P.amberGlow, { pos: [0.32, BASE_H + 0.42, 0.28] });
        addCyl(doc, buf, m, 0.024, 0.024, 0.54, P.gold, [0.04, BASE_H + 0.42, 0.29], [0, 0, Math.PI / 2], 14);
      },
      Comp_ExecutionHalo: (doc, buf, m, P) => {
        // Function Call Stack Tracer Ring crowning the runtime visualizer
        addTorus(doc, buf, m, 0.56, 0.018, P.cyanGlow, [0, BASE_H + 1.12, -0.02], [Math.PI / 2 - 0.18, 0.14, 0]);
        addGeo(doc, buf, m, new THREE.OctahedronGeometry(0.12, 0), P.gold, { pos: [0.54, BASE_H + 1.22, 0.06] });
      },
    },
  },

  'pathwise-gps.glb': {
    accent: 'emeraldGlow',
    groups: {
      Comp_TerrainMap: (doc, buf, m, P) => {
        // Precision Topographic Stepped Map Relief
        addRoundedSlab(doc, buf, m, 1.18, 1.0, 0.09, 0.08, P.darkAlloy, [0, BASE_H, 0]);
        addBox(doc, buf, m, 1.02, 0.06, 0.84, P.matteSlate, [0, BASE_H + 0.12, 0]);
        addBox(doc, buf, m, 0.44, 0.16, 0.38, P.titanium, [-0.26, BASE_H + 0.2, -0.22]);
        addBox(doc, buf, m, 0.36, 0.24, 0.32, P.titanium, [0.28, BASE_H + 0.24, 0.16]);
      },
      Comp_RoutePath: (doc, buf, m, P) => {
        // Sculpted Glowing GPS Journey Route Ribbon curving cleanly across terrain
        const pts = [
          new THREE.Vector3(-0.42, BASE_H + 0.2, 0.32),
          new THREE.Vector3(-0.18, BASE_H + 0.32, 0.08),
          new THREE.Vector3(0.12, BASE_H + 0.32, -0.18),
          new THREE.Vector3(0.4, BASE_H + 0.28, -0.3),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeo = new THREE.TubeGeometry(curve, 28, 0.028, 10, false);
        addGeo(doc, buf, m, tubeGeo, P.emeraldGlow);
      },
      Comp_LandmarkPins: (doc, buf, m, P) => {
        // Three Precision Brushed-Brass & Amber Interactive Memory Quiz Map Pins
        for (const [px, py, pz, mat] of [
          [-0.4, BASE_H + 0.36, 0.32, P.cyanGlow],
          [0.08, BASE_H + 0.46, -0.16, P.amberGlow],
          [0.4, BASE_H + 0.42, -0.3, P.emeraldGlow],
        ]) {
          addCyl(doc, buf, m, 0.08, 0.012, 0.18, mat, [px, py, pz], [0, 0, 0], 16);
          addGeo(doc, buf, m, new THREE.SphereGeometry(0.08, 16, 12), mat, { pos: [px, py + 0.1, pz] });
        }
      },
      Comp_GpsTracker: (doc, buf, m, P) => {
        // Elevated Precision Compass + Orbital GPS Companion
        addStandStrut(doc, buf, m, P, 0, 0.04, BASE_H + 0.15, BASE_H + 0.96);
        addCyl(doc, buf, m, 0.26, 0.28, 0.08, P.gold, [0, BASE_H + 1.0, 0.04], [0, 0, 0], 28);
        addCyl(doc, buf, m, 0.22, 0.22, 0.03, P.ceramic, [0, BASE_H + 1.05, 0.04], [0, 0, 0], 28);
        addCyl(doc, buf, m, 0.01, 0.04, 0.18, P.coralGlow, [0, BASE_H + 1.08, 0.0], [Math.PI / 2, 0, 0], 8);
        addCyl(doc, buf, m, 0.01, 0.04, 0.18, P.darkAlloy, [0, BASE_H + 1.08, 0.08], [-Math.PI / 2, 0, 0], 8);
      },
    },
  },

  'finance-vault.glb': {
    accent: 'gold',
    groups: {
      Comp_TreasuryBase: (doc, buf, m, P) => {
        // Armored Brushed Steel Currency Exchange Console
        addRoundedSlab(doc, buf, m, 1.14, 0.92, 0.08, 0.08, P.darkAlloy, [0, BASE_H, 0]);
        addBox(doc, buf, m, 0.56, 0.52, 0.32, P.titanium, [-0.28, BASE_H + 0.34, -0.18]);
        addBox(doc, buf, m, 0.46, 0.32, 0.03, P.screenDark, [-0.28, BASE_H + 0.42, -0.01]);
        addBox(doc, buf, m, 0.38, 0.06, 0.035, P.emeraldGlow, [-0.28, BASE_H + 0.48, 0]);
      },
      Comp_VaultCore: (doc, buf, m, P) => {
        // Failover Exchange Rate Armor Vault Cube with Gold Security Ring
        addBox(doc, buf, m, 0.38, 0.48, 0.38, P.darkAlloy, [0.32, BASE_H + 0.32, -0.18]);
        addTorus(doc, buf, m, 0.13, 0.018, P.gold, [0.32, BASE_H + 0.32, 0.02], [0, 0, 0]);
        addCyl(doc, buf, m, 0.04, 0.04, 0.04, P.chrome, [0.32, BASE_H + 0.32, 0.03], [Math.PI / 2, 0, 0], 14);
      },
      Comp_TradingFloor: (doc, buf, m, P) => {
        // Twin Stacked Precision Currency Reserve Beams & Gold Coins
        for (const [cx, r, h] of [
          [-0.24, 0.1, 0.18],
          [0.0, 0.11, 0.26],
          [0.24, 0.1, 0.2],
        ]) {
          addCyl(doc, buf, m, r, r, h, P.gold, [cx, BASE_H + 0.08 + h / 2, 0.28], [0, 0, 0], 24);
        }
      },
      Comp_ClearingTower: (doc, buf, m, P) => {
        // Elevated Multi-Axis Global FX Balance Beam & Gimbal Sphere
        addStandStrut(doc, buf, m, P, 0.02, 0.04, BASE_H + 0.08, BASE_H + 0.94);
        addBox(doc, buf, m, 0.88, 0.04, 0.06, P.gold, [0.02, BASE_H + 0.98, 0.04], [0, 0, 0.08]);
        addGeo(doc, buf, m, new THREE.SphereGeometry(0.18, 22, 16), P.glassDark, { pos: [0.02, BASE_H + 1.04, 0.04] });
        addTorus(doc, buf, m, 0.24, 0.012, P.emeraldGlow, [0.02, BASE_H + 1.04, 0.04], [0.45, 0.3, 0]);
        addCyl(doc, buf, m, 0.12, 0.12, 0.025, P.gold, [-0.38, BASE_H + 0.78, 0.04], [0, 0, 0], 20);
        addCyl(doc, buf, m, 0.12, 0.12, 0.025, P.gold, [0.42, BASE_H + 0.84, 0.04], [0, 0, 0], 20);
      },
    },
  },
};

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const [filename, spec] of Object.entries(BUILDERS)) {
  const doc = new Document();
  const buf = doc.createBuffer('main');
  const scene = doc.createScene(filename.replace('.glb', ''));
  const P = createPalette(doc);

  let isFirstGroup = true;
  for (const [groupName, buildFn] of Object.entries(spec.groups)) {
    const node = doc.createNode(groupName);
    const mesh = doc.createMesh(groupName);
    node.setMesh(mesh);
    scene.addChild(node);

    if (isFirstGroup) {
      addExhibitionStage(doc, buf, mesh, P, P[spec.accent]);
      isFirstGroup = false;
    }

    buildFn(doc, buf, mesh, P);
  }

  await doc.transform(
    prune(),
    dedup(),
    quantize(),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' })
  );

  const glbBytes = await io.writeBinary(doc);
  fs.writeFileSync(path.join(OUT_DIR, filename), glbBytes);
  console.log(`Built bespoke hardware diorama ${filename} (${(glbBytes.byteLength / 1024).toFixed(1)} KB)`);
}
