import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, 'src/shared'),
      '@domain': path.resolve(import.meta.dirname, 'src/domain'),
      '@application': path.resolve(import.meta.dirname, 'src/application'),
      '@rendering': path.resolve(import.meta.dirname, 'src/rendering'),
      '@vision': path.resolve(import.meta.dirname, 'src/vision'),
      '@ui': path.resolve(import.meta.dirname, 'src/ui'),
      '@features': path.resolve(import.meta.dirname, 'src/features'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 10000,
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/vision/workers/**',
        'src/main.tsx',
        'src/**/*.d.ts',
        'src/**/index.ts',
        'src/vision/types.ts',
        'src/shared/contracts/bridge.ts',
      ],
    },
  },
});
