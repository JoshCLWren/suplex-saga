// Where things happen: match venues, map rooms and backdrops.

export type VenueId = 'indie' | 'warehouse' | 'stadium' | 'streets' | 'jail' | 'bank' | 'grocery';

export type OverworldRoomId = 'dojo' | 'arena' | 'streets' | 'jail' | 'bank' | 'grocery';

/** The painted pictures a match can be fought in front of, all in `assets/backgrounds/`. */
export type ArenaKey = 'arena_indie' | 'arena_warehouse' | 'arena_stadium' | 'arena_street';
