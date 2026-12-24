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

export function readSaves(dir: string): { moves: Json } {
  return { moves: read(dir, 'edits') };
}

/** An entry with only a date means the move is back to its original. */
export function writeMove(dir: string, id: string, entry: Json): void {
  named(id);
  check(typeof entry.savedAt === 'string', 'no date');
  check(entry.keys === undefined || Array.isArray(entry.keys), 'keys must be a list');
  check(entry.rules === undefined || (typeof entry.rules === 'object' && entry.rules !== null), 'bad rules');
  write(dir, 'edits', { ...read(dir, 'edits'), [id]: entry });
}

type Dated = { savedAt?: string };

/** Takes a file downloaded from a hosted editor. Only what is newer than the game's copy is written. */
export function importSaves(dir: string, file: { moves?: Record<string, Json & Dated> }): string[] {
  const now = readSaves(dir);
  const taken: string[] = [];
  for (const [id, entry] of Object.entries(file.moves ?? {})) {
    if ((entry.savedAt ?? '') <= ((now.moves[id] as Dated | undefined)?.savedAt ?? '')) continue;
    writeMove(dir, id, entry);
    taken.push(id);
  }
  return taken;
}
