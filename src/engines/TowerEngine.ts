import { TOWER_FLOORS } from '../data/defaultPortfolio';
import { TOWER_MANIFEST_BY_MESH, TOWER_PART_MANIFEST } from '../data/towerManifest';
import type { TowerFloorDefinition, TowerPartManifest } from '../types/worldport';

export class TowerEngine {
  private selectedFloorIndex: number | null = null;
  private cutawayEnabled = false;
  private hoveredPartId: string | null = null;

  getAllParts(): TowerPartManifest[] {
    return TOWER_PART_MANIFEST;
  }

  resolvePartByMeshName(meshName: string): TowerPartManifest | null {
    if (!meshName) return null;
    const direct = TOWER_MANIFEST_BY_MESH.get(meshName);
    if (direct) return direct;

    // Also match child mesh names carrying parent group prefix (e.g. "Tower_Floor_1_Projects_Slab")
    for (const part of TOWER_PART_MANIFEST) {
      if (meshName === part.meshName || meshName.startsWith(`${part.meshName}_`) || meshName.startsWith(`${part.meshName}.`)) {
        return part;
      }
    }
    return null;
  }

  getFloorDefinition(index: number): TowerFloorDefinition | null {
    return TOWER_FLOORS.find((f) => f.index === index) ?? null;
  }

  getSelectedFloorIndex(): number | null {
    return this.selectedFloorIndex;
  }

  selectFloor(index: number | null): TowerFloorDefinition | null {
    this.selectedFloorIndex = index;
    if (index === null) return null;
    return this.getFloorDefinition(index);
  }

  isCutawayEnabled(): boolean {
    return this.cutawayEnabled;
  }

  setCutawayEnabled(enabled: boolean): void {
    this.cutawayEnabled = enabled;
  }

  setHoveredPartId(id: string | null): void {
    this.hoveredPartId = id;
  }

  getHoveredPartId(): string | null {
    return this.hoveredPartId;
  }
}
