// `pnpm editor:import suplex-moves.json` puts changes downloaded from a hosted editor into the game.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { importSaves } from './editor-saves.ts';

const file = process.argv[2];
if (!file) throw new Error('Name the downloaded file: pnpm editor:import suplex-moves.json');
const taken = importSaves(fileURLToPath(new URL('../src/data/moves', import.meta.url)), JSON.parse(readFileSync(file, 'utf8')));
console.log(taken.length ? `Imported: ${taken.join(', ')}` : "Nothing in that file is newer than the game's copy.");
