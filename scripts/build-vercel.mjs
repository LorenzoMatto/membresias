import { build } from 'esbuild';
import { resolve } from 'node:path';

await build({
  entryPoints: [resolve('api/index.ts')],
  outfile: resolve('api/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  alias: {
    '@loyalty/shared': './packages/shared/src/index.ts',
  },
});
