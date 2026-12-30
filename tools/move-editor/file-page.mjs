// The same move-file editor page, catalogue and bundle serve local and static builds.
export const fileMoveIds = (names) =>
  names
    .filter((name) => /^[a-z][a-z0-9_]*\.json$/.test(name))
    .map((name) => name.slice(0, -5))
    .sort();

export function fileEditorPage(page, game, hosted = false) {
  const loader = game.match(/<script type="(importmap|module)">[\s\S]*?<\/script>/g);
  if (!loader?.length) throw new Error('The game model loader was not found');
  let html = page.replace('<!-- Loader from the game itself is inserted here by serve.mjs. -->', loader.join(''));
  if (hosted) {
    // The models and DRACO decoder resolve relative URLs from the game origin, not /editor/.
    // Keep the editor bundle and stylesheet names beneath the editor route.
    html = html
      .replace('<title>', '<base href="/" />\n  <title>')
      .replaceAll(/(href|src)="\/(file-editor\.css|workspace\.css|file-editor\.js)"/g, '$1="/editor/$2"')
      .replace('/favicon.ico', '/editor/favicon.svg');
  }
  return html;
}
