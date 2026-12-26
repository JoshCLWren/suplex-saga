import { WRESTLER_TEMPLATES } from '../data/roster';
import type { MatchDef, SaveData } from '../types';
import {
  applyDefeatLoyaltyLoss,
  betrayalDefectors,
  betrayalDestination,
  betrayalRecruit,
  evaluatePromisesAfterMatch,
} from './worldSimulation';

export interface BetrayalNote {
  label: string;
  text: string;
}

const nameOf = (id: string): string => WRESTLER_TEMPLATES[id]?.name ?? id;

function list(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What the turncoat's talk screen tells you: why he turned, and what the grudge match does to both sides. */
export function betrayalNotes(data: SaveData, turncoatId: string): BetrayalNote[] {
  const name = nameOf(turncoatId);
  const reason = data.pendingBetrayalReason ?? 'Low loyalty boiled over!';
  const broke = reason.startsWith('You broke your promise');

  // A loss costs loyalty and counts down your other promises before anyone walks, so more men can go
  const afterLoss = structuredClone(data);
  applyDefeatLoyaltyLoss(afterLoss);
  evaluatePromisesAfterMatch(afterLoss, { rivals: [] } as unknown as MatchDef, false);
  const leaving = betrayalDefectors(afterLoss, turncoatId);
  const recruit = leaving.length === 1 ? betrayalRecruit(afterLoss, leaving) : undefined;
  const staying = data.rosterIds.filter((id) => !leaving.includes(id)).map(nameOf);
  const stable = betrayalDestination(data);

  return [
    { label: broke ? 'Broken promise' : 'No promise broken', text: reason },
    {
      label: 'If you lose',
      text:
        `${list(leaving.map(nameOf))} ${leaving.length > 1 ? 'leave' : 'leaves'} you and ` +
        `${leaving.length > 1 ? 'start' : 'starts'} a new rival stable${recruit ? ` with ${recruit.name}` : ''}. ` +
        `You keep ${list(staying)}.`,
    },
    {
      label: 'If you win',
      text: stable
        ? `Only ${name} leaves you, and signs with ${stable.name}.`
        : `Only ${name} leaves you, as a free agent with a grudge.`,
    },
  ];
}
