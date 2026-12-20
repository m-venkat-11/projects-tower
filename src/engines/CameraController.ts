import type { CameraMode } from '../types/worldport';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface BoundingCylinder {
  centerX: number;
  centerZ: number;
  radius: number;
  minY: number;
  maxY: number;
}

export interface CityBoundaryLimits {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const DEFAULT_CITY_BOUNDARIES: CityBoundaryLimits = {
  minX: -360,
  maxX: 360,
  minY: 2.2,
  maxY: 260,
  minZ: -360,
  maxZ: 360,
};

export const TOWER_EXTERIOR_COLLISION: BoundingCylinder = {
  centerX: 0,
  centerZ: 0,
  radius: 21.5,
  minY: 0,
  maxY: 145,
};

export class CameraController {
  private mode: CameraMode = 'cinematic_transition';
  private pose: CameraPose = {
    position: [150, 92, 165],
    target: [0, 56, 0],
  };
  private defaultPose: CameraPose = {
    position: [102, 66, 130],
    target: [-2, 58, 0],
  };
  private boundaries: CityBoundaryLimits = { ...DEFAULT_CITY_BOUNDARIES };
  private collisionEnabled = true;

  getMode(): CameraMode {
    return this.mode;
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
    // Allow camera inside tower envelope when navigating interiors or inspecting floors
    this.collisionEnabled =
      mode !== 'interior_navigation' &&
      mode !== 'floor_inspection' &&
      mode !== 'focus_object';
  }

  getPose(): CameraPose {
    return {
      position: [...this.pose.position] as [number, number, number],
      target: [...this.pose.target] as [number, number, number],
    };
  }

  setDefaultPose(pose: CameraPose): void {
    this.defaultPose = {
      position: [...pose.position] as [number, number, number],
      target: [...pose.target] as [number, number, number],
    };
  }

  getDefaultPose(): CameraPose {
    return {
      position: [...this.defaultPose.position] as [number, number, number],
      target: [...this.defaultPose.target] as [number, number, number],
    };
  }

  clampCameraPosition(pos: [number, number, number]): [number, number, number] {
    let x = Math.max(this.boundaries.minX, Math.min(this.boundaries.maxX, pos[0]));
    const y = Math.max(this.boundaries.minY, Math.min(this.boundaries.maxY, pos[1]));
    let z = Math.max(this.boundaries.minZ, Math.min(this.boundaries.maxZ, pos[2]));

    if (
      this.collisionEnabled &&
      y >= TOWER_EXTERIOR_COLLISION.minY &&
      y <= TOWER_EXTERIOR_COLLISION.maxY
    ) {
      const dx = x - TOWER_EXTERIOR_COLLISION.centerX;
      const dz = z - TOWER_EXTERIOR_COLLISION.centerZ;
      const distSq = dx * dx + dz * dz;
      const minR = TOWER_EXTERIOR_COLLISION.radius;
      if (distSq < minR * minR) {
        const dist = Math.sqrt(distSq) || 0.001;
        x = TOWER_EXTERIOR_COLLISION.centerX + (dx / dist) * minR;
        z = TOWER_EXTERIOR_COLLISION.centerZ + (dz / dist) * minR;
      }
    }

    return [x, y, z];
  }

  setPose(pose: CameraPose): CameraPose {
    const clampedPos = this.clampCameraPosition(pose.position);
    this.pose = {
      position: clampedPos,
      target: [...pose.target] as [number, number, number],
    };
    return this.getPose();
  }
}
