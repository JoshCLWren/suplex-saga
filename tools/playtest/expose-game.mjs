// Test-only injection into the locally served bundle, never into the shipped production JavaScript.
// The anchor is an assignment expression: comma operators preserve its value even in minified chains.
export function exposePlaytestGame(source, { ui = false, state = false } = {}) {
  const anchor = /\bwindow\.game\s*=\s*\{/g;
  const js = String(source);
  if ([...js.matchAll(anchor)].length !== 1) {
    throw Error('Playtest expected exactly one window.game assignment in the game bundle');
  }
  const bindings = ['window.__g=game'];
  if (ui) bindings.push('window.__ui=ui');
  if (state) bindings.push('window.__gs=gameState');
  return js.replace(anchor, (match) => bindings.join(',') + ',' + match);
}
