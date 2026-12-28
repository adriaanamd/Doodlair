import path from 'node:path';
import esbuild from 'esbuild';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'dist-electron');

const sharedAliasPlugin = {
  name: 'doodlair-shared-alias',
  setup(build) {
    build.onResolve({ filter: /^@doodlair\/shared\// }, (args) => {
      const sub = args.path.replace('@doodlair/shared/', '').replace(/\.js$/, '.ts');
      return {
        path: path.resolve(root, '..', 'doodlair-frontend', 'src', 'shared', sub),
      };
    });
  },
};

await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main', 'index.ts')],
  outfile: path.join(outDir, 'main.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  plugins: [sharedAliasPlugin],
  sourcemap: true,
});

await esbuild.build({
  entryPoints: [path.join(root, 'src', 'preload', 'index.ts')],
  outfile: path.join(outDir, 'preload.cjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  external: ['electron'],
  plugins: [sharedAliasPlugin],
  sourcemap: true,
});

console.log('Built Electron main and preload bundles into dist-electron/.');
