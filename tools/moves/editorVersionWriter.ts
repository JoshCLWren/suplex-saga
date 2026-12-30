import type { Move } from '../../src/data/moveFile/move';
import { saveRecovery } from './editorSaveRecovery';
import { StaleVersionError, type Revision, type VersionStore } from './editorVersionStore';

interface Session {
  revision: number | null | undefined;
  unseenImport: boolean;
  stale?: boolean;
}

/** Serialize this tab's edits, but use a store-level compare-and-append against other tabs.
 * Sessions are replaced on a real open, never by a history-list refresh or recovery retry. */
export function versionWriter(
  store: VersionStore,
  mount: HTMLElement,
  state: HTMLElement,
  current: () => Move | undefined,
  show: (id: string) => Promise<Revision[] | undefined>,
  unavailableNotice: (rows: readonly Revision[] | undefined) => string
) {
  const sessions = new Map<string, Session>();
  const attempts = new WeakMap<Move, Session>();
  let pending = Promise.resolve();
  let last: { doc: Move; result: Promise<boolean> } | undefined;
  const recovery = saveRecovery(mount, current, (before, after) => write(before, after, attempts.get(after)));

  function sessionFor(id: string) {
    let session = sessions.get(id);
    if (!session) {
      // Explicit creation/import of an ID not previously opened in this tab.
      session = { revision: undefined, unseenImport: true };
      sessions.set(id, session);
    }
    return session;
  }
  function conflict(session: Session): never {
    session.stale = true;
    throw new StaleVersionError();
  }
  async function head(id: string) {
    return (await store.list(id))[0]?.revision ?? null;
  }
  function write(before: Move, next: Move, session = sessionFor(next.id)) {
    state.textContent = 'Saving…';
    attempts.set(next, session);
    const ticket = recovery.started(next);
    let persisted = false;
    pending = pending
      .then(async () => {
        try {
          if (session.stale) conflict(session);
          if (session.revision === undefined) {
            if (!session.unseenImport) conflict(session);
            session.revision = await head(next.id);
            session.unseenImport = false;
          }
          session.revision = await store.save(before, next, session.revision);
          persisted = true;
          recovery.saved(before, next);
        } catch (e) {
          if (e instanceof StaleVersionError) session.stale = true;
          recovery.failed(before, next, ticket, e);
          throw e;
        } finally {
          recovery.settled();
        }
        if (!recovery.writes() && current()?.id === next.id) {
          const count = await show(next.id);
          if (!recovery.writes() && current()?.id === next.id)
            state.textContent =
              (next.status === 'ready' ? 'Ready version saved' : 'Draft saved') + unavailableNotice(count);
        } else if (!recovery.writes() && state.textContent === 'Saving…') {
          state.textContent = 'Saved ' + next.name;
        }
      })
      .catch((e: unknown) => {
        state.textContent = persisted
          ? 'Saved ' + next.name + '; history unavailable: ' + String(e)
          : (recovery.writes() ? 'Saving…; earlier save failed: ' : 'Not saved: ') + String(e);
      });
    const result = pending.then(() => persisted);
    last = { doc: next, result };
    return result;
  }
  return {
    write,
    last: (doc: Move) => (last?.doc === doc ? last.result : undefined),
    pending: () => pending,
    writes: recovery.writes,
    observe(doc: Move, revision: number | null | undefined) {
      sessions.set(doc.id, { revision, unseenImport: false });
    },
    async fresh(doc: Move) {
      const session = attempts.get(doc) ?? sessionFor(doc.id);
      if (session.stale) conflict(session);
      const headRevision = await head(doc.id);
      if (session.revision === undefined) {
        if (!session.unseenImport || headRevision !== null) conflict(session);
        session.revision = headRevision;
        session.unseenImport = false;
        return;
      }
      // Cached Ready writes must not bypass the same check. The receipt remains for the exact
      // clicked snapshot; edits occurring after this check do not revoke that receipt.
      if (headRevision !== session.revision) conflict(session);
    },
  };
}
