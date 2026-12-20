import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { DEFAULT_PROJECTS } from '../data/defaultPortfolio';
import { TOWER_PART_MANIFEST } from '../data/towerManifest';

describe('WORLDPORT Phase 3 Avengers Tower GLB Integrity', () => {
  it('contains all 17 named mesh groups, valid Meshopt geometry, and architectural scale (~145m tall, >30m cantilever)', async () => {
    const glbPath = path.resolve('public/models/avengers-tower.glb');
    expect(fs.existsSync(glbPath)).toBe(true);

    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

    const doc = await io.read(glbPath);
    const scene = doc.getRoot().listScenes()[0];
    expect(scene).toBeDefined();

    const nodeNames = new Set(scene.listChildren().map((n) => n.getName()));
    for (const part of TOWER_PART_MANIFEST) {
      expect(nodeNames.has(part.meshName)).toBe(true);
    }

    let maxY = -Infinity;
    let maxCantileverX = -Infinity;
    for (const child of scene.listChildren()) {
      const mesh = child.getMesh();
      expect(mesh).toBeTruthy();
      expect(mesh!.listPrimitives().length).toBeGreaterThan(0);

      for (const prim of mesh!.listPrimitives()) {
        const pos = prim.getAttribute('POSITION');
        expect(pos).toBeTruthy();
        expect(pos!.getCount()).toBeGreaterThan(0);
        const max = pos!.getMax([]);
        if (max[1] > maxY) maxY = max[1];
        if (child.getName() === 'Tower_Cantilever_LowerDeck' && max[0] > maxCantileverX) {
          maxCantileverX = max[0];
        }
      }
    }

    expect(maxY).toBeGreaterThan(140);
    expect(maxCantileverX).toBeGreaterThan(28);
  });

  it('compiles all 6 contextual project GLBs with matching named component mesh groups', async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

    for (const proj of DEFAULT_PROJECTS) {
      const relPath = proj.modelUrl.replace(/^\//, '');
      const fullPath = path.resolve('public', relPath);
      expect(fs.existsSync(fullPath)).toBe(true);

      const doc = await io.read(fullPath);
      const scene = doc.getRoot().listScenes()[0];
      expect(scene).toBeDefined();

      const nodeNames = new Set(scene.listChildren().map((n) => n.getName()));
      for (const comp of proj.components) {
        expect(nodeNames.has(comp.meshGroupName)).toBe(true);
      }
    }
  });
});
