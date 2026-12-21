import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { build } from 'esbuild';

const common = { bundle: true, write: false, minify: true, format: 'iife', target: ['es2022'], legalComments: 'inline' };
const worker = (await build({ ...common, entryPoints: ['src/worker.mjs'] })).outputFiles[0].text;
const main = (await build({ ...common, entryPoints: ['src/app.mjs'], define: { __WORKER_SOURCE__: JSON.stringify(worker) } })).outputFiles[0].text;
const noticeFiles = ['pdf-lib/LICENSE.md', '@pdf-lib/standard-fonts/LICENSE.md', '@pdf-lib/upng/LICENSE', 'pako/LICENSE', 'tslib/LICENSE.txt'];
const notices = (await Promise.all(noticeFiles.map(async p => `${p}\n\n${await readFile(`node_modules/${p}`, 'utf8')}`))).join('\n\n---\n\n');
const template = await readFile('src/template.html', 'utf8');
const style = await readFile('src/style.css', 'utf8');
const output = template.replace('/*__CSS__*/', () => style).replace('/*__APP__*/', () => main.replace(/<\/script/gi, '<\\/script'));
await mkdir('dist', { recursive: true });
await writeFile('dist/pdf-page-size-checker.html', output.replace('</head>', () => `<!-- Third-party notices\n${notices.replaceAll('-->', '-- >')}\n-->\n</head>`));
await writeFile('THIRD-PARTY-NOTICES.txt', notices + '\n');
