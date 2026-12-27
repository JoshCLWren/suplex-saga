// A wrestler: his kind and moves, what he is born with and what has happened to him since.
import type { WrestlerAppearance } from './appearance';
import type { RevengePact, WrestlerPromise } from './bonds';
import type { CriminalRecord } from './jail';
import type { OverworldRoomId } from './places';

export type WrestlingStyle =
  | 'Strong Style'
  | 'High Flyer'
  | 'Technician'
  | 'Submission'
  | 'Brawler'
  | 'Powerhouse'
  | 'Giant'
  | 'Hardcore'
  | 'Showman'
  | 'Dirty Heel'
  | 'Supernatural'
  | 'Jobber';

export type Archetype =
  'All-Rounder' | 'Powerhouse' | 'High-Flyer' | 'Technician' | 'Brawler' | 'Submissionist' | 'Showman' | 'Giant';

export type SpotterSpecialty = 'heavy_bag' | 'squat_rack' | 'both';

export type InjuryKind = 'sprained_wrist' | 'tweaked_back' | 'sore_shoulder' | 'bruised_ribs';

// --- Modular Procedural Character Appearance ---

export type MoveKind = 'strike' | 'grapple';

/** Moves that need a run-up: off the ropes, or off the top turnbuckle. */
export type LaunchKind = 'ropes' | 'top_rope';

export interface MoveDef {
  id: string;
  name: string;
  kind: MoveKind;
  staminaCost: number;
  power: number; // multiplier on strike or grapple stat
  description: string;
  suplexArc?: boolean;
  submission?: boolean; // hold that can make a worn-down wrestler tap out
  launch?: LaunchKind;
  crowdBonus: number;
}

export interface WrestlerTemplate {
  id: string;
  draftNumber: number; // 1..64
  name: string;
  nickname: string;
  archetype: Archetype;
  styles: WrestlingStyle[];
  role: string;
  bio: string;
  spriteKey: string;
  nativeFacing: 'right' | 'left';
  heightScale: number; // 0.82..1.26 visual ring height multiplier
  heightLabel: string; // e.g. 6'2"
  tint?: number;
  accentColor: string;
  appearance: WrestlerAppearance;
  recruitCost: number;
  spotterScore: number; // 1..10
  spotterSpecialty: SpotterSpecialty;
  baseStats: {
    maxHp: number;
    maxSta: number;
    strike: number;
    grapple: number;
    def: number;
    spd: number;
  };
  growth: {
    maxHp: number;
    maxSta: number;
    strike: number;
    grapple: number;
    def: number;
    spd: number;
  };
  moves: MoveDef[];
}

export interface WrestlerState {
  id: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  sta: number;
  maxSta: number;
  strike: number;
  grapple: number;
  def: number;
  spd: number;
  bonusStrike: number;
  bonusGrapple: number;
  bonusSta: number;
  bonusHp: number;
  wins: number;
  losses: number;
  stableId: string | null; // 'player' | rivalStable.id | null (free agent)
  popularity: number;
  faceMeter: number; // 0..100 independent Babyface meter
  heelMeter: number; // 0..100 independent Heel meter
  ruleBreakerXp: number;
  ruleBreakerLevel: number;
  injuries: InjuryKind[];
  hospitalMatches?: number; // matches he still has to miss
  neckInjury: boolean; // From dropping squat bar; carries into matches until cleared
  loyalty: number; // 0..100 stable loyalty (distinct from pairwise chemistry!)
  equippedWeaponId: string | null;
  championshipHistory: string[];
  criminalRecord: CriminalRecord;
  currentLocation: OverworldRoomId;
  rivalIds: string[];
  promises: WrestlerPromise[];
  revengePact?: RevengePact | null;
}

export interface TeamMoveDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3;
  kind: 'assist' | 'combo' | 'finisher';
  staminaCost: number;
  power: number;
  crowdBonus: number;
  description: string;
  styleTag: string;
}
