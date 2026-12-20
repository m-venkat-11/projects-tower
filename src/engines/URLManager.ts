import type { URLValidationResult } from '../types/worldport';

const PRIVATE_HOSTNAME_PATTERNS: RegExp[] = [
  /^localhost$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^192\.168\.\d{1,3}\.\d{1,3}$/,
  /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/,
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^0\.0\.0\.0$/,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.internal$/i,
];

export interface URLLaunchOutcome {
  ok: boolean;
  url: string | null;
  message: string;
}

export class URLManager {
  static validateExternalUrl(rawUrl: string, options?: { allowLocalhost?: boolean }): URLValidationResult {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      return { valid: false, normalizedUrl: null, reason: 'Destination URL is empty.' };
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { valid: false, normalizedUrl: null, reason: 'Invalid URL format. Include https:// or http://.' };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalizedUrl: null,
        reason: `Unsupported URL protocol "${parsed.protocol}". Only http and https are permitted.`,
      };
    }

    if (parsed.username || parsed.password) {
      return {
        valid: false,
        normalizedUrl: null,
        reason: 'Embedded URL credentials are not permitted.',
      };
    }

    if (!options?.allowLocalhost) {
      const host = parsed.hostname;
      if (PRIVATE_HOSTNAME_PATTERNS.some((pattern) => pattern.test(host))) {
        return {
          valid: false,
          normalizedUrl: null,
          reason: `Private or internal host "${host}" is blocked for security.`,
        };
      }
    }

    return {
      valid: true,
      normalizedUrl: parsed.toString(),
    };
  }

  static launchExternalUrl(rawUrl: string): URLLaunchOutcome {
    const check = URLManager.validateExternalUrl(rawUrl);
    if (!check.valid || !check.normalizedUrl) {
      return {
        ok: false,
        url: null,
        message: check.reason ?? 'Destination URL is unavailable.',
      };
    }

    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      const opened = window.open(check.normalizedUrl, '_blank', 'noopener,noreferrer');
      if (opened) {
        opened.opener = null;
        return {
          ok: true,
          url: check.normalizedUrl,
          message: `Opened ${check.normalizedUrl} in a new tab.`,
        };
      }
      return {
        ok: false,
        url: check.normalizedUrl,
        message: 'Browser popup blocker prevented opening the external website. Allow popups for this site and retry.',
      };
    }

    return {
      ok: true,
      url: check.normalizedUrl,
      message: `Validated external destination: ${check.normalizedUrl}`,
    };
  }
}
