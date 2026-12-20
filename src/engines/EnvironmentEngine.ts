import { LIGHTING_THEMES, QUALITY_CONFIGS, type LightingThemePreset, type QualityConfig } from '../themes/tokens';
import type { QualityPreset, TimeOfDay } from '../types/worldport';

export class EnvironmentEngine {
  private timeOfDay: TimeOfDay = 'golden_hour';
  private quality: QualityPreset = 'BALANCED';

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.timeOfDay = timeOfDay;
  }

  getTimeOfDay(): TimeOfDay {
    return this.timeOfDay;
  }

  setQuality(preset: QualityPreset): void {
    this.quality = preset;
  }

  getLightingPreset(): LightingThemePreset {
    return LIGHTING_THEMES[this.timeOfDay];
  }

  getQualityConfig(): QualityConfig {
    return QUALITY_CONFIGS[this.quality];
  }
}
