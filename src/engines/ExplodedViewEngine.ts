import type { ExplodedMachineState, TransformSpec } from '../types/worldport';

export type ExplodedTargetKind = 'none' | 'tower' | 'project';

export interface ExplodablePartState {
  id: string;
  meshName: string;
  originalTransform: TransformSpec;
  expandedTransform: TransformSpec;
  currentTransform: TransformSpec;
  delaySec: number;
  durationSec: number;
}

export interface ExplodedSnapshot {
  machineState: ExplodedMachineState;
  targetKind: ExplodedTargetKind;
  targetId: string | null;
  focusedPartId: string | null;
  progress: number;
  parts: ExplodablePartState[];
}

function cloneTransform(t: TransformSpec): TransformSpec {
  return {
    position: [...t.position] as [number, number, number],
    rotation: [...t.rotation] as [number, number, number],
    scale: t.scale ? ([...t.scale] as [number, number, number]) : undefined,
  };
}

function lerpTuple(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export class ExplodedViewEngine {
  private machineState: ExplodedMachineState = 'idle';
  private targetKind: ExplodedTargetKind = 'none';
  private targetId: string | null = null;
  private focusedPartId: string | null = null;
  private progress = 0;
  private parts = new Map<string, ExplodablePartState>();

  getSnapshot(): ExplodedSnapshot {
    return {
      machineState: this.machineState,
      targetKind: this.targetKind,
      targetId: this.targetId,
      focusedPartId: this.focusedPartId,
      progress: this.progress,
      parts: Array.from(this.parts.values()).map((p) => ({
        ...p,
        originalTransform: cloneTransform(p.originalTransform),
        expandedTransform: cloneTransform(p.expandedTransform),
        currentTransform: cloneTransform(p.currentTransform),
      })),
    };
  }

  getState(): ExplodedMachineState {
    return this.machineState;
  }

  isTransitioning(): boolean {
    return this.machineState === 'expanding' || this.machineState === 'collapsing';
  }

  canBeginExpand(): boolean {
    return this.machineState === 'idle';
  }

  canBeginCollapse(): boolean {
    return this.machineState === 'expanded' || this.machineState === 'focusing_component';
  }

  registerParts(
    targetKind: Exclude<ExplodedTargetKind, 'none'>,
    targetId: string,
    specs: Array<{
      id: string;
      meshName: string;
      originalTransform: TransformSpec;
      expandedTransform: TransformSpec;
      delaySec: number;
      durationSec: number;
    }>
  ): void {
    this.parts.clear();
    this.targetKind = targetKind;
    this.targetId = targetId;
    this.focusedPartId = null;
    this.progress = 0;
    this.machineState = 'idle';

    for (const spec of specs) {
      this.parts.set(spec.id, {
        id: spec.id,
        meshName: spec.meshName,
        originalTransform: cloneTransform(spec.originalTransform),
        expandedTransform: cloneTransform(spec.expandedTransform),
        currentTransform: cloneTransform(spec.originalTransform),
        delaySec: spec.delaySec,
        durationSec: spec.durationSec,
      });
    }
  }

  beginExpand(): boolean {
    if (!this.canBeginExpand() || this.parts.size === 0) return false;
    this.machineState = 'expanding';
    this.focusedPartId = null;
    return true;
  }

  setProgress(normalizedProgress: number): void {
    const t = Math.max(0, Math.min(1, normalizedProgress));
    this.progress = t;

    let maxEnd = 0.001;
    for (const part of this.parts.values()) {
      maxEnd = Math.max(maxEnd, Math.max(0, part.delaySec) + Math.max(0.05, part.durationSec));
    }
    const clockSec = t * maxEnd;

    for (const part of this.parts.values()) {
      const delay = Math.max(0, part.delaySec);
      const dur = Math.max(0.05, part.durationSec);
      const raw = t <= 0 ? 0 : t >= 1 ? 1 : Math.max(0, Math.min(1, (clockSec - delay) / dur));
      // Symmetric S-curve smoothstep (3t^2 - 2t^3): preserves exact 0.5 midpoint while giving crisp staggered ease-in/out
      const partT = raw * raw * (3 - 2 * raw);

      part.currentTransform = {
        position: lerpTuple(part.originalTransform.position, part.expandedTransform.position, partT),
        rotation: lerpTuple(part.originalTransform.rotation, part.expandedTransform.rotation, partT),
        scale:
          part.originalTransform.scale && part.expandedTransform.scale
            ? lerpTuple(part.originalTransform.scale, part.expandedTransform.scale, partT)
            : part.originalTransform.scale,
      };
    }
  }

  completeExpand(): void {
    if (this.machineState !== 'expanding') return;
    this.setProgress(1);
    this.machineState = 'expanded';
  }

  focusPart(partId: string): boolean {
    if (this.machineState !== 'expanded' && this.machineState !== 'focusing_component') {
      return false;
    }
    if (!this.parts.has(partId)) return false;
    this.focusedPartId = partId;
    this.machineState = 'focusing_component';
    return true;
  }

  backToComponents(): boolean {
    if (this.machineState !== 'focusing_component') return false;
    this.focusedPartId = null;
    this.machineState = 'expanded';
    return true;
  }

  beginCollapse(): boolean {
    if (!this.canBeginCollapse()) return false;
    this.focusedPartId = null;
    this.machineState = 'collapsing';
    return true;
  }

  completeCollapse(): void {
    if (this.machineState !== 'collapsing') return;
    this.setProgress(0);
    // Guarantee exact restoration of original transforms
    for (const part of this.parts.values()) {
      part.currentTransform = cloneTransform(part.originalTransform);
    }
    this.focusedPartId = null;
    this.machineState = 'idle';
  }

  forceReset(): void {
    this.setProgress(0);
    for (const part of this.parts.values()) {
      part.currentTransform = cloneTransform(part.originalTransform);
    }
    this.focusedPartId = null;
    this.machineState = 'idle';
  }
}
