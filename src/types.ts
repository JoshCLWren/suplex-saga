export type VenueId = 'indie' | 'warehouse' | 'stadium' | 'streets' | 'jail' | 'bank' | 'grocery';

export type OverworldRoomId = 'dojo' | 'arena' | 'streets' | 'jail' | 'bank' | 'grocery';

/** The painted pictures a match can be fought in front of, all in `assets/backgrounds/`. */
export type ArenaKey = 'arena_indie' | 'arena_warehouse' | 'arena_stadium' | 'arena_street';

export type AreaMatchType =
  | 'street_fight'
  | 'cellblock_brawl'
  | 'vault_heist'
  | 'supermarket_brawl';

export type MatchFormat = '1v1' | 'tag' | 'trios' | 'survivor' | 'handicap_1v2' | 'handicap_2v3';

export type TitleTier = 'singles' | 'tag' | 'trios';
export type TitleShotRoute = 'popularity' | 'bribe' | 'gauntlet';

export type MoveKind = 'strike' | 'grapple';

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
  | 'All-Rounder'
  | 'Powerhouse'
  | 'High-Flyer'
  | 'Technician'
  | 'Brawler'
  | 'Submissionist'
  | 'Showman'
  | 'Giant';

export type SpotterSpecialty = 'heavy_bag' | 'squat_rack' | 'both';

export type InjuryKind = 'sprained_wrist' | 'tweaked_back' | 'sore_shoulder' | 'bruised_ribs';

// --- Modular Procedural Character Appearance ---

export type BodyBuild = 'lean' | 'average' | 'heavyweight' | 'giant';

export type HairStyle =
  | 'mohawk'
  | 'mullet'
  | 'bald'
  | 'spiky'
  | 'afro'
  | 'slickback'
  | 'long'
  | 'buzz'
  | 'pompadour'
  | 'flattop'
  | 'cornrows'
  | 'manbun';

export type HeadgearStyle =
  | 'police_cap'
  | 'none'
  | 'lucha_mask'
  | 'bandana'
  | 'headband'
  | 'sunglasses'
  | 'visor'
  | 'crown';

export type EyeStyle = 'determined' | 'fierce' | 'cool' | 'wide' | 'scarred';

export type FacialHairStyle =
  | 'clean'
  | 'handlebar'
  | 'full_beard'
  | 'goatee'
  | 'stubble'
  | 'mutton_chops'
  | 'soul_patch'
  | 'horseshoe';

export type TorsoStyle =
  | 'singlet'
  | 'trunks_bare'
  | 'tights_bare'
  | 'vest'
  | 'cape'
  | 'jacket'
  | 'tattoos'
  | 'war_paint';

export type LegStyle =
  | 'trunks'
  | 'tights'
  | 'shorts'
  | 'pants'
  | 'striped_tights'
  | 'camo_pants';

export type BootStyle = 'tall_boots' | 'wrestling_shoes' | 'knee_pads' | 'shin_guards';

export type AppearancePart =
  | 'build'
  | 'hair'
  | 'hairColor'
  | 'headgear'
  | 'facialHair'
  | 'face'
  | 'skin'
  | 'gear'
  | 'trim'
  | 'legs'
  | 'boots';

export interface WrestlerAppearance {
  build: BodyBuild;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  headgear: HeadgearStyle;
  eyeStyle: EyeStyle;
  facialHair: FacialHairStyle;
  torsoStyle: TorsoStyle;
  primaryColor: string;
  secondaryColor: string;
  legStyle: LegStyle;
  bootStyle: BootStyle;
  bootColor: string;
  /** Painted face 0-7. Missing on older saves, which fall back to eyeStyle. */
  face?: number;
  /** Street clothes or a uniform, for the men who are not wrestling. Set by `dressedAsFan`/`dressedAsCop`. */
  outfit?: Outfit;
}

export type Outfit = 'fan' | 'cop' | 'banker' | 'grocer';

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

