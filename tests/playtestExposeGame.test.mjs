import { runInNewContext } from 'node:vm';
import { expect, test } from 'vitest';
import { exposePlaytestGame } from '../tools/playtest/expose-game.mjs';

const readable = 'const game={scene:1},ui={view:2},gameState={cash:3}; window.game = { score: 4 };';
const minified = 'const game={scene:1},ui={view:2},gameState={cash:3};void 0,window.game={score:4};';

test.each([readable, minified])('playtest hooks preserve the public assignment with either bundle format', (js) => {
  const context = { window: {} };
  runInNewContext(exposePlaytestGame(js, { ui: true, state: true }), context);
  expect(context.window).toEqual({ game: { score: 4 }, __g: { scene: 1 }, __ui: { view: 2 }, __gs: { cash: 3 } });
  const minimal = { window: {} };
  runInNewContext(exposePlaytestGame(Buffer.from(js)), minimal);
  expect(minimal.window).toEqual({ game: { score: 4 }, __g: { scene: 1 } });
  const stateOnly = { window: {} };
  runInNewContext(exposePlaytestGame(js, { state: true }), stateOnly);
  expect(stateOnly.window).toEqual({ game: { score: 4 }, __g: { scene: 1 }, __gs: { cash: 3 } });
});

test('missing or ambiguous playtest hook anchors fail closed rather than silently returning an uninstrumented bundle', () => {
  expect(() => exposePlaytestGame('window.other={}')).toThrow('exactly one window.game assignment');
  expect(() => exposePlaytestGame('window.game={};window.game = {};')).toThrow('exactly one window.game assignment');
});
