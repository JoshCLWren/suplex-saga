import { WRESTLER_TEMPLATES } from '../data/roster';
import { getRelationshipReadonly } from './relationships';
import type { SaveData } from '../types';

const ARENA_PLACES = 5;

export interface CityEntry {
  wrestlerId: string;
  stableId: string | null;
}

/** The men the career is about: the ones you swore to beat, then the ones who turned on you, newest first. */
export function storyRivalIds(data: SaveData): string[] {
  const leadId = data.rosterIds[0];
  const targets = data.rosterIds.slice(1).flatMap((id) =>
    (data.wrestlers[id]?.promises ?? [])
      .filter((p) => p.type === 'revenge')
      .map((p) => p.targetWrestlerId ?? '')
  );
  const turnedOnYou = (id: string) => (getRelationshipReadonly(data, id, leadId)?.betrayals ?? 0) > 0;
  // New stables are added at the end, and the man who led the walkout is listed first in his
  const inStables = [...data.rivalStables].reverse().flatMap((s) => s.memberIds);
  const turncoats = [...inStables, ...Object.keys(data.wrestlers)].filter(turnedOnYou);
  return Array.from(new Set([...targets, ...turncoats])).filter(
    (id) => !data.rosterIds.includes(id) && Boolean(WRESTLER_TEMPLATES[id])
  );
}

/** Who stands in the arena: the story's men first, then the leading stables. */
export function arenaLineup(data: SaveData, taken: Set<string>, isJailed: (id: string) => boolean): CityEntry[] {
  const lineup: CityEntry[] = storyRivalIds(data)
    .filter((id) => !taken.has(id) && !isJailed(id))
    .slice(0, ARENA_PLACES)
    .map((id) => ({
      wrestlerId: id,
      stableId: data.rivalStables.find((s) => s.memberIds.includes(id))?.id ?? null,
    }));
  const shown = new Set([...taken, ...lineup.map((e) => e.wrestlerId)]);
  for (const stable of data.rivalStables) {
    if (lineup.length >= ARENA_PLACES) break;
    if (lineup.some((e) => e.stableId === stable.id)) continue;
    const id = stable.memberIds.find((m) => !shown.has(m)) ?? stable.memberIds[0];
    if (!id || !WRESTLER_TEMPLATES[id] || lineup.some((e) => e.wrestlerId === id)) continue;
    shown.add(id);
    lineup.push({ wrestlerId: id, stableId: stable.id });
  }
  return lineup;
}
