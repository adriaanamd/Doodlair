import { randomUUID } from 'node:crypto';
import path from 'node:path';

/**
 * Session-scoped opaque capability token registry (ADR-006).
 * Prevents the renderer from specifying or traversing arbitrary filesystem paths.
 */
export class FileCapabilityRegistry {
  private readonly tokens = new Map<string, string>();
  private readonly allowedExtensions = new Set(['.doodlair']);

  issueToken(filePath: string): string {
    const resolved = path.resolve(filePath);
    const ext = path.extname(resolved).toLowerCase();
    if (!this.allowedExtensions.has(ext)) {
      throw new Error(`Unsupported file extension "${ext}" for capability token.`);
    }
    // Reuse existing token for same canonical path within session
    for (const [existingToken, existingPath] of this.tokens.entries()) {
      if (existingPath === resolved) {
        return existingToken;
      }
    }
    const token = `fcap-${randomUUID()}`;
    this.tokens.set(token, resolved);
    return token;
  }

  resolveToken(token: string): string | null {
    if (typeof token !== 'string' || !token.startsWith('fcap-')) {
      return null;
    }
    return this.tokens.get(token) ?? null;
  }

  revokeToken(token: string): void {
    this.tokens.delete(token);
  }

  clear(): void {
    this.tokens.clear();
  }
}
