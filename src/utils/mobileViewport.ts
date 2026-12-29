import type { QualityPreset } from '../types/worldport';

/**
 * Detects touch-first smartphones / compact viewports safely (returns false in SSR/Node).
 */
export function isMobileViewportOrTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return isCoarsePointer || window.innerWidth < 768;
}

/**
 * Selects an optimal initial WebGL rendering preset per device class without
 * affecting desktop (ULTRA) defaults or JSDOM test environments.
 */
export function getInitialQualityPreset(defaultPreset: QualityPreset = 'ULTRA'): QualityPreset {
  if (!isMobileViewportOrTouch()) return defaultPreset;
  const threads =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 8;
  return threads <= 4 ? 'LITE' : 'BALANCED';
}

/**
 * Returns pointer-up drag tolerance in CSS pixels (touchscreens need slightly higher allowance for finger roll).
 */
export function getTapDeltaThreshold(nativeEvent?: unknown): number {
  const ptrType =
    nativeEvent && typeof nativeEvent === 'object' && 'pointerType' in nativeEvent
      ? (nativeEvent as { pointerType?: string }).pointerType
      : undefined;
  return ptrType === 'touch' || isMobileViewportOrTouch() ? 16 : 6;
}
