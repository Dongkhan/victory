// Bundle src/ into a single offline HTML file: dist/index.html (no network, works from file:// too).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const workerBuild = await build({
  entryPoints: ['src/ai-worker.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15', 'chrome90'],
  write: false,
  legalComments: 'none',
});
const workerSrc = workerBuild.outputFiles[0].text;

const appBuild = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020', 'safari15', 'chrome90'],
  define: {
    __WORKER_SRC__: JSON.stringify(workerSrc),
  },
  write: false,
  legalComments: 'none',
});

const js = appBuild.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('<!--APP_SCRIPT-->', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log(`dist/index.html ${(html.length / 1024).toFixed(1)} KB (worker ${(workerSrc.length / 1024).toFixed(1)} KB)`);
