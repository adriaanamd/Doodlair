import type { DesktopBridge } from '../shared/index.js';
import { createWebFallbackBridge } from '../shared/contracts/webFallbackBridge.js';

declare global {
  interface Window {
    doodlair?: DesktopBridge;
  }
}

let cachedBridge: DesktopBridge | null = null;

export function getDesktopBridge(): DesktopBridge {
  if (typeof window !== 'undefined' && window.doodlair) {
    return window.doodlair;
  }
  if (!cachedBridge) {
    cachedBridge = createWebFallbackBridge();
  }
  return cachedBridge;
}
