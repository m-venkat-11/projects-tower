import gsap from 'gsap';

export class AnimationManager {
  private timelines = new Map<string, gsap.core.Timeline>();
  private reducedMotion = false;

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  createTimeline(channel: string, config?: gsap.TimelineVars): gsap.core.Timeline {
    this.killChannel(channel);
    const tl = gsap.timeline({
      ...config,
      onComplete: (...args) => {
        this.timelines.delete(channel);
        config?.onComplete?.(...args);
      },
    });
    this.timelines.set(channel, tl);
    return tl;
  }

  effectiveDuration(seconds: number): number {
    return this.reducedMotion ? 0.01 : Math.max(0.05, seconds);
  }

  killChannel(channel: string): void {
    const existing = this.timelines.get(channel);
    if (existing) {
      existing.kill();
      this.timelines.delete(channel);
    }
  }

  killAll(): void {
    for (const tl of this.timelines.values()) {
      tl.kill();
    }
    this.timelines.clear();
  }

  hasActive(channel?: string): boolean {
    if (channel) {
      const tl = this.timelines.get(channel);
      return Boolean(tl && tl.isActive());
    }
    for (const tl of this.timelines.values()) {
      if (tl.isActive()) return true;
    }
    return false;
  }
}

export const animationManager = new AnimationManager();
