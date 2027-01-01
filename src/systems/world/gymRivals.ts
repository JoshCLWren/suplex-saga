// Gym bouts are ordinary singles. They reuse existing scoring and ranking,
// not wider-world injuries, arrests, recruitment, XP, or title changes.
import { isGymBookableModel } from '../../data/firstGym';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import type { MatchDef, RivalStable, SaveData } from '../../types';
import { inHospital } from '../hospital';
import { matchVariance, recordRivalResult, wrestlerMatchPower } from './rivalScoring';

function eligible(data: SaveData, excluded?: string): RivalStable[] {
  return data.rivalStables.filter((stable) => {
    const id = stable.memberIds[0];
    const w = data.wrestlers[id];
    return (
      stable.id !== excluded &&
      stable.memberIds.length === 1 &&
      !data.rosterIds.includes(id) &&
      Boolean(
        w &&
        !w.criminalRecord.inJail &&
        !inHospital(data, id) &&
        isGymBookableModel(WRESTLER_TEMPLATES[id]?.appearance.model ?? '')
      )
    );
  });
}

// Deterministic Mulberry32, seeded from the career cast and persisted bout-card sequence.
// No clock, no global random state, and no updates from rendering.
function randomFor(data: SaveData, phase: string): () => number {
  let a = 0;
  for (const c of data.cast.join('|') + phase) a = Math.imul(a, 31) + c.charCodeAt(0);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function bout(data: SaveData, a: RivalStable, b: RivalStable, random: () => number): string {
  const [aid] = a.memberIds;
  const [bid] = b.memberIds;
  const score = (id: string, opp: string) =>
    wrestlerMatchPower(data.wrestlers[id], WRESTLER_TEMPLATES[id], [opp]) * matchVariance(random);
  const aWins = score(aid, bid) >= score(bid, aid);
  const [winner, loser] = aWins ? [a, b] : [b, a];
  recordRivalResult(data, winner, loser, random);
  data.wrestlers[winner.memberIds[0]].wins++;
  data.wrestlers[loser.memberIds[0]].losses++;
  return winner.name + ' def. ' + loser.name;
}

/** At new-career creation only; every eligible rival plays every other once. */
export function simulateGymPreseason(data: SaveData): void {
  const rivals = eligible(data);
  const random = randomFor(data, 'preseason');
  for (let i = 0; i < rivals.length; i++) {
    for (let j = i + 1; j < rivals.length; j++) bout(data, rivals[i], rivals[j], random);
  }
}

/** Exactly one balanced round after each settled player match, excluding the just-played rival. */
export function simulateGymRound(data: SaveData, match: MatchDef): string[] {
  if (!data.gym || !match.rivalStableId) return [];
  const rounds = data.gymSimulatedAfterMatchIds ?? (data.gymSimulatedAfterMatchIds = []);
  if (rounds.includes(match.id)) return [];
  const rivals = eligible(data, match.rivalStableId);
  const random = randomFor(data, 'card:' + rounds.length);
  rounds.push(match.id);
  // Fisher-Yates makes pairing reproducible without privileging roster slot order.
  for (let i = rivals.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rivals[i], rivals[j]] = [rivals[j], rivals[i]];
  }
  const results: string[] = [];
  for (let i = 0; i + 1 < rivals.length; i += 2) results.push(bout(data, rivals[i], rivals[i + 1], random));
  data.gymRecentRivalResults = results;
  return results;
}
