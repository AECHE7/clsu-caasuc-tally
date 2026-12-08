/**
 * Progressive-enhancement wrappers for modern 2025-2026 Web Platform APIs:
 * - View Transitions API (document.startViewTransition)
 * - Tactile Haptics (navigator.vibrate)
 * - PWA App Badging API (navigator.setAppBadge / clearAppBadge)
 *
 * Every helper safely no-ops on unsupported browsers or SSR.
 */

export function startSafeViewTransition(update: () => void) {
  if (
    typeof document !== "undefined" &&
    "startViewTransition" in document &&
    typeof (document as Document & { startViewTransition?: (cb: () => void) => unknown })
      .startViewTransition === "function"
  ) {
    try {
      (
        document as Document & { startViewTransition: (cb: () => void) => unknown }
      ).startViewTransition(update);
      return;
    } catch {
      /* fall through to direct update */
    }
  }
  update();
}

export type HapticKind = "tap" | "success" | "clutch" | "reveal" | "hit";

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [14, 24, 18],
  clutch: [20, 30, 45],
  reveal: [40, 35, 85],
  hit: 35,
};

export function triggerHaptic(kind: HapticKind) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    /* ignore blocked vibration */
  }
}

export function setPwaBadge(count: number) {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  try {
    if (count > 0 && typeof nav.setAppBadge === "function") {
      nav.setAppBadge(count).catch(() => {});
    } else if (count <= 0 && typeof nav.clearAppBadge === "function") {
      nav.clearAppBadge().catch(() => {});
    }
  } catch {
    /* ignore */
  }
}

export function clearPwaBadge() {
  setPwaBadge(0);
}
