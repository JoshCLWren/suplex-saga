// The same move-file editor page, catalogue and bundle serve local and static builds.
export const fileMoveIds = (names) =>
  names
    .filter((name) => /^[a-z][a-z0-9_]*\.json$/.test(name))
    .map((name) => name.slice(0, -5))
    .sort();

export function fileEditorPage(page, hosted = false) {
  // The editor's own bundle imports the same pinned Three API as the game.
  let html = page;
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
