// Builds a move sheet saved by the Move editor into the game's move spec, then optionally runs the move gate.
//   node tools/move-editor/apply.mjs <move>.sheet.json [--gate]
// Writes tools/blender/moves/<move>.sheet.json, its rules file when missing and moves/<move>.json.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const blenderDir = path.join(root, 'tools/blender');
const movesDir = path.join(blenderDir, 'moves');
const file = process.argv[2];
if (!file) {
  console.error('usage: node tools/move-editor/apply.mjs <move>.sheet.json [--gate]');
  process.exit(2);
}
const sheet = JSON.parse(readFileSync(file, 'utf8'));
const id = sheet.move;
if (!/^[a-z][a-z0-9_]*$/.test(id ?? '')) {
  console.error(`bad move name "${id}"`);
  process.exit(2);
}
if (sheet.family !== 'pose') {
  console.error(`not a Move editor sheet (family ${sheet.family})`);
  process.exit(2);
}

writeFileSync(path.join(movesDir, `${id}.sheet.json`), JSON.stringify(sheet, null, 1) + '\n');
const rulesPath = path.join(movesDir, `${id}.rules.json`);
if (!existsSync(rulesPath)) {
  const rules = {
    move: id,
    comment: 'Posed in the Move editor. Add airborne windows here if either man leaves the mat.',
    airborne: [],
    support: [],
    planted: [],
    contacts: [],
    allowed_overlap: [],
    allow_pops: [],
  };
  writeFileSync(rulesPath, JSON.stringify(rules, null, 1) + '\n');
}

const temp = path.join(tmpdir(), `move-editor-${id}.blend`);
copyFileSync(path.join(blenderDir, 'wrestlers.blend'), temp);
execFileSync(
  'blender',
  ['-b', temp, '--python-exit-code', '1', '-P', 'families/pose.py', '--', `moves/${id}.sheet.json`],
  { cwd: blenderDir, env: { ...process.env, MOVESPEC_OUT: movesDir }, stdio: 'inherit' },
);
console.log(`built tools/blender/moves/${id}.json`);

if (process.argv.includes('--gate')) {
  console.log('creating the pose baseline for the new move...');
  execFileSync('bash', ['tools/blender/tests/equivalence.sh', '--update'], { cwd: root, stdio: 'inherit' });
  execFileSync('bash', ['tools/blender/check_move.sh', id, 'editor'], { cwd: root, stdio: 'inherit' });
}
