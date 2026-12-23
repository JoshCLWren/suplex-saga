// Builds the move editor page into tools/move-editor/dist, with the art it needs.
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const out = 'tools/move-editor/dist';
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/assets/sprites`, { recursive: true });
await esbuild.build({ entryPoints: ['tools/move-editor/main.ts'], outfile: `${out}/editor.js`, bundle: true, format: 'iife', charset: 'utf8' });
await cp('tools/move-editor/index.html', `${out}/index.html`);
await cp('assets/sprites/doll', `${out}/assets/sprites/doll`, { recursive: true });
