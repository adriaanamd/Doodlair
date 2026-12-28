import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isTrustedIpcSender } from '../../src/main/ipc/originGuard.js';
import { resolveDistAssetPath } from '../../src/main/lifecycle/protocol.js';
import { buildCspHeader, isAllowedAppOrigin } from '../../src/main/permissions/permissionPolicy.js';

describe('electron security policy, CSP, origin guard, and protocol resolution', () => {
  it('enforces strict CSP without remote origins or unsafe-eval', () => {
    const prodCsp = buildCspHeader(false);
    expect(prodCsp).toContain("default-src 'self'");
    expect(prodCsp).toContain("'wasm-unsafe-eval'");
    expect(prodCsp).not.toContain('https:');
    expect(prodCsp).not.toContain("'unsafe-eval'");
  });

  it('validates allowed origins and IPC sender frames', () => {
    const allowed = ['doodlair://app'];
    expect(isAllowedAppOrigin('doodlair://app/index.html', allowed)).toBe(true);
    expect(isAllowedAppOrigin('https://evil.example/page', allowed)).toBe(false);

    expect(
      isTrustedIpcSender({ senderFrame: { url: 'doodlair://app/index.html' } as never }, allowed),
    ).toBe(true);
    expect(
      isTrustedIpcSender({ senderFrame: { url: 'https://evil.example' } as never }, allowed),
    ).toBe(false);
    expect(isTrustedIpcSender({ senderFrame: null }, allowed)).toBe(false);
  });

  it('prevents path traversal when resolving doodlair://app asset URLs', () => {
    const dist = path.resolve('/app/dist');
    expect(resolveDistAssetPath(dist, 'doodlair://app/')).toBe(path.join(dist, 'index.html'));
    expect(resolveDistAssetPath(dist, 'doodlair://app/mediapipe/wasm/vision_wasm_internal.wasm')).toBe(
      path.join(dist, 'mediapipe', 'wasm', 'vision_wasm_internal.wasm'),
    );
    expect(resolveDistAssetPath(dist, 'doodlair://app/%2e%2e/%2e%2e/Windows/win.ini')).toBeNull();
    expect(resolveDistAssetPath(dist, 'https://other/index.html')).toBeNull();
  });
});
