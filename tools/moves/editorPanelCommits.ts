import type { Move } from '../../src/data/moveFile/move';

/** The slice of the editor panel actions shared by metadata-only panels. */
export interface PanelCommits {
  current(): Move | undefined;
  commit(next: Move): void;
  commitMetadata(next: Move): void;
  report(text: string): void;
}

/** Rules, contact spans and held-prop spans edit metadata only: never nudge an authored pose. */
export function metadataPanelCommit(o: PanelCommits) {
  return {
    current: o.current,
    commit: o.commitMetadata,
    report: o.report,
  };
}
