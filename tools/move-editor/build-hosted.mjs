// Builds the hosted Move editor copy: index.html and moves.json at the root, the editor under
// tools/move-editor/, and the wrestler rig under assets/. Upload the whole folder to host it.
//   node tools/move-editor/build-hosted.mjs [output folder]
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const editor = path.join(root, 'tools/move-editor');
const out = path.resolve(process.argv[2] ?? path.join(editor, 'dist'));

async function listMoves() {
  const dir = path.join(root, 'tools/blender/moves');
  const files = (await readdir(dir)).filter((file) => file.endsWith('.json') && !/\.(sheet|rules)\.json$/.test(file));
  const moves = [];
  for (const file of files) {
    const id = file.slice(0, -5);
    const spec = JSON.parse(await readFile(path.join(dir, file), 'utf8'));
    const frames = [...new Set((spec.keys ?? []).map((key) => key.frame))].sort((a, b) => a - b);
    moves.push({ id, name: id.replace(/_/g, ' '), frames });
  }
  return moves.sort((a, b) => a.id.localeCompare(b.id));
}

const html = (await readFile(path.join(editor, 'index.html'), 'utf8'))
  .replace('href="./style.css"', 'href="./tools/move-editor/style.css"')
  .replace('src="./app.js"', 'src="./tools/move-editor/app.js"');

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, 'tools/move-editor'), { recursive: true });
await mkdir(path.join(out, 'assets/3d/match'), { recursive: true });
await writeFile(path.join(out, 'index.html'), html);
await writeFile(path.join(out, 'moves.json'), JSON.stringify(await listMoves()));
for (const file of ['app.js', 'stage.js', 'handles.js', 'model.js', 'style.css']) {
  await cp(path.join(editor, file), path.join(out, 'tools/move-editor', file));
}
await cp(path.join(root, 'assets/3d/match/wrestler.glb'), path.join(out, 'assets/3d/match/wrestler.glb'));

console.log(`Hosted Move editor built in ${path.relative(root, out)}/`);
