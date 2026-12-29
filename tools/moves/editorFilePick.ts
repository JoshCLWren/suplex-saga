import { importReads } from '../../src/data/moveFile/imports';

/** Reads one picked move file and applies it to the open editor.
 * Reads may finish in reverse order; only the newest pick may replace the open move. */
export function filePicker(open: (value: unknown) => void) {
  const reads = importReads();
  return async (readText: () => Promise<string>): Promise<void> => {
    const active = reads.start();
    const text = await readText();
    if (!active()) return;
    open(JSON.parse(text));
  };
}
