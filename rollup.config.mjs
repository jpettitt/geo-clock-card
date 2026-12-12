import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import terser from '@rollup/plugin-terser';
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';

// Imagery and zone data must sit next to the bundle: the card loads them
// relative to its own URL. Replaces rollup-plugin-copy (unmaintained; its
// glob 7 dependency had an open advisory).
function copyAssets() {
  const wanted = (f) =>
    f.endsWith('.jpg') || f === 'timezones.json' || f === 'timezones-iana.json';
  return {
    name: 'copy-assets',
    buildEnd() {
      mkdirSync('dist', { recursive: true });
      for (const f of readdirSync('assets').filter(wanted)) {
        copyFileSync(`assets/${f}`, `dist/${f}`);
      }
    },
  };
}

export default {
  input: 'src/geo-clock-card.ts',
  output: {
    file: 'dist/geo-clock-card.js',
    format: 'es',
    sourcemap: true,
    // The card lazy-imports the editor via getConfigElement(); bundle
    // it into the same file so HACS only ships one JS asset.
    inlineDynamicImports: true,
  },
  plugins: [
    typescript({ tsconfig: './tsconfig.json' }),
    resolve(),
    commonjs(),
    copyAssets(),
    terser(),
  ],
};
