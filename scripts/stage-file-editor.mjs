// Stage the modern move-file editor beside the game, without copying its roster assets again.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { fileEditorPage, fileMoveIds } from '../tools/move-editor/file-page.mjs';

export async function stageFileEditor(root, output) {
  const source = join(root, 'tools', 'move-editor');
  const destination = join(output, 'editor');
  mkdirSync(destination, { recursive: true });
  const html = fileEditorPage(
    readFileSync(join(source, 'file-editor.html'), 'utf8'),
    readFileSync(join(root, 'index.html'), 'utf8'),
    true
  );
  writeFileSync(join(destination, 'index.html'), html);
  for (const name of ['file-editor.css', 'workspace.css']) cpSync(join(source, name), join(destination, name));
  writeFileSync(
    join(destination, 'favicon.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#172437"/><path d="M6 10h20v12H6zm0 6h20" stroke="#ffd86e" fill="none" stroke-width="2"/></svg>'
  );

  await build({
    entryPoints: [join(root, 'tools', 'moves', 'editor.entry.ts')],
    bundle: true,
    outfile: join(destination, 'file-editor.js'),
  });

  const moves = join(root, 'moves');
  const ids = fileMoveIds(readdirSync(moves));
  writeFileSync(join(output, 'file-moves.json'), JSON.stringify(ids));
  mkdirSync(join(output, 'moves'), { recursive: true });
  for (const id of ids) cpSync(join(moves, id + '.json'), join(output, 'moves', id + '.json'));
}
