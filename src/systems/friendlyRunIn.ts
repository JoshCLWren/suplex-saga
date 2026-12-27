// Who would run in on your side: a man with bad blood against your opponent, or a stable that wants you (#173).
import { WRESTLER_TEMPLATES } from '../data/roster';
import type { RivalStable, SaveData } from '../types';
import { getRelationshipReadonly } from './relationships';

/** A grudge this deep, or liking this low, and he will take any chance at the man. */
const BAD_BLOOD = { grudge: 20, affinity: -20 } as const;
/** Stables only court a captain the crowd knows. */
export const COURTED_AT_POPULARITY = 30;

export interface Friend {
  stableId: string;
  stableName: string;
  wrestlerId: string;
  /** The opponent he has it in for. Unset when his stable is courting you instead. */
  against?: string;
}

/** Everyone who might run in to help. A man after your opponent comes ahead of one courting you. */
export function friends(
  data: SaveData,
  rivalStables: ReadonlyArray<RivalStable>,
  matchStableId: string | undefined,
  opponents: ReadonlyArray<string>,
  inMatch: ReadonlySet<string>,
  isAway: (id: string) => boolean
): Friend[] {
  const enemies: Friend[] = [];
  const suitors: Friend[] = [];
  const captain = data.rosterIds[0];
  for (const s of rivalStables) {
    if (s.id === matchStableId) continue;
    for (const id of s.memberIds) {
      if (!WRESTLER_TEMPLATES[id] || inMatch.has(id) || isAway(id) || data.rosterIds.includes(id)) continue;
      const friend = { stableId: s.id, stableName: s.name, wrestlerId: id };
      const against = opponents.find((o) => {
        const rel = getRelationshipReadonly(data, id, o);
        return !!rel && (rel.grudgeLevel >= BAD_BLOOD.grudge || rel.affinity <= BAD_BLOOD.affinity);
      });
      const mine = captain ? getRelationshipReadonly(data, captain, id) : null;
      // nobody runs in for a captain he has bad blood with, whoever the opponent is
      if (mine && (mine.grudgeLevel >= BAD_BLOOD.grudge || mine.affinity < 0)) continue;
      if (against) enemies.push({ ...friend, against });
      else if (data.popularity >= COURTED_AT_POPULARITY) suitors.push(friend);
    }
  }
  return enemies.length ? enemies : suitors;
}
