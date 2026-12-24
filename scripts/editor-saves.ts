/// <reference types="node" />
// Writes what the local move editor saves into the game's own files. Node runs this file as it is.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Json = Record<string, unknown>;

const read = (dir: string, name: string): Json => JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8')) as Json;

/** One entry to a line, so a change to one move is one line in the diff. Swapped in whole, never half written. */
function write(dir: string, name: string, data: Json): void {
  const lines = Object.entries(data).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  const file = join(dir, `${name}.json`);
  writeFileSync(`${file}.tmp`, lines.length ? `{\n${lines.join(',\n')}\n}\n` : '{}\n');
  renameSync(`${file}.tmp`, file);
}

function check(ok: boolean, what: string): void {
  if (!ok) throw new Error(`Not saved: ${what}`);
}

const named = (id: string) => check(/^[a-z0-9][a-z0-9_]*$/.test(id), `bad name ${id}`);

export function readSaves(dir: string): { moves: Json; cuts: Json; cutTimes: Json } {
  return { moves: read(dir, 'edits'), cuts: read(dir, 'cuts'), cutTimes: read(dir, 'cut-times') };
}

/** An entry with only a date means the move is back to its original. */
export function writeMove(dir: string, id: string, entry: Json): void {
  named(id);
  check(typeof entry.savedAt === 'string', 'no date');
  check(entry.keys === undefined || Array.isArray(entry.keys), 'keys must be a list');
  check(entry.rules === undefined || (typeof entry.rules === 'object' && entry.rules !== null), 'bad rules');
  write(dir, 'edits', { ...read(dir, 'edits'), [id]: entry });
}

export function writeCut(dir: string, pose: string, loops: unknown, savedAt: string): void {
  named(pose);
  const point = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number');
  check(Array.isArray(loops) && loops.every((l) => Array.isArray(l) && l.every(point)), 'bad loops');
  const cuts = read(dir, 'cuts');
  if ((loops as unknown[]).length) cuts[pose] = loops;
  else delete cuts[pose];
  write(dir, 'cuts', cuts);
  write(dir, 'cut-times', { ...read(dir, 'cut-times'), [pose]: savedAt });
}

type Dated = { savedAt?: string };

/** Takes a file downloaded from a hosted editor. Only what is newer than the game's copy is written. */
export function importSaves(dir: string, file: { moves?: Record<string, Json & Dated>; cuts?: Record<string, { loops: unknown } & Dated> }): string[] {
  const now = readSaves(dir);
  const taken: string[] = [];
  for (const [id, entry] of Object.entries(file.moves ?? {})) {
    if ((entry.savedAt ?? '') <= ((now.moves[id] as Dated | undefined)?.savedAt ?? '')) continue;
    writeMove(dir, id, entry);
    taken.push(id);
  }
  for (const [pose, cut] of Object.entries(file.cuts ?? {})) {
    if ((cut.savedAt ?? '') <= ((now.cutTimes[pose] as string | undefined) ?? '')) continue;
    writeCut(dir, pose, cut.loops, cut.savedAt!);
    taken.push(`loops of ${pose}`);
  }
  return taken;
}
