// Prices, timings and painting measurements used by more than one part of a bout.


export const CLIMB_STAMINA = 14;
export const PIN_STAMINA = 6;
export const THROW_STAMINA = 12;
export const DOUBLE_TEAM_STAMINA = 26;
export const AREA_STAMINA = 22;
export const TEAM_MOMENTUM = 25;
export const CAGE = {
  cage_slam: { move: 'Exploder Suplex', name: 'Steel Cage Slam', stamina: 24, momentum: 10, power: 1.7, recoil: 0.04, foe: 'up' },
  cage_dive: { move: 'Top Rope Splash', name: 'Cage Top Dive', stamina: 34, momentum: 30, power: 2.2, recoil: 0.08, foe: 'down' },
} as const;
// Where feet may stand on the painted canvas, and the back top rope, for each arena background PNG (2048x1024)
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
