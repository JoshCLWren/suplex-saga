import type { PairSizes } from './editorPairGeometry';
import type { Move, Result } from '../../src/data/moveFile/move';
import { handoffReady } from './editorReadyHandoff';
import { versionWriter } from './editorVersionWriter';
import { keyMetadataPanel } from './editorKeyMetadataPanel';
import { outcomePanel } from './editorOutcomePanel';
import { resetTimeline, sel } from './editorDom';
import { differentBundled } from './editorBundledChoice';
import { addKey, markImpact, markReady, removeKey, retime } from './editorTimeline';
import { readEditableMove, editableOrThrow } from './editorDraftRead';
import {
  adoptSourceHistory,
  historyUnavailable,
  listHistory,
  recordUnreadableRead,
  resolvedUnreadableRead,
  sourceRevision,
  unavailableRevision,
  unreadableReads,
} from './editorMoveSource';
import { unavailableNotice, withHistoryNotice } from './editorHistoryNotice';
import type { Revision, VersionStore } from './editorVersionStore';
interface Actions {
  current(): Move | undefined;
  selected(): { result: string; key: string };
  commit(next: Move): void;
  stop(): void;
  seek(id: string): void;
  time(): number;
  scales(): readonly [number, number];
  sizes(): PairSizes;
  report(text: string): void;
}
/** All version writes use the injected boundary. Only explicit Ready clicks queue a local handoff. */
export function timelinePanel(store: VersionStore, mount: HTMLElement, a: Actions) {
  const controls = document.createElement('span'),
    history = document.createElement('select');
  const state = document.createElement('output');
  const handoff = document.createElement('output');
  handoff.id = 'ready-handoff';
  handoff.setAttribute('aria-live', 'polite');
  history.setAttribute('aria-label', 'Saved versions');
  state.setAttribute('aria-live', 'polite');
  mount.append(controls);
  const historyMount = document.getElementById('history-controls') ?? controls;
  const stepMount = document.getElementById('step-extra') ?? controls;
  const saveMount = document.getElementById('save-state') ?? controls;
  controls.className = 'primary-buttons';
  const action = (name: string, fn: () => Promise<void> | void, parent = controls) => {
    const b = document.createElement('button');
    b.textContent = name;
    b.type = 'button';
    b.onclick = () => {
      void Promise.resolve()
        .then(fn)
        .catch((e: unknown) => a.report(String(e)));
    };
    parent.append(b);
  };
  const bundled = document.createElement('button');
  bundled.type = 'button';
  bundled.textContent = 'Open bundled version';
  bundled.hidden = true;
  historyMount.append(bundled);
  let readyTicket = 0;
  let readyDoc: Move | undefined;

  let stamp = 0;
  async function show(id: string) {
    const ticket = ++stamp,
      rows = await listHistory(store, id);
    if (ticket !== stamp || a.current()?.id !== id) return;
    history.replaceChildren();
    for (const v of rows) {
      const unavailable = unavailableRevision(v);
      const option = new Option(
        '#' +
          v.revision +
          ' ' +
          (unavailable ? v.status + ' (preserved)' : v.status + ' · ' + new Date(v.time).toLocaleTimeString()),
        String(v.revision)
      );
      option.disabled = unavailable;
      history.add(option);
    }
    history.disabled = !rows.length;
    return rows;
  }
  const noticeFor = (doc: Move, rows: readonly Revision[] | undefined) =>
    unavailableNotice(rows, unreadableReads(doc), historyUnavailable(doc));
  const writer = versionWriter(store, saveMount, state, a.current, show, (rows) => {
    const doc = a.current();
    return doc ? noticeFor(doc, rows) : unavailableNotice(rows);
  });
  function saved(before: Move | undefined, next: Move) {
    if (before === next) return;
    bundled.hidden = true;
    if (next !== readyDoc) {
      ++readyTicket;
      readyDoc = undefined;
      if (next.status === 'ready') {
        handoff.textContent = '';
        handoff.title = '';
      }
    }
    if (next.status === 'draft' && handoff.textContent) {
      handoff.textContent = ' · Current draft not queued; earlier Ready snapshots unchanged.';
      handoff.title = '';
    }
    return writer.write(before ?? next, next);
  }
  const refreshKey = keyMetadataPanel(stepMount, a);
  action(
    'Set impact',
    () => {
      const doc = a.current(),
        s = a.selected();
      if (doc) a.commit(markImpact(doc, s.result, s.key));
    },
    stepMount
  );
  const refreshOutcome = outcomePanel(stepMount, a);
  function remove() {
    const doc = a.current(),
      s = a.selected();
    const poses = doc?.results.find((r) => r.id === s.result)?.poses ?? [];
    if (!doc) return;
    const previous = poses[poses.findIndex((p) => p.id === s.key) - 1]?.id;
    a.commit(removeKey(doc, s.result, s.key));
    if (previous) a.seek(previous);
    a.report('Deleted ' + s.key + '. Undo brings it back.');
  }
  action('Add step here', () => {
    const doc = a.current();
    if (!doc) return;
    a.stop();
    const added = addKey(doc, a.selected().result, a.time(), a.scales(), a.sizes());
    a.commit(added.move);
    a.seek(added.key);
    a.report('Added ' + added.key + '. Drag the dots to pose it, or drag its name to retime it.');
  });
  action('Delete step', remove, stepMount);
  action('Ready', async () => {
    const doc = a.current();
    if (!doc) return;
    const ticket = ++readyTicket;
    let target = doc;
    const notice = (text: string, title = '') => {
      if (ticket === readyTicket && a.current() === target) {
        handoff.textContent = ' · ' + text;
        handoff.title = title;
      }
    };
    notice('Checking latest saved version…');
    try {
      await writer.pending();
      if (ticket !== readyTicket || a.current() !== doc) return;
      await writer.fresh(doc);
      if (ticket !== readyTicket || a.current() !== doc) return;
    } catch (e) {
      notice('Not queued: ' + String(e));
      throw e;
    }
    let next: Move;
    try {
      next = markReady(doc);
    } catch (e) {
      notice('Current version not queued; fix validation errors.');
      throw e;
    }
    target = readyDoc = next;
    let write = writer.last(next);
    if (next !== doc) {
      a.commit(next);
      write = writer.last(next);
    } else if (!write || !(await write)) {
      // A loaded Ready or a previous failed write needs a local snapshot before queueing.
      if (ticket !== readyTicket || a.current() !== next) return;
      write = saved(undefined, next);
    }
    notice('Preparing ' + next.id + '…');
    if (!write || !(await write)) {
      notice('Not queued: save failed. See Recover or reopen the move.');
      return;
    }
    try {
      await writer.fresh(next);
      const result = await handoffReady(next);
      if (result.kind === 'manual') {
        notice('Not sent. Export Ready JSON for release.');
        return;
      }
      const { id, receipt, created } = result.value;
      notice(
        (created ? 'Queued Ready ' : 'Already queued Ready ') + id + ' (' + receipt.slice(0, 12) + ')',
        'Local release handoff: ' + receipt
      );
    } catch (e) {
      notice('Not queued: ' + String(e));
    }
  });
  historyMount.append(history);
  action(
    'Restore version',
    async () => {
      const doc = a.current(),
        revision = Number(history.value);
      if (!doc || !revision) return;
      const restored = editableOrThrow(await store.read(doc.id, revision)).move;
      if (a.current() === doc) a.commit({ ...restored, status: 'draft' });
    },
    historyMount
  );
  saveMount.append(state, handoff);
  // Letting go of the slider just beside a step lands on it, so a drag edits that step instead of adding one.
  document.getElementById('timeline')?.addEventListener('change', () => {
    const doc = a.current();
    const poses = doc?.results.find((r) => r.id === a.selected().result)?.poses ?? [];
    const time = a.time();
    // Keys are ordered: retain the earlier one on a true equal-distance tie.
    const near = poses.reduce<(typeof poses)[number] | undefined>((closest, p) => {
      const distance = Math.abs(p.seconds - time);
      return distance <= 0.08 && (!closest || distance < Math.abs(closest.seconds - time)) ? p : closest;
    }, undefined);
    if (near) a.seek(near.id);
  });
  return {
    reset(r: Result | undefined) {
      resetTimeline(r, this.tick);
      queueMicrotask(refreshKey);
      refreshOutcome();
    },
    selectKey(id: string) {
      sel('key').value = id;
      refreshKey();
    },
    saved,
    async opened(doc: Move, catalog: boolean, restore: (m: Move) => void, active = () => true) {
      if (catalog) {
        adoptSourceHistory(doc);
        writer.observe(doc, sourceRevision(doc));
      }
      bundled.hidden = true;
      ++readyTicket;
      readyDoc = undefined;
      handoff.textContent = '';
      handoff.title = '';
      const initial = writer.writes() ? 'Saving…' : noticeFor(doc, undefined);
      state.textContent = initial;
      history.replaceChildren();
      try {
        await writer.pending();
        if (active() && a.current() === doc && !writer.writes() && state.textContent === 'Saving…')
          state.textContent = '';
        const listed = await show(doc.id);
        if (!active() || a.current() !== doc) return;
        const rows = listed ?? [];
        const readable: number[] = [];
        let latest: Revision | undefined, restored: Move | undefined;
        if (catalog)
          for (const row of rows) {
            if (unavailableRevision(row)) continue;
            try {
              const raw = await store.read(doc.id, row.revision);
              if (!active() || a.current() !== doc) return;
              readable.push(row.revision);
              const checked = readEditableMove(raw);
              if (checked.ok) {
                latest = row;
                restored = checked.move;
                break;
              }
            } catch {
              if (!active() || a.current() !== doc) return;
              recordUnreadableRead(doc, row.revision);
            }
          }
        if (!active() || a.current() !== doc) return;
        for (const revision of readable) resolvedUnreadableRead(doc, revision);
        const notice = () => noticeFor(doc, rows);
        if (restored && latest) {
          writer.observe(restored, rows[0]?.revision ?? null);
          restore(restored);
          state.textContent = 'Reopened local version #' + latest.revision + notice();
          try {
            const other = await differentBundled(restored);
            if (!active() || a.current() !== restored) return;
            if (other) {
              state.textContent += '; the bundled version differs.';
              bundled.hidden = false;
              bundled.onclick = () => {
                if (!active() || a.current() !== restored) return;
                a.stop();
                restore(other);
                bundled.hidden = true;
                state.textContent = 'Showing bundled version; saved history unchanged.' + notice();
              };
            }
          } catch (e) {
            if (!active() || a.current() !== restored) return;
            state.textContent += '; cannot compare bundled version: ' + String(e);
          }
        } else if (
          active() &&
          a.current()?.id === doc.id &&
          (notice() || (!writer.writes() && state.textContent === initial && initial))
        ) {
          state.textContent = withHistoryNotice(state.textContent, initial, notice());
        }
      } catch (e) {
        if (active() && a.current() === doc)
          state.textContent =
            'Local history unavailable: ' +
            String(e) +
            unavailableNotice(undefined, unreadableReads(doc), historyUnavailable(doc));
      }
    },
    tick(b: HTMLButtonElement, track: HTMLElement, r: Result, id: string, seconds: number) {
      b.style.touchAction = 'none';
      if (r.impact?.pose === id) {
        b.textContent = '◆ ' + id;
        b.setAttribute('aria-label', id + ' (impact)');
      }
      let gesture: { pointer: number; x: number; width: number; duration: number; doc: Move } | undefined;
      const release = () => {
        if (!gesture) return;
        const { pointer } = gesture;
        gesture = undefined;
        if (b.hasPointerCapture(pointer)) b.releasePointerCapture(pointer);
        b.style.removeProperty('transform');
      };
      b.onpointerdown = (e) => {
        const doc = a.current();
        if (!doc || !e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        a.stop();
        a.seek(id);
        gesture = {
          doc,
          pointer: e.pointerId,
          x: e.clientX,
          width: Math.max(1, track.clientWidth),
          duration: r.poses.at(-1)?.seconds ?? 0,
        };
        b.setPointerCapture(e.pointerId);
      };
      function candidate(x: number) {
        if (!gesture) return;
        const { doc, duration, width } = gesture;
        return retime(doc, r.id, id, seconds + ((x - gesture.x) * duration) / width);
      }
      b.onpointermove = (e) => {
        if (gesture?.pointer !== e.pointerId) return;
        const t =
          candidate(e.clientX)
            ?.results.find((v) => v.id === r.id)
            ?.poses.find((p) => p.id === id)?.seconds ?? seconds;
        const dx = gesture.duration ? ((t - seconds) * gesture.width) / gesture.duration : 0;
        b.style.transform = 'translateX(calc(-50% + ' + dx + 'px))';
        b.title = id + ' (' + t.toFixed(3) + 's)';
      };
      b.onpointerup = (e) => {
        if (gesture?.pointer !== e.pointerId) return;
        const next =
          gesture.doc === a.current() && Math.abs(e.clientX - gesture.x) >= 2 ? candidate(e.clientX) : undefined;
        release();
        if (next) a.commit(next);
      };
      b.onlostpointercapture = b.onpointercancel = () => {
        release();
        b.title = id + ' (' + seconds + 's)';
      };
      b.onclick = () => a.seek(id);
      b.onkeydown = (e) => {
        if (e.key === 'Escape') {
          release();
          return;
        }
        if (e.key === 'Delete') {
          e.preventDefault();
          a.seek(id);
          try {
            remove();
          } catch (error) {
            a.report(String(error));
          }
          return;
        }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const doc = a.current();
        if (!doc) return;
        e.preventDefault();
        // One deliberate press, not every keyboard auto-repeat, is an undoable saved edit.
        if (e.repeat) return;
        a.seek(id);
        a.commit(retime(doc, r.id, id, seconds + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.1 : 0.01)));
        // Commit rebuilds the buttons; keep keyboard focus on the same named step.
        const next = track.children[r.poses.findIndex((p) => p.id === id)];
        if (next instanceof HTMLButtonElement) next.focus({ preventScroll: true });
      };
    },
  };
}
