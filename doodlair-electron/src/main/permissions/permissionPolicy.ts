import type { Session } from 'electron';

export function buildCspHeader(isDev: boolean, devOrigin = 'http://localhost:5173'): string {
  const devConnect = isDev ? ` ${devOrigin} ${devOrigin.replace('http', 'ws')}` : '';
  const devScript = isDev ? ` ${devOrigin} 'unsafe-inline'` : '';
  const devStyle = isDev ? ` ${devOrigin}` : '';

  return [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval'${devScript}`,
    `style-src 'self' 'unsafe-inline'${devStyle}`,
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "media-src 'self' mediastream:",
    "worker-src 'self' blob:",
    `connect-src 'self'${devConnect}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'none'",
  ].join('; ');
}

export function isAllowedAppOrigin(requestUrl: string, allowedOrigins: readonly string[]): boolean {
  try {
    const parsed = new URL(requestUrl);
    // WHATWG URL returns "null" for custom schemes like doodlair://, so reconstruct scheme + host
    const origin =
      parsed.origin !== 'null' ? parsed.origin : `${parsed.protocol}//${parsed.host}`;
    return allowedOrigins.includes(origin);
  } catch {
    return false;
  }
}

export function configureSessionSecurity(
  session: Session,
  options: { isDev: boolean; allowedOrigins: readonly string[] },
): void {
  const csp = buildCspHeader(options.isDev);

  session.webRequest.onHeadersReceived((details, callback) => {
    const headers = {
      ...details.responseHeaders,
      'Content-Security-Policy': [csp],
    };
    callback({ responseHeaders: headers });
  });

  // Allow ONLY camera media permissions from trusted app origins; deny everything else
  session.setPermissionRequestHandler((webContents, permission, callback, details) => {
    const originUrl = details.requestingUrl || webContents.getURL();
    if (!isAllowedAppOrigin(originUrl, options.allowedOrigins)) {
      callback(false);
      return;
    }

    if (permission === 'media') {
      const mediaTypes = (details as { mediaTypes?: string[] }).mediaTypes;
      // Grant video camera only; deny microphone-only or audio capture requests
      if (Array.isArray(mediaTypes) && mediaTypes.includes('audio')) {
        callback(false);
        return;
      }
      callback(true);
      return;
    }

    callback(false);
  });

  session.setPermissionCheckHandler((_webContents, permission, requestingOrigin, details) => {
    if (!isAllowedAppOrigin(requestingOrigin, options.allowedOrigins)) {
      return false;
    }
    if (permission === 'media') {
      const mediaType = (details as { mediaType?: string }).mediaType;
      return mediaType !== 'audio';
    }
    return false;
  });
}
