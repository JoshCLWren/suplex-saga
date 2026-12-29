import { expect, test } from 'vitest';
import { filePicker } from '../tools/moves/editorFilePick';

test('a slower earlier picked file never replaces a newer one', async () => {
  const opened: unknown[] = [];
  const pick = filePicker((value) => opened.push(value));
  let releaseFirst: (text: string) => void = () => {};
  const first = pick(
    () =>
      new Promise<string>((resolve) => {
        releaseFirst = resolve;
      })
  );
  const second = pick(async () => JSON.stringify({ id: 'newer' }));
  await second;
  releaseFirst(JSON.stringify({ id: 'older' }));
  await first;
  expect(opened).toEqual([{ id: 'newer' }]);
});

test('a normal pick still opens its parsed move', async () => {
  const opened: unknown[] = [];
  await filePicker((value) => opened.push(value))(async () => JSON.stringify({ id: 'only' }));
  expect(opened).toEqual([{ id: 'only' }]);
});
