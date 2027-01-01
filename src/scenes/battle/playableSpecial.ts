import { findMove, type MoveSpec } from '../../data/moves';
import { matchFiles } from '../../data/moveFile/catalogue';
import { is3DMove } from '../../data/moves/threeD';

/** A missing weapon must never silently resolve to a different move. A draft shadows its older clip. */
export function playableSpecial(name: string): MoveSpec | undefined {
  const move = findMove(name);
  if (!move) return undefined;
  const file = matchFiles.get(move.id);
  return (file ? file.status === 'ready' : is3DMove(move.id)) ? move : undefined;
}
