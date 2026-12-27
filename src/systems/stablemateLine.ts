// What your own man says when you tap him on the map (#180): the thing most on his mind.
import { WRESTLER_TEMPLATES } from '../data/roster';
import { getRelationshipReadonly } from './relationships';
import type { InjuryKind, SaveData } from '../types';

const SORE: Record<InjuryKind, string> = {
  sprained_wrist: 'This wrist is killing me, boss.',
  tweaked_back: "My back isn't right, boss.",
  sore_shoulder: 'Easy on the shoulder, boss.',
  bruised_ribs: 'It hurts to breathe. These ribs.',
};

export function stablemateLine(data: SaveData, id: string): string {
  const w = data.wrestlers[id];
  if (!w) return 'Ready when you are, boss.';
  if (w.neckInjury) return "My neck still isn't right, boss.";
  if (w.injuries.length > 0) return SORE[w.injuries[0]];
  if (w.loyalty < 35) return "I'm not sure I belong here anymore.";
  const feud = data.rosterIds.find((other) => {
    const rel = getRelationshipReadonly(data, id, other);
    return rel !== null && (rel.affinity < -5 || rel.grudgeLevel >= 20);
  });
  // The first man in the stable is the captain, which is you
  if (feud === data.rosterIds[0]) return 'You and me have a problem.';
  if (feud) return `Keep ${WRESTLER_TEMPLATES[feud]?.name ?? feud} away from me.`;
  const left = w.promises[0]?.matchesLeft ?? w.revengePact?.matchesLeft;
  if (left !== undefined) return `You gave me your word. ${left === 1 ? '1 match' : `${left} matches`} left.`;
  if (w.loyalty < 55) return 'We need some wins, boss.';
  if (w.loyalty >= 80) return 'With you to the end, boss.';
  return 'Ready when you are, boss.';
}
