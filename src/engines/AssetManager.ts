import type { AssetLoadStatus } from '../types/worldport';

const ALLOWED_MODEL_EXTENSIONS = ['.glb', '.gltf'];
const ALLOWED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.ktx2'];
const MAX_MODEL_BYTES = 50 * 1024 * 1024;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export interface AssetValidationResult {
  valid: boolean;
  kind: 'model' | 'image' | 'unknown';
  reason?: string;
}

export class AssetManager {
  private status: AssetLoadStatus = {
    total: 1,
    loaded: 0,
    progress: 0,
    activeLabel: 'Initializing WORLDPORT systems...',
    errors: [],
  };

  getStatus(): AssetLoadStatus {
    return { ...this.status, errors: [...this.status.errors] };
  }

  updateProgress(loaded: number, total: number, activeLabel: string): AssetLoadStatus {
    const safeTotal = Math.max(1, total);
    const safeLoaded = Math.max(0, Math.min(safeTotal, loaded));
    this.status = {
      ...this.status,
      total: safeTotal,
      loaded: safeLoaded,
      progress: Math.round((safeLoaded / safeTotal) * 100),
      activeLabel,
    };
    return this.getStatus();
  }

  recordError(message: string): void {
    if (!this.status.errors.includes(message)) {
      this.status.errors.push(message);
    }
  }

  static validateUploadFile(file: { name: string; size: number }): AssetValidationResult {
    const lower = file.name.toLowerCase();
    const isModel = ALLOWED_MODEL_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (isModel) {
      if (file.size > MAX_MODEL_BYTES) {
        return { valid: false, kind: 'model', reason: 'GLB/glTF file exceeds 50 MB limit.' };
      }
      return { valid: true, kind: 'model' };
    }

    const isImage = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (isImage) {
      if (file.size > MAX_IMAGE_BYTES) {
        return { valid: false, kind: 'image', reason: 'Texture/image file exceeds 15 MB limit.' };
      }
      return { valid: true, kind: 'image' };
    }

    return {
      valid: false,
      kind: 'unknown',
      reason: 'Unsupported file extension. Allowed: .glb, .gltf, .png, .jpg, .jpeg, .webp, .ktx2.',
    };
  }
}
