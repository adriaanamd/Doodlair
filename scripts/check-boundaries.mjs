import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const frontendSrc = path.join(rootDir, 'doodlair-frontend', 'src');

/**
 * Unidirectional architectural dependency rules (ADR-007).
 * Each layer may only import from itself and its allowed downstream layers.
 */
const ALLOWED_LAYER_IMPORTS = {
  shared: new Set(['shared']),
  domain: new Set(['shared', 'domain']),
  application: new Set(['shared', 'domain', 'application']),
  rendering: new Set(['shared', 'domain', 'application', 'rendering']),
  vision: new Set(['shared', 'domain', 'vision']),
  ui: new Set(['shared', 'application', 'rendering', 'vision', 'ui']),
  features: new Set(['shared', 'domain', 'application', 'rendering', 'vision', 'ui', 'features']),
  app: new Set(['shared', 'domain', 'application', 'rendering', 'vision', 'ui', 'features', 'app']),
};

const FORBIDDEN_PACKAGES_BY_LAYER = {
  shared: ['react', 'react-dom', 'electron', '@mediapipe/tasks-vision'],
  domain: ['react', 'react-dom', 'electron', '@mediapipe/tasks-vision', 'zustand'],
  application: ['react', 'react-dom', 'electron', '@mediapipe/tasks-vision'],
};

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function getLayer(filePath) {
  const rel = path.relative(frontendSrc, filePath).replace(/\\/g, '/');
  const firstSegment = rel.split('/')[0];
  return firstSegment in ALLOWED_LAYER_IMPORTS ? firstSegment : null;
}

function extractImports(source) {
  const imports = [];
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/g;
  let match;
  while ((match = regex.exec(source)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

const violations = [];

for (const file of walkFiles(frontendSrc)) {
  const layer = getLayer(file);
  if (!layer) continue;

  const content = fs.readFileSync(file, 'utf8');
  const imports = extractImports(content);
  const relFile = path.relative(rootDir, file).replace(/\\/g, '/');

  for (const specifier of imports) {
    const forbiddenPkgs = FORBIDDEN_PACKAGES_BY_LAYER[layer] ?? [];
    if (forbiddenPkgs.some((pkg) => specifier === pkg || specifier.startsWith(`${pkg}/`))) {
      violations.push(`${relFile}: layer "${layer}" must not import package "${specifier}"`);
    }

    let targetLayer = null;
    if (specifier.startsWith('@')) {
      const alias = specifier.slice(1).split('/')[0];
      if (alias in ALLOWED_LAYER_IMPORTS) {
        targetLayer = alias;
      }
    } else if (specifier.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), specifier);
      targetLayer = getLayer(resolved);
    }

    if (targetLayer && !ALLOWED_LAYER_IMPORTS[layer].has(targetLayer)) {
      violations.push(
        `${relFile}: layer "${layer}" cannot import from "${targetLayer}" (${specifier})`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error('Architecture boundary violations found:');
  for (const violation of violations) {
    console.error(`  - ${violation}`);
  }
  process.exit(1);
}

console.log('Boundary check passed: all frontend layer dependencies respect ADR-007.');
