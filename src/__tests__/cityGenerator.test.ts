import { describe, expect, it } from 'vitest';
import { generateManhattanLayout, MANHATTAN_GRID } from '../utils/cityGenerator';

describe('WORLDPORT Phase 2 Manhattan Urban Grid Generator', () => {
  it('generates deterministic city buildings with zero overlap inside central tower plaza', () => {
    const layoutA = generateManhattanLayout('BALANCED');
    const layoutB = generateManhattanLayout('BALANCED');

    expect(layoutA.buildings.length).toBeGreaterThan(50);
    expect(layoutA.buildings).toEqual(layoutB.buildings);

    for (const b of layoutA.buildings) {
      const dist = Math.hypot(b.position[0], b.position[2]);
      expect(dist).toBeGreaterThanOrEqual(layoutA.plazaClearRadius);
    }
  });

  it('places every Manhattan building strictly inside its raised sidewalk parcel with zero road or building overlap', () => {
    const layout = generateManhattanLayout('ULTRA');
    const manhattan = layout.buildings.filter((b) => b.zone === 'manhattan');
    expect(manhattan.length).toBeGreaterThan(150);

    const halfBlockW = MANHATTAN_GRID.blockW / 2 - MANHATTAN_GRID.sidewalkMargin;
    const halfBlockD = MANHATTAN_GRID.blockD / 2 - MANHATTAN_GRID.sidewalkMargin;

    for (const b of manhattan) {
      const gx = Math.round(b.position[0] / MANHATTAN_GRID.pitchX);
      const gz = Math.round(b.position[2] / MANHATTAN_GRID.pitchZ);
      const blockX = gx * MANHATTAN_GRID.pitchX;
      const blockZ = gz * MANHATTAN_GRID.pitchZ;

      expect(Math.abs(b.position[0] - blockX) + b.scale[0] / 2).toBeLessThanOrEqual(halfBlockW + 0.05);
      expect(Math.abs(b.position[2] - blockZ) + b.scale[2] / 2).toBeLessThanOrEqual(halfBlockD + 0.05);
    }

    // Check pairwise non-overlap across all Manhattan buildings
    for (let i = 0; i < manhattan.length; i++) {
      const a = manhattan[i];
      for (let j = i + 1; j < manhattan.length; j++) {
        const b = manhattan[j];
        const dx = Math.abs(a.position[0] - b.position[0]);
        const dz = Math.abs(a.position[2] - b.position[2]);
        const overlapX = dx < (a.scale[0] + b.scale[0]) / 2 - 0.05;
        const overlapZ = dz < (a.scale[2] + b.scale[2]) / 2 - 0.05;
        expect(overlapX && overlapZ).toBe(false);
      }
    }
  });

  it('produces aligned sidewalks, road markings, rooftop water towers, urban trees, and live traffic lanes', () => {
    const layout = generateManhattanLayout('BALANCED');
    expect(layout.sidewalks.length).toBeGreaterThan(100);
    expect(layout.roadMarkings.length).toBeGreaterThan(200);
    expect(layout.waterTowers.length).toBeGreaterThan(10);
    expect(layout.trees.length).toBeGreaterThan(50);
    expect(layout.trafficLanes.length).toBeGreaterThan(8);
  });

  it('scales building and ring density cleanly across ULTRA, BALANCED, and LITE presets', () => {
    const ultra = generateManhattanLayout('ULTRA');
    const balanced = generateManhattanLayout('BALANCED');
    const lite = generateManhattanLayout('LITE');

    expect(ultra.buildings.length).toBeGreaterThan(balanced.buildings.length);
    expect(balanced.buildings.length).toBeGreaterThan(lite.buildings.length);
  });
});
