// The vault heist is a job you plan with your stable, never a brawl you walk into (#220).

/** The stablemates who can come: everybody fit and free, apart from your captain. */
export const heistLookouts = <T>(activeRoster: readonly T[]): T[] => activeRoster.slice(1);
