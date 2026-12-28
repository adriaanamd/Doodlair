import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { FileCapabilityRegistry } from '../../src/main/storage/capabilityTokens.js';

describe('electron FileCapabilityRegistry', () => {
  it('issues scoped tokens for .doodlair files and rejects unknown/traversal tokens', () => {
    const registry = new FileCapabilityRegistry();
    const samplePath = path.resolve('/tmp/sketch.doodlair');

    const token = registry.issueToken(samplePath);
    expect(token.startsWith('fcap-')).toBe(true);
    expect(registry.resolveToken(token)).toBe(samplePath);
    expect(registry.issueToken(samplePath)).toBe(token);

    expect(registry.resolveToken('C:\\Windows\\System32\\cmd.exe')).toBeNull();
    expect(registry.resolveToken('fcap-unknown')).toBeNull();
    expect(() => registry.issueToken('/tmp/evil.exe')).toThrow(/Unsupported file extension/i);

    registry.revokeToken(token);
    expect(registry.resolveToken(token)).toBeNull();
  });
});
