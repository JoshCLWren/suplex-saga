import type { Move } from './move';
/** Ownership is one actor/scalar; neutral legacy fields may remain as placeholders, nonzero competing edits fail. */
export function headTrackProblems(move: Move): string[] {
  const problems: string[] = [];
  for (const result of move.results) {
    const tracks = result.headTracks;
    if (!tracks?.length) continue;
    const owners = new Set<string>(),
      ids = new Set<string>();
    for (const track of tracks) {
      const at = 'result "' + result.id + '", head track "' + track.id + '"';
      const field = track.kind === 'head_nod' ? 'nod' : 'turn',
        owner = track.who + '.' + field;
      if (owners.has(owner)) problems.push(at + ': duplicate channel owner ' + owner);
      if (ids.has(track.id)) problems.push(at + ': duplicate track id');
      owners.add(owner);
      ids.add(track.id);
      const keys = track.keys,
        end = result.poses.at(-1)?.seconds;
      if (
        keys.length < 2 ||
        keys.length > 10000 ||
        end === undefined ||
        keys[0]?.seconds !== 0 ||
        keys.at(-1)?.seconds !== end
      )
        problems.push(at + ': needs 2–10000 keys spanning zero to the exact outcome ending');
      for (let i = 1; i < keys.length; i++)
        if (keys[i].seconds <= keys[i - 1].seconds) problems.push(at + ': times must strictly increase');
      if (
        result.poses.some((p) => p[track.who].head[field] !== 0) ||
        move.sizeOverrides.some((o) => o.result === result.id && o.who === track.who && o.man.head[field] !== 0)
      )
        problems.push(
          at +
            ': competing nonzero head values in authored poses or size override; clear them before assigning ownership'
        );
    }
  }
  return problems;
}

export const independentHeadMessage =
  'Independent head tracks require their own timeline; this operation cannot preserve them yet.';
export function requireSharedPoseClock(result: { headTracks?: readonly unknown[] }): void {
  if (result.headTracks?.length) throw Error(independentHeadMessage);
}
