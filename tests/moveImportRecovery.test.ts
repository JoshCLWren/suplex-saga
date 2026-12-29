import { describe, expect, test } from 'vitest';
import { MoveCatalogue } from '../src/data/moveFile/catalogue';
import { MoveImports, importReads, replaceStored } from '../src/data/moveFile/imports';
import {
  importStorageKey,
  persistImportHistory,
  readImportStorage,
  recoverImportStorage,
  sameImportHistory,
} from '../src/data/moveFile/importStorage';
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
    expect(book.remove(ready.id)?.restored).toEqual(ready);
    expect(cat.get(ready.id)).toEqual(ready);
    expect(book.remove(ready.id)?.restored).toEqual(draft);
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
    expect(replaceStored([invalid, other, ready, null], ready.id, [ready])).toEqual([invalid, other, null, ready]);
    expect(replaceStored([{}, ready], ready.id)).toEqual([{}]);
  });
  test('all imported versions are recoverable; same-status imports need consent too', () => {
    const cat = new MoveCatalogue(),
      book = new MoveImports(cat);
    book.bundle('body_slam.json', draft);
    const replacement = { ...ready, name: 'Updated body slam' };
    book.accept(ready);
    const proposal = book.prepare(replacement);
    if (!proposal.ok) throw Error('Bad fixture');
    expect(proposal.replaces).toEqual(ready);
    expect(proposal.hides).toBeUndefined();
    book.accept(replacement);
    book.accept(draft);
    expect(book.history(ready.id)).toEqual([ready, replacement, draft]);
    expect(book.all()).toEqual([draft]);
    expect(book.remove(ready.id)?.restored).toEqual(replacement);
    expect(book.remove(ready.id)?.restored).toEqual(ready);
    expect(book.remove(ready.id)?.source).toBe('bundle');
    expect(book.history()).toEqual([]);
  });
  test('storage recovery distinguishes invalid raw values, read/write failures and quota, never resetting different bytes', () => {
    let raw: string | null = '{broken';
    const access = () => ({
      getItem: (key: string) => {
        expect(key).toBe(importStorageKey);
        return raw;
      },
      setItem: (key: string, value: string) => {
        expect(key).toBe(importStorageKey);
        raw = value;
      },
    });
    expect(readImportStorage(access)).toEqual({ kind: 'corrupt', raw: '{broken' });
    expect(persistImportHistory(ready.id, [], [ready], access)).toBe('corrupt');
    expect(raw).toBe('{broken');
    expect(recoverImportStorage('different', [ready], access)).toBe('changed');
    expect(raw).toBe('{broken');
    expect(recoverImportStorage('{broken', [ready], access)).toBe('ok');
    expect(readImportStorage(access)).toEqual({ kind: 'ok', rows: [ready] });
    raw = 'null';
    expect(readImportStorage(access)).toEqual({ kind: 'corrupt', raw: 'null' });
    const denied = () => {
      throw Error('permission denied');
    };
    expect(readImportStorage(denied)).toEqual({ kind: 'unavailable' });
    const quota = () => ({
      getItem: () => '[]',
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    });
    expect(persistImportHistory(ready.id, [], [ready], quota)).toBe('quota');
    const failedWrite = () => ({
      getItem: () => '[]',
      setItem: () => {
        throw Error('denied');
      },
    });
    expect(persistImportHistory(ready.id, [], [ready], failedWrite)).toBe('unavailable');
  });
  test('persistence keeps every supplied version and unrelated/malformed rows', () => {
    const invalid = { id: ready.id, status: 'ready', results: [] };
    const other = { ...ready, id: 'other_move' };
    const newer = { ...ready, name: 'Newer' };
    expect(replaceStored([invalid, ready, other, null], ready.id, [ready, newer])).toEqual([
      invalid,
      other,
      null,
      ready,
      newer,
    ]);
  });
  test('stale per-ID history refuses writes while unrelated imports can still save', () => {
    const first = { ...ready, name: 'First tab' };
    const second = { ...ready, name: 'Second tab' };
    const other = { ...ready, id: 'other_move' };
    const malformed = { id: ready.id, bad: true };
    let raw = JSON.stringify([malformed, first]);
    const access = () => ({
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        raw = value;
      },
    });
    expect(persistImportHistory(ready.id, [], [second], access)).toBe('changed');
    expect(JSON.parse(raw)).toEqual([malformed, first]);
    expect(persistImportHistory(other.id, [], [other], access)).toBe('ok');
    expect(JSON.parse(raw)).toEqual([malformed, first, other]);
    expect(persistImportHistory(ready.id, [first], [first, second], access)).toBe('ok');
    expect(persistImportHistory(ready.id, [first], [], access)).toBe('changed');
    expect(JSON.parse(raw)).toEqual([malformed, other, first, second]);
    expect(persistImportHistory(ready.id, [first, second], [first], access)).toBe('ok');
    expect(JSON.parse(raw)).toEqual([malformed, other, first]);
  });
  test('an empty store is a clean import list and history comparisons ignore malformed and unrelated rows', () => {
    expect(readImportStorage(() => ({ getItem: () => null, setItem: () => {} }))).toEqual({ kind: 'ok', rows: [] });
    const other = { ...ready, id: 'other_move' };
    const malformed = { id: ready.id, bad: true };
    const newer = { ...ready, name: 'Newer import' };
    expect(sameImportHistory([malformed, other, ready, newer], ready.id, [ready, newer])).toBe(true);
    expect(sameImportHistory([newer, ready], ready.id, [ready, newer])).toBe(false);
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
