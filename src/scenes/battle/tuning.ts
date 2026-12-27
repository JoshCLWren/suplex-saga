// Prices, timings and painting measurements used by more than one part of a bout.

export const CLIMB_STAMINA = 14;
export const PIN_STAMINA = 6;
export const THROW_STAMINA = 12;
export const DOUBLE_TEAM_STAMINA = 26;
export const AREA_STAMINA = 22;
export const TEAM_MOMENTUM = 25;
export const CAGE = {
  cage_slam: {
    move: 'Exploder Suplex',
    name: 'Steel Cage Slam',
    stamina: 24,
    momentum: 10,
    power: 1.7,
    recoil: 0.04,
    foe: 'up',
  },
  cage_dive: {
    move: 'Top Rope Splash',
    name: 'Cage Top Dive',
    stamina: 34,
    momentum: 30,
    power: 2.2,
    recoil: 0.08,
    foe: 'down',
  },
} as const;
export const APRON_DEPTH = 8;
/** Above every man in the ring, below sparks, balloons and floating words. */
export const FRONT_ROPES_DEPTH = 1400;
/** In front of the waiting partners, behind the side ropes. */
export const MANAGER_DEPTH = 11.5;
/** The painting each brawl is fought in front of, and how far down it the floor starts. */
export const BRAWL_ART = {
  street_fight: { key: 'arena_street', floor: 0.69 },
  cellblock_brawl: { key: 'room_jail', floor: 0.47 },
  vault_heist: { key: 'room_bank', floor: 0.4 },
  supermarket_brawl: { key: 'arena_grocery', floor: 0.72 },
} as const;
export const THROW_OUT_STAMINA = 22;
/** Long enough to cross the mat on foot: a man sent home walks, and the next turn waits for him. */
export const WALK_HOME_MS = 1600;
export const GET_IN_STAMINA = 8;

// --- What a bout does by chance, and what it gives or takes ---

/** How the other side picks its turn. Chances are from 0 to 1. */
export const RIVAL = {
  /** He follows a man outside instead of waiting for the count. */
  followOutside: 0.3,
  /** Turns of the count he keeps in hand when he heads back in. */
  countMargin: 6,
  throwOutsideAfterTurns: 3,
  throwOutsideHpUnder: 0.7,
  throwOutside: 0.12,
  throwFood: 0.25,
  finishDownedMan: 0.9,
  climbPastDownedMan: 0.3,
  /** Going for the weakest man: a base, plus a little for every match the player has won. */
  pickWeakest: { base: 0.2, perWin: 0.05, max: 0.75 },
  wornHpUnder: 0.45,
  pin: { hpUnder: 0.4, afterTurns: 2, base: 0.3, perWin: 0.03, max: 0.6 },
  cheatAfterTurns: 5,
  throwOverTheTop: 0.18,
  climbCage: 0.22,
  /** He always rests under this much stamina, and sometimes under this share of his own. */
  restUnderStamina: 14,
  restUnderShare: 0.3,
  restWhenTired: 0.4,
  tauntUnderMomentum: 40,
  taunt: 0.06,
  climbPost: { highFlyer: 0.4, other: 0.15 },
  /** Move choice: how hard he leans on the best move, and what he favors or avoids. */
  sharpness: { base: 0.35, perWin: 0.05 },
  ownMoveWeight: 1.5,
  holdWeight: 1.8,
  holdHpUnder: 0.4,
  repeatWeight: 0.3,
} as const;

export const DOUBLE_TEAM_PARTNER_STAMINA = 10;
export const AREA_SECOND_WIND = 10;
export const CAGE_INJURY_CHANCE = { cage_dive: 0.2, cage_slam: 0.1 } as const;
/** Stamina a landed cheap shot takes off the other man. */
export const WEAPON_STAMINA_DAMAGE = 20;
export const LOW_BLOW_STAMINA_DAMAGE = 24;
export const KNUX_STAMINA_DAMAGE = 24;
export const SPOOKY_TALK_CHANCE = 0.35;
export const GET_UP_STAMINA = 15;
export const INJURY = {
  /** No injury to the player's man before this turn. */
  safeTurns: 2,
  /** Share of his health one hit must take to hurt him. */
  hitShare: { mine: 0.3, theirs: 0.22 },
  rookieLevel: 2,
  chance: { rookie: 0.08, other: 0.16 },
  /** Coach Kowal pushes his man hard. */
  kowalExtra: 0.2,
} as const;
/** What surviving another entrant in a gauntlet gives back. */
export const ENTRANT_REWARD = { hp: 18, stamina: 22 } as const;
export const KICKOUT_STAMINA = 8;
/** A heavy strike can spin a man round. */
export const TURN_AROUND = { minPower: 1, chance: 0.4 } as const;
export const AMBUSH_CHANCE = { champion: 0.62, other: 0.28 } as const;
/** A man this spent gets some stamina back once everybody has had a go. */
export const SECOND_WIND = { atOrUnder: 12, gain: 26 } as const;
/** The menu marks a move this costly in momentum as a hot one. */
export const HOT_MOVE_MOMENTUM = 25;
