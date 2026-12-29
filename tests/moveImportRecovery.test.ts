import { describe, expect, test } from 'vitest';
import { MoveCatalogue } from '../src/data/moveFile/catalogue';
import { MoveImports, importReads, replaceStored } from '../src/data/moveFile/imports';
import { readMove } from '../src/data/moveFile/check';
import fixture from './fixtures/body_slam.json';

const checked = readMove({ ...fixture, status: 'ready' });
if (!checked.ok) throw Error(checked.problems.join('; '));
const ready = checked.move;
const draft = { ...fixture, status: 'draft' };
describe('recoverable game move imports', () => {
  test('a draft requires consent against the effective Ready import, not merely the bundled status', () => {
    const cat = new MoveCatalogue(),
      book = new MoveImports(cat);
    expect(book.bundle('body_slam.json', draft).ok).toBe(true);
    expect(book.accept(ready).ok).toBe(true);
    const proposal = book.prepare({ ...draft, name: 'Owner draft' });
    if (!proposal.ok) throw Error('Invalid test draft');
    expect(proposal.hides).toEqual(ready);
    // Declining means no accept: the existing Ready remains in the match catalogue.
    expect(cat.ready()).toEqual([ready]);
    expect(book.accept(proposal.move).ok).toBe(true);
    expect(cat.ready()).toEqual([]);
    // Removing the later draft first restores the Ready import it replaced.
    expect(book.remove(ready.id)?.restored).toEqual(ready);
    expect(cat.ready()).toEqual([ready]);
    // A second removal reveals the bundled draft.
    expect(book.remove(ready.id)?.restored).toEqual(draft);
    expect(cat.get(ready.id)).toEqual(draft);
  });
  test('bundled Ready shadows require consent and Remove restores the exact bundle', () => {
    const cat = new MoveCatalogue(),
      book = new MoveImports(cat);
    expect(book.bundle('body_slam.json', ready).ok).toBe(true);
    const proposal = book.prepare(draft);
    if (!proposal.ok) throw Error('Invalid test draft');
    expect(proposal.hides).toEqual(ready);
    expect(book.accept(proposal.move).ok).toBe(true);
    expect(book.remove(ready.id)?.restored).toEqual(ready);
    expect(cat.ready()).toEqual([ready]);
    expect(book.remove(ready.id)).toBeUndefined();
    expect(cat.ready()).toEqual([ready]);
  });
  test('unique imports can be removed and invalid replacements never alter them', () => {
    const cat = new MoveCatalogue(),
      book = new MoveImports(cat);
    const other = { ...ready, id: 'other_move' };
    expect(book.accept(other).ok).toBe(true);
    expect(book.prepare({ ...other, results: [] }).ok).toBe(false);
    expect(book.accept({ ...other, results: [] }).ok).toBe(false);
    expect(cat.get(other.id)).toEqual(other);
    expect(book.all()).toEqual([other]);
    expect(book.remove(other.id)).toEqual({ removed: other });
    expect(cat.get(other.id)).toBeUndefined();
  });
  test('storage replacements preserve unreadable and unrelated records', () => {
    const invalid = { id: ready.id, status: 'ready', results: [] };
    const other = { ...ready, id: 'other_move' };
    expect(replaceStored([invalid, other, ready, null], ready.id)).toEqual([invalid, other, null]);
    expect(replaceStored([invalid, other, ready, null], ready.id, ready)).toEqual([invalid, other, null, ready]);
  });
  test('a late file read cannot replace a newer selection or a removed move', async () => {
    const reads = importReads();
    const events: string[] = [];
    const slow = reads.start();
    let complete: () => void = () => {};
    const slowRead = new Promise<void>((resolve) => {
      complete = resolve;
    }).then(() => {
      if (slow()) events.push('old');
    });
    const newer = reads.start();
    await Promise.resolve().then(() => {
      if (newer()) events.push('new');
    });
    complete();
    await slowRead;
    expect(events).toEqual(['new']);
    const pending = reads.start();
    reads.cancel();
    expect(pending()).toBe(false);
  });
});
