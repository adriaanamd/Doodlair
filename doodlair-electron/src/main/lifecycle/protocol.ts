import fs from 'node:fs/promises';
import path from 'node:path';
import { protocol } from 'electron';

export const DOODLAIR_SCHEME = 'doodlair';
export const DOODLAIR_ORIGIN = 'doodlair://app';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

export function registerPrivilegedSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: DOODLAIR_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
}

export function resolveDistAssetPath(distDir: string, requestUrl: string): string | null {
  if (requestUrl.includes('..') || requestUrl.includes('%2e') || requestUrl.includes('%2E')) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(requestUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== `${DOODLAIR_SCHEME}:` || parsed.host !== 'app') {
    return null;
  }

  let relPath = decodeURIComponent(parsed.pathname);
  if (relPath.includes('..') || relPath.includes('\\')) {
    return null;
  }
  if (relPath === '/' || relPath === '') {
    relPath = '/index.html';
  }
  const normalizedDist = path.resolve(distDir);
  const candidate = path.resolve(normalizedDist, `.${relPath}`);
  const relative = path.relative(normalizedDist, candidate);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  return candidate;
}

export function registerDoodlairProtocol(frontendDistDir: string): void {
  protocol.handle(DOODLAIR_SCHEME, async (request) => {
    const filePath = resolveDistAssetPath(frontendDistDir, request.url);
    if (!filePath) {
      return new Response('Forbidden', { status: 403 });
    }

    try {
      const data = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      return new Response(new Uint8Array(data), {
        status: 200,
        headers: {
          'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
        },
      });
    } catch {
      return new Response('Not Found', { status: 404 });
    }
  });
}
