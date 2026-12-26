/** Talking to the jail guard without fighting him (owner ruling, December 25). */
export const GUARD = {
  /** Share of the time left that an autograph takes off, and that mouthing off adds. */
  autographTime: 0.2,
  insultTime: 0.2,
  autographPopularity: 2,
  autographFace: 3,
  insultHeel: 4,
} as const;

export interface GuardNews {
  /** Men in the cells. */
  inside: string[];
  champion: string;
  /** The newest thing the whole town is talking about. */
  latest?: string;
}

/** One piece of gossip. Only ever says things that are true in this save. */
export function guardGossip(news: GuardNews, roll: number): string {
  const lines = [`Word is ${news.champion} has the singles belt, and isn't sharing.`];
  if (news.inside.length) lines.push(`Got ${news.inside.slice(0, 3).join(' and ')} cooling off in here. Not a happy bunch.`);
  if (news.latest) lines.push(`You didn't hear it from me. ${news.latest}`);
  return lines[Math.min(lines.length - 1, Math.floor(roll * lines.length))];
}
