// What shop workers and your manager say when you tap them on the map (#180).
import { MANAGERS } from '../data/roster';
import type { SaveData } from '../types';

type Line = (data: SaveData) => string;

const hurt = (data: SaveData): boolean =>
  data.rosterIds.some((id) => {
    const w = data.wrestlers[id];
    return Boolean(w && (w.neckInjury || w.injuries.length > 0));
  });
const jailed = (data: SaveData): boolean => data.jailedRosterIds.length > 0;

const STAFF_LINES: Record<string, Line> = {
  staff_banker: (d) => {
    if (d.wantedLevel > 0) return "I've been reading about you in the papers.";
    if (d.cash < 100) return 'A rather thin week, is it?';
    if (d.cash >= 1000) return 'Always a pleasure to see a man doing well.';
    return 'Good day. Everything in order, I trust?';
  },
  staff_grocer: (d) => {
    if (hurt(d)) return 'Your boys look banged up. The shakes are right here.';
    if (d.wantedLevel > 0) return 'No trouble in my aisles. Please.';
    if (d.cash < 100) return 'Look all you like. Looking is free.';
    return "Shelves are stocked. Don't throw any of it.";
  },
  staff_officer: (d) => {
    if (d.inJail) return "Sit tight. You're not going anywhere yet.";
    if (jailed(d)) return "Your man's in a cell. Come see me about him.";
    if (d.wantedLevel > 0) return "I've got my eye on you.";
    return "Behave yourself and we'll get along.";
  },
  staff_captain: (d) => {
    if (d.inJail) return 'Comfortable in there?';
    if (jailed(d)) return 'Your boy says he did nothing. They all do.';
    if (d.wantedLevel > 0) return 'One wrong move and I call in the whole shift.';
    return 'This is my block. Keep it quiet.';
  },
};

const MANAGER_LINES: Record<string, Line> = {
  eddie_vane: (d) => {
    if (d.cash < 100) return "We're light, kid. Get me a match.";
    if (d.losses > d.wins) return 'Losing is bad for business, kid.';
    return "Money's coming in. Don't spend it all at once.";
  },
  coach_kowal: (d) => (hurt(d) ? 'Hurt is no excuse. Tape it up.' : "That heavy bag isn't going to hit itself."),
  viper_vance: (d) =>
    d.losses > d.wins
      ? 'Play fair and you keep losing. Think about it.'
      : "Whoever's next, I've got something in my pocket.",
  glamour_gus: (d) =>
    d.popularity >= 60 ? 'Hear that? They know your name, baby.' : "Nobody knows your face yet. Let's fix that, baby.",
};

export function staffLine(data: SaveData, id: string): string {
  return STAFF_LINES[id]?.(data) ?? 'Afternoon.';
}

export function managerLine(data: SaveData, id: string): string {
  return MANAGER_LINES[id]?.(data) ?? MANAGERS.find((m) => m.id === id)?.hiredLine ?? 'Right behind you.';
}
