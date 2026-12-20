export interface InteractionTarget {
  id: string;
  kind: 'tower_part' | 'floor' | 'project' | 'component' | 'entrance';
  label: string;
  subtitle?: string;
}

export class ObjectInteractionEngine {
  private hovered: InteractionTarget | null = null;
  private selected: InteractionTarget | null = null;
  private locked = false;

  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.hovered = null;
    }
  }

  isLocked(): boolean {
    return this.locked;
  }

  setHovered(target: InteractionTarget | null): void {
    if (this.locked) return;
    this.hovered = target;
  }

  getHovered(): InteractionTarget | null {
    return this.hovered;
  }

  select(target: InteractionTarget | null): void {
    if (this.locked && target !== null) return;
    this.selected = target;
  }

  getSelected(): InteractionTarget | null {
    return this.selected;
  }
}
