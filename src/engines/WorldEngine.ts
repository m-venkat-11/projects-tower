import type { QualityPreset, WorldExperienceState } from '../types/worldport';

export class WorldEngine {
  private state: WorldExperienceState = 'loading';
  private quality: QualityPreset = 'BALANCED';

  getState(): WorldExperienceState {
    return this.state;
  }

  transitionTo(next: WorldExperienceState): WorldExperienceState {
    this.state = next;
    return this.state;
  }

  getQuality(): QualityPreset {
    return this.quality;
  }

  setQuality(preset: QualityPreset): void {
    this.quality = preset;
  }
}
