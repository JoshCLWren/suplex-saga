/// <reference types="node" />
// The list and the page behind `pnpm moves`. Node runs this file as it is.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

interface Position {
  A: string;
  B: string;
  relation: string;
}

export interface CatalogMove {
  version: number | null;
  clip?: string;
  start: Position;
  end: Position;
}

export type Catalog = Record<string, CatalogMove>;

export interface BuiltMove extends CatalogMove {
  id: string;
  clip: string;
}

export const readCatalog = (root: string): Catalog =>
  JSON.parse(readFileSync(join(root, 'tools/blender/positions.json'), 'utf8')) as Catalog;

/** The moves that have a clip, newest clip first; clips of the same age go by name. */
export function builtMoves(catalog: Catalog, times: Map<string, number>): BuiltMove[] {
  return Object.entries(catalog)
    .flatMap(([id, move]) => (move.clip ? [{ ...move, id, clip: move.clip }] : []))
    .sort((a, b) => (times.get(b.clip) ?? 0) - (times.get(a.clip) ?? 0) || a.id.localeCompare(b.id));
}

function git(root: string, args: string[]): string {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
}

/** When each clip last changed, in seconds: its last commit, or the file's own time if it is not committed yet. */
export function clipTimes(root: string, clips: string[]): Map<string, number> {
  const times = new Map<string, number>();
  let when = 0;
  for (const line of git(root, ['log', '--format=@%ct', '--name-only', '--', ...clips]).split('\n')) {
    if (line.startsWith('@')) when = Number(line.slice(1));
    else if (line && !times.has(line)) times.set(line, when);
  }
  const edited = new Set(
    git(root, ['status', '--porcelain', '--untracked-files=all', '--', ...clips])
      .split('\n')
      .map((line) => line.slice(3))
  );
  for (const clip of clips) {
    if (times.has(clip) && !edited.has(clip)) continue;
    try {
      times.set(clip, statSync(join(root, clip)).mtimeMs / 1000);
    } catch {
      // the clip is missing; the page shows it as a broken picture
    }
  }
  return times;
}

const escape = (text: string): string =>
  text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const title = (id: string): string => escape(id.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()));

const position = (p: Position): string => escape(`attacker ${p.A}, opponent ${p.B}, ${p.relation}`);

function card(move: BuiltMove): string {
  return `<article>
<img src="/${escape(encodeURI(move.clip))}" alt="${title(move.id)}" loading="lazy">
<h2>${title(move.id)} <small>v${move.version}</small></h2>
<p>Starts: ${position(move.start)}<br>Ends: ${position(move.end)}</p>
</article>`;
}

export function renderPage(catalog: Catalog, times: Map<string, number>): string {
  const built = builtMoves(catalog, times);
  const waiting = Object.keys(catalog).filter((id) => !catalog[id].clip);
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>3D moves</title>
<style>
body { margin: 0; padding: 12px; background: #15151a; color: #eee; font: 15px/1.4 system-ui, sans-serif; }
h1 { font-size: 20px; margin: 0 0 12px; }
main { display: grid; gap: 12px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr)); }
article { background: #22222b; border-radius: 8px; overflow: hidden; }
img { display: block; width: 100%; height: auto; }
h2 { font-size: 16px; margin: 8px 10px 0; }
small, p { color: #aaa; }
p { font-size: 13px; margin: 4px 10px 10px; }
</style>
<h1>3D moves: ${built.length}, newest first</h1>
<main>
${built.map(card).join('\n')}
</main>
${waiting.length ? `<p>Not built yet: ${waiting.map(title).join(', ')}</p>` : ''}
</html>
`;
}
