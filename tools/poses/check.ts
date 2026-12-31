// pnpm pose:check [file]   Defaults to the one generic neutral pose asset.
import { readFileSync } from 'node:fs';
import { readNeutralPoses } from '../../src/data/neutralPose';

const file = process.argv[2] ?? 'poses/neutral.json';
try {
  const read = readNeutralPoses(JSON.parse(readFileSync(file, 'utf8')));
  if (!read.ok) throw new Error(read.problems.join('\n'));
  console.log(`ok   ${file}`);
} catch (error) {
  console.error(`FAIL ${file}\n  ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
