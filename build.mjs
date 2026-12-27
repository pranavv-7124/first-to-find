import { build } from 'esbuild'; import { cp, readFile, rm, writeFile } from 'node:fs/promises';
await rm('dist', { recursive: true, force: true }); await cp('public', 'dist/public', { recursive: true });
await build({ entryPoints: ['src/main.ts'], bundle: true, minify: true, outfile: 'dist/public/game.js', logLevel: 'warning' });
await build({ entryPoints: ['src/server.ts'], bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile: 'dist/server.mjs', logLevel: 'warning' });
const page = await readFile('dist/public/index.html', 'utf8'); await writeFile('dist/public/index.html', page.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="online" content="1">')); console.log('Built. Start it with: npm start');