export interface RevengePact {
  targetStableId: string;
  targetStableName: string;
  targetWrestlerId: string;
  targetWrestlerName: string;
  matchesLeft: number; // Must fulfill within this many matches or they betray you!
}

export type WrestlerPromiseType =
  | 'revenge'
  | 'recover_title'
  | 'protect_teammate'
  | 'jail_escape'
  | 'win_match_type';

export interface WrestlerPromise {
  id: string;
  type: WrestlerPromiseType;
  requesterId: string;
  targetWrestlerId?: string;
  targetWrestlerName?: string;
  targetStableId?: string;
  targetStableName?: string;
  titleTier?: TitleTier;
  requiredMatchType?: 'hardcore' | 'steel_cage' | 'street_fight' | 'tag' | 'trios';
  reason: string;
  criteriaText: string;
  matchesLeft: number;
  failureConsequence: string;
}

export interface CriminalRecord {
  offenses: number;
  inJail: boolean;
  sentence: JailSentenceState | null;
  totalArrests: number;
  lastCrime?: string;
}

export interface PairRelationship {
  idA: string;
  idB: string;
  affinity: number; // -100..100 (trust / friendship vs hatred)
  chemistry: number; // 0..100 (shared ring & training synergy)
  matchesWonTogether: number;
  trainingSessionsTogether: number;
  savesAndDefenses: number;
  overworldAssists: number;
  promisesKept: number;
  betrayals: number;
  conflicts: number;
  grudgeLevel: number; // 0..100
  lastNote?: string;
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

export interface ChampionshipReignRecord {
  holderIds: string[];
  holderNames: string[];
  stableName: string;
  wonAtMatch: number;
  lostAtMatch?: number;
  defenses: number;
  venueName: string;
  howChanged: string;
}

export interface ChampionshipBelt {
  id: string;
  tier: TitleTier;
  name: string;
  division: string;
  venueId: VenueId;
  venueName: string;
  holderIds: string[];
  reignStartMatch: number;
  defenses: number;
  history: ChampionshipReignRecord[];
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

export interface RivalUnitDef {
  id: string;
  name: string;
  title: string;
  styles?: WrestlingStyle[];
  spriteKey: string;
  nativeFacing: 'right' | 'left';
  heightScale: number;
  tint?: number;
  appearance: WrestlerAppearance;
  maxHp: number;
  maxSta: number;
  strike: number;
  grapple: number;
  def: number;
  spd: number;
  signatureName: string;
  signatureIsHold?: boolean;
}

export interface RivalStable {
  id: string;
  name: string;
  rankPoints: number;
  wins: number;
  losses: number;
  memberIds: string[]; // IDs from 64-wrestler pool
  managerId?: string | null;
  accentColor: string;
  titlesHeld: TitleTier[];
}

export type AltercationKind =
  | 'brawl'
  | 'offer_money'
  | 'offer_fight'
  | 'offer_item'
  | 'offer_revenge'
  | 'offer_promise'
  | 'fan_challenge'
  | 'jail_inmate'
  | 'area_challenge';

export interface RovingAltercation {
  wrestlerId: string;
  stableId: string | null;
  kind: AltercationKind;
  roomId?: OverworldRoomId;
  areaMatchType?: AreaMatchType;
  bailCost?: number;
  isLockedStablemate?: boolean;
  canRob?: boolean;
  robCash?: number;
  arrestRisk?: number; // 0..1
  cashDemand?: number;
  itemDemand?: keyof InventoryState;
  revengeTargetStableId?: string;
  revengeTargetStableName?: string;
  revengeTargetWrestlerId?: string;
  revengeTargetWrestlerName?: string;
  promiseOffer?: Omit<WrestlerPromise, 'id' | 'requesterId'>;
}

export interface WeaponDef {
  id: string;
  name: string;
  category: 'pickup' | 'shop';
  cost: number;
  brutality: number; // 1..10 (damage & injury power)
  shockValue: number; // 1..10 (crowd hype & pop)
  maxDurability: number; // GROUND_WEAPON_USES for ground pickups, 3..6 for shop weapons
  color: number;
  accentHex: string;
  description: string;
}

export interface OwnedWeapon {
  uid: string;
  weaponId: string;
  durability: number;
  maxDurability: number;
}

export interface OverworldPostFightData {
  wrestlerId: string;
  stableId: string | null;
  roomId: OverworldRoomId;
  robCash: number;
  arrestRisk: number;
}

export interface InfightingEvent {
  fighterAId: string;
  fighterBId: string;
  isStableInfighting: boolean;
}

export interface MatchDef {
  id: string;
  venueId: VenueId;
  venueName: string;
  bgKey: ArenaKey;
  bgmKey: string;
  name: string;
  format: MatchFormat;
  formatLabel: string;
  activeSlots: number; // default active slots per side
  playerSlots?: number; // explicit player active slots (for handicap matches)
  rivalSlots?: number; // explicit rival active slots (for handicap matches)
  minPartySize: number;
  recommendedLevel: number;
  rewardCash: number;
  rewardXp: number;
  isChampionship?: boolean;
  isGauntlet?: boolean;
  /** Everybody starts in the ring. Set together with isGauntlet, which makes it over the top only. */
  isRoyal?: boolean;
  isElimination?: boolean; // every rival must be beaten; all other team matches end on one fall
  isDoubleCross?: boolean;
  isSteelCage?: boolean;
  isHardcore?: boolean;
  areaMatchType?: AreaMatchType;
  isFanChallenge?: boolean;
  isJailBreak?: boolean;
  isJailbreakRiot?: boolean;
  jailbreakTargetId?: string;
  jailbreakTargetIsStablemate?: boolean;
  turncoatId?: string;
  recruitOnWinId?: string; // Wrestler who joins your stable if you beat them in this match
  titleTier?: TitleTier;
  rivalStableId?: string;
  rivalStableName?: string;
  description: string;
  rivals: RivalUnitDef[];
}

export interface ItemDef {
  id: 'protein_shake' | 'electrolyte' | 'smelling_salts' | 'neck_brace';
  name: string;
  cost: number;
  description: string;
}

export interface InventoryState {
  protein_shake: number;
  electrolyte: number;
  smelling_salts: number;
  neck_brace: number;
}

export interface ClosetUpgradeDef {
  id: string;
  name: string;
  cost: number;
  popularityBonus: number;
  description: string;
}

export interface TeamColorSchemeDef {
  id: string;
  name: string;
  accentColor: string;
  tint: number | null; // null = individual wrestler colors
  cost: number;
}

export interface TeamOutfitDef {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  popularityBonus: number;
}

export interface ManagerDef {
  id: string;
  name: string;
  title: string;
  hireCost: number;
  accentColor: string;
  bonusText: string;
  drawbackText: string;
  /** What he says to sell himself, and what he says once he works for you. */
  pitch: string;
  hiredLine: string;
}

export type GoalRewardKind = 'stable_size' | 'salary_mult' | 'stat_boost';

export interface DualGoalOption {
  id: string;
  alignment: 'good' | 'bad';
  title: string;
  description: string;
  kind: 'win_clean' | 'train_sets' | 'break_up_fight' | 'spare_rival' | 'rob_rival' | 'use_weapon' | 'win_hardcore' | 'overworld_ko';
  target: number;
  progress: number;
  faceDelta: number;
  heelDelta: number;
  rewardKind: GoalRewardKind;
  rewardLabel: string;
}

export interface DualGoalOffer {
  good: DualGoalOption;
  bad: DualGoalOption;
  chosenAlignment: 'good' | 'bad' | null;
  completed: boolean;
}

export interface JailSentenceState {
  wrestlerId: string;
  offenseNumber: number; // 1=>3m, 2=>5m, 3=>8m, 4=>13m, 5=>21m...
  baseMinutes: number;
  reductionPct: number; // morality/babyface sentence reduction %
  remainingSeconds: number;
  totalSeconds: number;
  reason: string;
  cellmateId: string;
  cellmateAffinity: number; // -100..100
  cellmateStatus: 'neutral' | 'friend' | 'enemy';
  copStipulation: null | 'attack_inmate';
}

export interface SaveData {
  schemaVersion: number;
  draftCompleted: boolean;
  stableName: string;
  hero: WrestlerTemplate | null; // the wrestler the player created; null on saves from before that
  cash: number;
  wins: number;
  losses: number;
  trainingCount: number;
  popularity: number; // 0..100+
  morality: number; // derived net (faceMeter - heelMeter) for backward compatibility
  faceMeter: number; // 0..100 separate Babyface / Honor meter (starts neutral 0)
  heelMeter: number; // 0..100 separate Heel / Rule-Breaker heat meter (starts neutral 0)
  maxRosterSize: number; // starts at 4, upgradeable via Goals up to 6
  salaryMultiplier: number; // starts at 1.0, upgradeable via Goals
  activeGoalOffer: DualGoalOffer | null;
  goalsCompleted: number;
  playerRankPoints: number;
  champion: boolean; // true if holding any championship
  titles: Record<TitleTier, boolean>;
  titleShots: Record<TitleTier, boolean>; // unlocked via bribe or popularity
  /** How each booked shot was earned. Shots booked before this was recorded have no entry. */
  titleShotRoutes: Partial<Record<TitleTier, TitleShotRoute>>;
  battleRoyalAvailable: boolean; // randomly triggered 20-man Gauntlet event
  pendingDoubleCrossId: string | null; // low-loyalty or betrayed stablemate challenging you!
  pendingBetrayalReason: string | null; // reason for double-cross (e.g., broken revenge promise)
  protectionMatches: number; // hired security/bodyguards reducing/blocking champion ambushes
  rosterIds: string[]; // ordered: lead first, up to maxRosterSize
  dojoScoutIds: string[]; // 3 current free agents roving in the dojo
  jailedWrestlerIds: string[]; // 3-4 wrestlers locked in County Jail awaiting bail
  jailedRosterIds: string[]; // your own stablemates currently locked in County Jail
  inJail: boolean; // true when player was arrested while robbing or after a failed riot
  jailSentence: JailSentenceState | null; // active Fibonacci sentence & cellmate state
  jailOffenses: Record<string, number>; // per-wrestler offense count for Fibonacci scaling
  /** What you have already done to the guard, since the last arrest. */
  guard: { signed: boolean; insulted: boolean };
  wantedLevel: number; // 0..5 police heat / wanted stars from jailbreak riots & robbing
  currentRoom: OverworldRoomId;
  wrestlers: Record<string, WrestlerState>;
  customAppearances: Record<string, WrestlerAppearance>;
  rivalStables: RivalStable[];
  recentNews: string[];
  completedMatches: string[];
  inventory: InventoryState;
  weapons: OwnedWeapon[];
  equippedWeaponUid: string | null;
  playerPos: { x: number; y: number };
  // Closet & Team Theme
  teamColorId: string;
  teamOutfitId: string;
  unlockedColors: string[];
  unlockedOutfits: string[];
  purchasedClosetUpgrades: string[];
  // Managers
  activeManagerId: string | null;
  hiredManagerIds: string[];
  // Rule Breaker / Cheating
  ruleBreakerXp: number;
  ruleBreakerLevel: number;
  cheatCount: number;
  // Persistent World Systems (v4)
  relationships: Record<string, PairRelationship>;
  championships: Record<TitleTier, ChampionshipBelt>;
  selectedSpotterId: string | null;
  disgruntledApproachId: string | null;
  totalWorldMatches: number;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'draft' | 'playing' | 'battle' | 'gameover';
    score: number;
    lives: number;
    cash: number;
    wins: number;
    popularity: number;
    rosterCount: number;
    champion: boolean;
    activeMatchId: string | null;
    currentRoom: OverworldRoomId;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMatch?(matchId: string): void;
  goToRoom?(room: OverworldRoomId): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
