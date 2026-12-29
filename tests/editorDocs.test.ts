import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

function read(path: string) {
  return readFileSync(path, 'utf8');
}

test('editor docs name the current panel and do not describe unlanded #618 work', () => {
  const panel = 'Held prop spans';
  for (const path of ['HANDOFF.md', 'docs/move-file.md', 'docs/editor-local-checks.md']) {
    expect(read(path)).toContain(panel);
    expect(read(path)).not.toContain('Held props');
  }
  expect(read('AGENTS.md')).not.toContain('Until #618 lands');
  expect(read('docs/NOW.md')).not.toContain('once #616 to #618 land');
});

test('extraction results match the current move files for the integrated set', () => {
  const doc = read('docs/extraction-results.md');
  const rows = doc
    .split('\n')
    .filter((line) => /^\| [a-z_]+ \|/.test(line))
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim())
    );
  expect(rows.length).toBe(19);
  for (const [id, poses, end, contacts] of rows) {
    const move = JSON.parse(read(`moves/${id}.json`));
    const hit = move.results.find((result: { id: string }) => result.id === 'hit');
    expect(hit.poses.length, `${id} poses`).toBe(Number(poses));
    expect(hit.poses.at(-1).seconds, `${id} end`).toBeCloseTo(Number(end), 4);
    expect(hit.contacts?.length ?? 0, `${id} contacts`).toBe(Number(contacts));
  }
});
