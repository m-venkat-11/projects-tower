import { describe, expect, it } from 'vitest';
import { DEFAULT_PROJECTS, FLOOR_ENVELOPE_BOUNDS } from '../data/defaultPortfolio';
import {
  AVAILABLE_PROJECT_MODELS,
  MAX_BAYS_PER_FLOOR_PAGE,
  buildComponentsForModel,
  computeGallerySlot,
  getFloorPagesInfo,
  getProjectsOnFloorPage,
  relayoutProjectsOnFloor,
} from '../utils/projectLayout';
import { exportProjectsJson, parseImportedProjectsJson } from '../utils/projectStorage';

describe('Dynamic Unlimited Project Auto-Layout & Storage', () => {
  it('supports unlimited projects via Wing pagination with all slots inside floor envelopes', () => {
    const extras = Array.from({ length: 18 }, (_, i) => {
      const id = `proj-extra-${i}`;
      const model = AVAILABLE_PROJECT_MODELS[i % AVAILABLE_PROJECT_MODELS.length];
      return {
        ...DEFAULT_PROJECTS[0],
        id,
        name: `Dynamic Project ${i + 1}`,
        floorIndex: 1,
        modelUrl: model.modelUrl,
        components: buildComponentsForModel(id, model, 'https://example.com', `Dynamic Project ${i + 1}`),
      };
    });

    const combined = relayoutProjectsOnFloor([...DEFAULT_PROJECTS, ...extras], 1);
    const { floorProjects, totalPages } = getFloorPagesInfo(combined, 1);
    expect(floorProjects.length).toBe(22);
    expect(totalPages).toBe(Math.ceil(22 / MAX_BAYS_PER_FLOOR_PAGE));

    const env = FLOOR_ENVELOPE_BOUNDS[1];
    for (let p = 0; p < totalPages; p++) {
      const slice = getProjectsOnFloorPage(combined, 1, p);
      expect(slice.length).toBeLessThanOrEqual(MAX_BAYS_PER_FLOOR_PAGE);
      for (const proj of slice) {
        const glassNorm = ((proj.anchorPosition[0] - env.centerX) / env.rx) ** 2 + (proj.anchorPosition[2] / env.rz) ** 2;
        expect(glassNorm).toBeLessThan(1.0);
      }
      for (let i = 0; i < slice.length; i++) {
        for (let j = i + 1; j < slice.length; j++) {
          const dist = Math.hypot(
            slice[i].anchorPosition[0] - slice[j].anchorPosition[0],
            slice[i].anchorPosition[2] - slice[j].anchorPosition[2]
          );
          expect(dist).toBeGreaterThanOrEqual(1.8);
        }
      }
    }

    const solo = computeGallerySlot(3, 0, 1);
    expect(solo.anchorPosition[2]).toBe(0);
  });

  it('round-trips JSON export/import and rejects unsafe URLs', () => {
    const json = exportProjectsJson(DEFAULT_PROJECTS.slice(0, 3));
    const parsed = parseImportedProjectsJson(json);
    expect(parsed.ok).toBe(true);
    expect(parsed.projects).toHaveLength(3);

    const bad = parseImportedProjectsJson(
      JSON.stringify([{ id: 'bad', name: 'Bad', primaryUrl: 'javascript:alert(1)', floorIndex: 1 }])
    );
    expect(bad.ok).toBe(false);
  });
});
