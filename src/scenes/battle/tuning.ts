// Prices, timings and painting measurements used by more than one part of a bout.

export const CLIMB_STAMINA = 14;
/** Shoving a man off the turnbuckle. Its stamina price is with the other move prices, in data/moves/library.ts. */
export const KNOCK_OFF = { chance: 0.75 } as const;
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
/** A dive off the apron onto a man on the floor: its price, its weight, and how keen each kind of rival is. */
export const APRON_DIVE = { stamina: 16, power: 1.2, rival: { flyer: 0.45, other: 0.2, heavy: 0.05 } } as const;
/** A shoulder through the ropes on the way back in: dearer than just getting in, and lighter than the dive. */
export const APRON_SHOULDER = { stamina: 14, power: 0.9, rival: 0.35 } as const;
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
  followOutside: 0.6,
  followAggressive: 0.8,
  /** The man outside is standing there waiting for him. */
  followCalledOut: 0.95,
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
  /** Going up top, by what kind of man he is, over a downed man or a standing one. */
  climbPost: {
    down: { flyer: 0.65, other: 0.35, heavy: 0.15 },
    standing: { flyer: 0.3, other: 0.12, heavy: 0.04 },
  },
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
/** When nobody has ambushed you: how often a willing friend runs in on your side. */
export const FRIEND_CHANCE = 0.2;
/** A man this spent gets some stamina back once everybody has had a go. */
export const SECOND_WIND = { atOrUnder: 12, gain: 26 } as const;
/** The menu marks a move this costly in momentum as a hot one. */
export const HOT_MOVE_MOMENTUM = 25;

// --- Damage, momentum and crowd figures ---

/** One man's move. Shares are of the number named: the target's defense, his health, the damage done. */
export const HIT = {
  floor: 8,
  defShare: 0.45,
  variance: { low: 0.94, spread: 0.12 },
  /** No hit that connects takes less than this. */
  finalFloor: 4,
  /** Styles that would shrug a move off still take this much of anything but a plain strike. */
  resistedMult: 0.25,
  /** The most a rival's style edge can multiply, by the player's average level: 1 or under, 2, higher. */
  rivalEdgeCap: { rookie: 1.45, second: 1.55, other: 2 },
  /** Rivals go easy on the first turn, and on the first exchange of a new career. */
  easyStart: { winsUnder: 3, floor: 12, hpShare: 0.26 },
} as const;
export const TAUNT_DAMAGE = 1.25;
export const HOT_CROWD_DAMAGE = 1.2;
export const GUARD_DAMAGE = 0.5;
/** Stamina a hit takes, as a share of its damage. */
export const HIT_STAMINA_SHARE = 0.18;
/** The same for a wrench on a locked hold. */
export const WRENCH_STAMINA_SHARE = 0.25;
/** A reversed grab hurts the man who tried it. */
export const REVERSAL = { floor: 4, hpShare: 0.05 } as const;
/** Moves this strong or stronger draw a shout from the ringside. */
export const BIG_HIT_POWER = 1.5;
/** How many of his last moves a man's opponent remembers. */
export const REMEMBERED_MOVES = 3;
/** Chances, from 0 to 1, that a man says something. */
export const TALK_CHANCE = { bighit: 0.55, hit: 0.2, dodge: 0.4, kickout: 0.6, hangon: 0.6 } as const;

export const DOUBLE_TEAM_HIT = {
  floor: 20,
  partnerStrikeShare: 0.72,
  mult: 1.38,
  defShare: 0.35,
  guard: 0.6,
} as const;
export const TEAM_MOVE_HIT = {
  floor: 12,
  grappleShare: 0.72,
  partnerShare: 0.42,
  defShare: 0.42,
  bonus: 1.2,
  resistedMult: 0.35,
  finalFloor: 8,
  variance: { low: 0.95, spread: 0.1 },
} as const;

/** Momentum gained outside a move's own figure. */
export const MOMENTUM_GAIN = { dodge: 8, kickout: 10, food: 10 } as const;
/** What the crowd's excitement gains. A move adds `move.base` plus `move.perPower` for each point of power. */
export const HYPE = {
  move: { base: 4, perPower: 7 },
  taunt: 18,
  food: 8,
  doubleTeam: 26,
  nearFall: 10,
  pinSave: 25,
  elimination: 14,
  runIn: 16,
  ambush: 10,
} as const;

export const AREA_POWER = { plain: 1.6, vaultOpen: 1.8 } as const;
export const VAULT_LOOT_CASH = 25;
export const LEAD_PIPE_DEF = { loss: 2, floor: 4 } as const;
export const WEAPON_POWER = { base: 1.45, perBrutality: 0.16 } as const;
export const LOW_BLOW_POWER = { plain: 1.5, viper: 2 } as const;

/** A man pulled off the cage, and a man jumped by a run-in. */
export const PULL_DOWN_DAMAGE = { floor: 8, hpShare: 0.1 } as const;
export const RUN_IN_DAMAGE = { floor: 10, hpShare: 0.12 } as const;
export const CAGE_RECOIL_FLOOR = 4;
/** Share of his health a man loses going over the top to the floor and staying in. */
export const THROWN_OUT_HP_SHARE = 0.06;

/**
 * Partners breaking up a pin, by the share of stamina they have left.
 * Yours save over `mine.over`; theirs over `theirs.over`, never more than `theirs.max` of the time.
 */
export const PIN_SAVE = {
  mine: { over: 0.45, perShare: 0.52 },
  theirs: { over: 0.3, base: 0.35, perShare: 0.5, max: 0.85 },
} as const;
/** Everybody this spent makes a pin more likely to hold. */
export const TIRED_SHARE = 0.35;
/** A man covered with more health than this is up at one. */
export const FRESH_HP_SHARE = 0.7;
/** At or under this share of stamina a man is drawn blown. */
export const BLOWN_LOOK_SHARE = 0.28;

export const NECK_INJURY = { attack: 0.75, stamina: 0.85 } as const;
export const KOWAL_STAMINA = 0.8;
export const MIN_MAX_STAMINA = 30;
/** How much chance shuffles the order of turns around speed. */
export const SPEED_JITTER = 3;
/** A crowd this hot lifts your hits. It is also as hot as a crowd gets. */
export const MAX_HYPE = 100;
/** No run-in before both sides have had a go. */
export const AMBUSH_FROM_EXCHANGE = 2;
/** What the bank alarm does: rivals hit harder, and the law wants you more, up to a limit. */
export const LOCKDOWN = { rivalAttack: 1.2, maxWanted: 5 } as const;
/** A man at the ropes breaks a hold at least this often. */
export const ROPE_HOLD_BREAK_FLOOR = 0.3;
/** How much harder a dirty manager makes it for the referee to see. */
export const REF_DISTRACTION = { viper_vance: 0.06, eddie_vane: 0.03 } as const;
