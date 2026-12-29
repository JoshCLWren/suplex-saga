import { describe, expect, test } from 'vitest';
import { MoveCatalogue } from '../src/data/moveFile/catalogue';
import { MoveImports, replaceStored } from '../src/data/moveFile/imports';
import {
  importStorageKey,
  persistImportHistory,
  readImportStorage,
  recoverImportStorage,
} from '../src/data/moveFile/importStorage';
import { readMove } from '../src/data/moveFile/check';
import fixture from './fixtures/body_slam.json';

const checked = readMove({ ...fixture, status: 'ready' });
if (!checked.ok) throw Error(checked.problems.join('; '));
const ready = checked.move;
const draftChecked = readMove({ ...fixture, status: 'draft' });
if (!draftChecked.ok) throw Error(draftChecked.problems.join('; '));
const draft = draftChecked.move;

describe('game move import history and storage', () => {
  test('replacing an import requires consent and Remove restores the previous import', () => {
    const cat = new MoveCatalogue();
    const book = new MoveImports(cat);
    expect(book.bundle('body_slam.json', draft).ok).toBe(true);
    const first = { ...ready, name: 'First Import' };
    expect(book.accept(first).ok).toBe(true);
    const proposal = book.prepare({ ...ready, name: 'Second Import' });
    if (!proposal.ok) throw Error('Invalid test move');
    expect(proposal.replaces).toEqual(first);
    expect(book.accept(proposal.move).ok).toBe(true);
    expect(book.all().map((m) => m.name)).toEqual(['Second Import']);
    expect(book.history(ready.id).map((m) => m.name)).toEqual(['First Import', 'Second Import']);
    expect(book.remove(ready.id)?.restored).toEqual(first);
    expect(cat.get(ready.id)).toEqual(first);
  });

  test('an unreadable change of status also requires consent', () => {
    const cat = new MoveCatalogue();
    const book = new MoveImports(cat);
    const first = { ...draft, name: 'First Draft' };
    expect(book.accept(first).ok).toBe(true);
    const proposal = book.prepare({ ...ready, name: 'Ready Replacement' });
    if (!proposal.ok) throw Error('Invalid test move');
    expect(proposal.replaces).toEqual(first);
  });

  test('localStorage rows keep the whole import history in order', () => {
    expect(replaceStored([ready], ready.id, [ready, draft])).toEqual([ready, draft]);
  });

  test('damaged stored imports are reported instead of treated as unavailable storage', () => {
    const map = new Map<string, string>([[importStorageKey, '[oops']]);
    const access = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => void map.set(key, value),
    };
    expect(readImportStorage(() => access)).toEqual({ kind: 'corrupt', raw: '[oops' });
    expect(persistImportHistory(ready.id, [ready], () => access)).toBe('corrupt');
    expect(map.get(importStorageKey)).toBe('[oops');
    expect(recoverImportStorage('[oops', [ready], () => access)).toBe('ok');
    expect(readImportStorage(() => access)).toEqual({ kind: 'ok', rows: [ready] });
    expect(recoverImportStorage('[oops', [draft], () => access)).toBe('changed');
  });

  test('an unavailable storage access does not claim the stored value is corrupt', () => {
    const access = {
      getItem: () => {
        throw Error('blocked');
      },
      setItem: () => {},
    };
    expect(readImportStorage(() => access)).toEqual({ kind: 'unavailable' });
  });
});
