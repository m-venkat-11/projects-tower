/**
 * Downloads verified open-licensed (CC0 / CC BY 4.0) 3D models from Polyfork, Kenney,
 * and Kit-Cidade into `.cache/vendor-glbs/`, embedding any external texture references
 * so `build-project-glbs.mjs` can compose all 14 project GLBs deterministically offline.
 */
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO(fetch)
  .setAllowNetwork(true)
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const CACHE_DIR = path.resolve('.cache/vendor-glbs');
fs.mkdirSync(CACHE_DIR, { recursive: true });

export const VENDOR_GLB_CATALOG = {
  // Bay 01 WORLDPORT
  'art-deco-setback-tower': 'https://polyfork.dev/cdn/art-deco-setback-tower-b3a788.glb',
  'chrysler-spire': 'https://polyfork.dev/cdn/art-deco-tower-with-6e77d8.glb',
  'elevated-landing-pad': 'https://polyfork.dev/cdn/elevated-landing-pad-7279fb.glb',
  'comm-satellite': 'https://polyfork.dev/cdn/comm-satellite-fdc2cd.glb',

  // Bay 02 GylphPad
  'smartphone': 'https://polyfork.dev/cdn/smartphone-5f05e5.glb',
  'desk-mouse': 'https://polyfork.dev/cdn/desk-mouse-2c7d42.glb',
  'laptop-pf': 'https://polyfork.dev/cdn/laptop-e775ba.glb',
  'camera-gizmo': 'https://polyfork.dev/cdn/camera-gizmo-2d038e.glb',
  'radar-aerial': 'https://polyfork.dev/cdn/radar-aerial-mast-f88914.glb',

  // Bay 03 Swasthya Connect
  'hospital-building': 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/models/publicos/hospital.glb',
  'ct-scanner': 'https://polyfork.dev/cdn/ct-scanner-gantry-2032b8.glb',
  'vital-signs': 'https://polyfork.dev/cdn/vital-signs-monitor-632560.glb',
  'ambulance': 'https://polyfork.dev/cdn/ambulance-van-29919a.glb',
  'air-ambulance': 'https://polyfork.dev/cdn/air-ambulance-helicopter-ed9acc.glb',

  // Bay 04 DuelVerse
  'arena-floor': 'https://polyfork.dev/cdn/medialuna-arena-floor-1feb7b.glb',
  'combat-robot': 'https://polyfork.dev/cdn/combat-robot-17a943.glb',
  'arcade-machine': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/mini-arcade/arcade-machine.glb',
  'heater-shield': 'https://polyfork.dev/cdn/heater-shield-c51b76.glb',
  'sword': 'https://polyfork.dev/cdn/sword-0e681b.glb',
  'trophy': 'https://polyfork.dev/cdn/trophy-8b9bd5.glb',

  // Bay 05 Pixel Audio Deck
  'boombox': 'https://polyfork.dev/cdn/boombox-d0048f.glb',
  'party-speaker': 'https://polyfork.dev/cdn/portable-party-speaker-92cdc1.glb',
  'headphones': 'https://polyfork.dev/cdn/headphones-d3e940.glb',
  'radio': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/radio.glb',
  'curved-panel': 'https://polyfork.dev/cdn/curved-panel-97d28a.glb',

  // Bay 06 Digital Room
  'bed-single': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/bedSingle.glb',
  'desk': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/desk.glb',
  'chair-desk': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/chairDesk.glb',
  'computer-screen': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/computerScreen.glb',
  'bookcase-open': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/bookcaseOpen.glb',
  'tv-modern': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/televisionModern.glb',
  'potted-plant': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/furniture/pottedPlant.glb',

  // Bay 07 Meridian Brief
  'newspaper-box': 'https://polyfork.dev/cdn/newspaper-box-3f2c0e.glb',
  'classroom-globe': 'https://polyfork.dev/cdn/classroom-globe-16a96e.glb',
  'lit-monitors': 'https://polyfork.dev/cdn/computer-bench-run-lit-87d9cf.glb',
  'flat-screen-tv': 'https://polyfork.dev/cdn/flat-screen-television-97b1f3.glb',

  // Bay 08 AEGO
  'fire-station': 'https://polyfork.dev/cdn/fire-station-e2b756.glb',
  'fire-engine': 'https://polyfork.dev/cdn/fire-engine-7d476b.glb',
  'fire-alarm-box': 'https://polyfork.dev/cdn/fire-alarm-call-box-56d332.glb',
  'landing-beacon': 'https://polyfork.dev/cdn/landing-beacon-389372.glb',
  'companion-drone': 'https://polyfork.dev/cdn/companion-drone-1d073f.glb',

  // Bay 09 Study Vault
  'library-building': 'https://raw.githubusercontent.com/kayquer/kit-cidade-lowpoly/main/models/publicos/biblioteca.glb',
  'book-stack': 'https://polyfork.dev/cdn/library-book-stack-double-ce8d7f.glb',
  'library-shelf': 'https://polyfork.dev/cdn/library-shelf-run-570904.glb',
  'book-trolley': 'https://polyfork.dev/cdn/book-trolley-18b1e1.glb',
  'faculty-desk': 'https://polyfork.dev/cdn/faculty-office-desk-a6575a.glb',

  // Bay 10 Braco Omnipulse
  'department-store': 'https://polyfork.dev/cdn/department-store-ffbd58.glb',
  'mobile-robot': 'https://polyfork.dev/cdn/autonomous-mobile-robot-0d4a64.glb',
  'shopping-cart': 'https://polyfork.dev/cdn/shopping-cart-369d44.glb',
  'cash-register': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/mini-arcade/cash-register.glb',
  'display-wall': 'https://raw.githubusercontent.com/shorepine/kenney/main/3d/space-station/display-wall-wide.glb',

  // Bay 11 AD-Evidence
  'billboard': 'https://polyfork.dev/cdn/roadside-billboard-c3c053.glb',
  'reflex-camera': 'https://polyfork.dev/cdn/35-mm-reflex-camera-dc12e7.glb',
  'microscope': 'https://polyfork.dev/cdn/research-microscope-77ce04.glb',
  'projector': 'https://polyfork.dev/cdn/process-projector-4173db.glb',
  'bench-tablet': 'https://polyfork.dev/cdn/bench-tablet-21c208.glb',

  // Bay 12 V-Vision
  'studio-camera': 'https://polyfork.dev/cdn/blimped-studio-camera-88ac7e.glb',
  'radar-head': 'https://polyfork.dev/cdn/surveillance-radar-head-8e6bd0.glb',
  'service-robot': 'https://polyfork.dev/cdn/service-robot-93f82e.glb',
  'server-rack': 'https://polyfork.dev/cdn/small-server-rack-8ae0a4.glb',
  'camera-dome': 'https://polyfork.dev/cdn/eye-in-the-sky-23fe89.glb',

  // Bay 13 Pathwise
  'hatchback': 'https://polyfork.dev/cdn/compact-hatchback-386417.glb',
  'route-sign': 'https://polyfork.dev/cdn/route-shield-sign-462947.glb',
  'compass': 'https://polyfork.dev/cdn/compass-343981.glb',
  'radar-mast': 'https://polyfork.dev/cdn/air-traffic-radar-mast-3e5642.glb',

  // Bay 14 Currency Converter
  'atm-terminal': 'https://polyfork.dev/cdn/atm-terminal-3b84f5.glb',
  'cash-counter': 'https://polyfork.dev/cdn/cash-counting-machine-1f6eca.glb',
  'gold-coin-stack': 'https://polyfork.dev/cdn/gold-coin-stack-a9ef52.glb',
  'gold-ingot': 'https://polyfork.dev/cdn/gold-ingot-85e62e.glb',
  'cash-bundle': 'https://polyfork.dev/cdn/banded-cash-bundle-7da278.glb',
  'gold-scale': 'https://polyfork.dev/cdn/gold-balance-scale-66497b.glb',
};

const entries = Object.entries(VENDOR_GLB_CATALOG);
let ok = 0;
let fail = 0;

for (const [key, url] of entries) {
  const outPath = path.join(CACHE_DIR, `${key}.glb`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
    ok++;
    continue;
  }
  try {
    const doc = await io.read(url);
    const bin = await io.writeBinary(doc);
    fs.writeFileSync(outPath, bin);
    console.log(`Fetched ${key}.glb (${(bin.byteLength / 1024).toFixed(1)} KB)`);
    ok++;
  } catch (err) {
    console.error(`FAILED ${key} (${url}):`, err.message);
    fail++;
  }
}

console.log(`\nVendor cache summary: ${ok} ok, ${fail} failed.`);
if (fail > 0) process.exit(1);
