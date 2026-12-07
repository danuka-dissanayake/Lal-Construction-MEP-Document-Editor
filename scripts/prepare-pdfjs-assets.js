import { cp, mkdir, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const pdfjsEntry = require.resolve('pdfjs-dist');
const pdfjsPackage = path.resolve(path.dirname(pdfjsEntry), '..');
const publicAssets = path.resolve('public/pdfjs');
const resourceDirectories = ['cmaps', 'standard_fonts'];

await rm(publicAssets, { recursive: true, force: true });
await mkdir(publicAssets, { recursive: true });

for (const resource of resourceDirectories) {
  await cp(path.join(pdfjsPackage, resource), path.join(publicAssets, resource), { recursive: true });
}

console.info('Prepared PDF.js CMaps and standard fonts in public/pdfjs/.');
