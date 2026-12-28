import { describe, expect, it, vi } from 'vitest';
import { configureSessionSecurity } from '../../src/main/permissions/permissionPolicy.js';
import { mapNodeFsError } from '../../src/main/storage/projectStorage.js';

describe('electron error mapping and permission policy handlers', () => {
  it('maps filesystem error codes to typed IPC error envelopes', () => {
    expect(mapNodeFsError({ code: 'ENOENT' }, 'fallback')).toEqual({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'File could not be found.' },
    });
    expect(mapNodeFsError({ code: 'ENOSPC' }, 'fallback')).toEqual({
      ok: false,
      error: { code: 'DISK_FULL', message: 'Insufficient disk space to complete write.' },
    });
    expect(mapNodeFsError({ code: 'EACCES' }, 'fallback')).toEqual({
      ok: false,
      error: { code: 'PERMISSION_DENIED', message: 'Permission denied while accessing file.' },
    });
    expect(mapNodeFsError({ code: 'EFBIG', message: 'Too big' }, 'fallback')).toEqual({
      ok: false,
      error: { code: 'FILE_TOO_LARGE', message: 'Too big' },
    });
  });

  it('allows only video media permission for trusted origin and denies audio/other permissions', () => {
    let requestHandler!: (
      wc: unknown,
      perm: string,
      cb: (allow: boolean) => void,
      details: Record<string, unknown>,
    ) => void;
    let checkHandler!: (
      wc: unknown,
      perm: string,
      origin: string,
      details: Record<string, unknown>,
    ) => boolean;

    const fakeSession = {
      webRequest: { onHeadersReceived: vi.fn() },
      setPermissionRequestHandler: (fn: typeof requestHandler) => {
        requestHandler = fn;
      },
      setPermissionCheckHandler: (fn: typeof checkHandler) => {
        checkHandler = fn;
      },
    } as unknown as Electron.Session;

    configureSessionSecurity(fakeSession, {
      isDev: false,
      allowedOrigins: ['doodlair://app'],
    });

    const wc = { getURL: () => 'doodlair://app/index.html' };
    const results: boolean[] = [];

    requestHandler(wc, 'media', (ok) => results.push(ok), {
      requestingUrl: 'doodlair://app/index.html',
      mediaTypes: ['video'],
    });
    requestHandler(wc, 'media', (ok) => results.push(ok), {
      requestingUrl: 'doodlair://app/index.html',
      mediaTypes: ['audio'],
    });
    requestHandler(wc, 'geolocation', (ok) => results.push(ok), {
      requestingUrl: 'doodlair://app/index.html',
    });
    requestHandler(wc, 'media', (ok) => results.push(ok), {
      requestingUrl: 'https://evil.example',
      mediaTypes: ['video'],
    });

    expect(results).toEqual([true, false, false, false]);
    expect(checkHandler(wc, 'media', 'doodlair://app', { mediaType: 'video' })).toBe(true);
    expect(checkHandler(wc, 'media', 'doodlair://app', { mediaType: 'audio' })).toBe(false);
    expect(checkHandler(wc, 'notifications', 'doodlair://app', {})).toBe(false);
    expect(checkHandler(wc, 'media', 'https://evil.example', { mediaType: 'video' })).toBe(false);
  });
});
