import { breakFreeChance, escapeChoice, HOLD_COST, reverseChance, wrenchDamage, type Escape } from '../systems/holds';
import { addShadow, solesY } from './shadow';
import { breathe, condition } from '../systems/breathing';
import { weaponLook, weaponScale } from '../systems/weaponArt';
import Phaser from 'phaser';
import { makeBalloon } from '../ui/balloon';
import {
  callTheFinish,
  alternateTurns,
  climbChance,
  type Condition,
  CRASH_DAMAGE,
  DOWN_CHANCES,
  type FinishRule,
  GET_UP_HP_RATIO,
  getFinishRule,
  getMatchWinner,
  hitCap,
  isNoDqMatch,
  isBrawl,
  giveUpChance,
  struggleChance,
  manForTurn,
  pinChance,
  pullDownChance,
  rateMatch,
  RIVAL_CAUGHT_CHANCE,
  rivalCheatChance,
  rivalEdge,
  ropeBreakChance,
  type Side,
  softenHit,
  tapOutChance,
  throwOutChance,
  TURNS_BEFORE_TAG,
} from '../systems/matchRules';
import { canLeaveTheRing, countLimit, nextCount } from '../systems/ringside';
import {
  CLIMB_POST_STAMINA,
  landChance,
  MAX_MOMENTUM,
  momentumGain,
  type Mover,
  escapeFromTopChance, recoverChance,
  refSeesChance,
  REST_STAMINA,
  START_MOMENTUM,
  TAUNT_MOMENTUM,
  TURN_BREATHER,
  type Victim,
  whyNot,
} from '../systems/moveRules';
import { banter, type BanterEvent } from '../data/banter';
import { COMMON_MOVES, findMove, getMove, type MoveSpec, type Stance } from '../data/moves';
import { FREE_STRIKES, MANAGERS, WEAPON_CATALOG, STAFF, WRESTLER_TEMPLATES } from '../data/roster';
import { getStyleEffectiveness } from '../data/styles';
import { sound } from '../systems/audio';
import { ensureWrestlerTexture, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { POSE } from '../systems/paperDoll';
import {
  gameState,
  type DefeatStakesSummary,
  type MatchPopularitySummary,
} from '../systems/gameState';
import { boutInjury, recordMatchInjuries } from '../systems/injuries';
import { otherMenFight, ropesTry, ROYAL, whoJoinsIn } from '../systems/battleRoyal';
import { MANAGER_PLAY, managerPlay } from '../systems/managerPlay';
import { FOOD, FOOD_HIT_CHANCE, FOOD_SPLAT, FOOD_STAMINA, pickFood, slipChance } from '../systems/food';
import { applyPinSave, getUnlockedTeamMoves } from '../systems/relationships';
import { pickCompetingAmbushCandidate, type AmbushCandidate } from '../systems/worldSimulation';
import { MoveStage, REF, ROPE_GIVE_MS } from './MoveStage';
import { Ringside } from './Ringside';
import { RoyalBrawl, walkTo } from './RoyalBrawl';
import { impactOf } from '../systems/impact';
import type { InjuryKind, InventoryState, MatchDef, MoveDef, TeamMoveDef, WrestlerAppearance, WrestlerTemplate, WrestlingStyle } from '../types';

const CLIMB_STAMINA = 14;
const PIN_STAMINA = 6;
const THROW_STAMINA = 12;
const THROW_HEAVES = 3;
const DOUBLE_TEAM_STAMINA = 26;
const AREA_STAMINA = 22;
/** Catch your breath is offered once it would give back at least this much stamina. */
const REST_MIN_GAIN = 10;
const TEAM_MOMENTUM = 25;
const CAGE = {
  cage_slam: { move: 'Exploder Suplex', name: 'Steel Cage Slam', stamina: 24, momentum: 10, power: 1.7, recoil: 0.04, foe: 'up' },
  cage_dive: { move: 'Top Rope Splash', name: 'Cage Top Dive', stamina: 34, momentum: 30, power: 2.2, recoil: 0.08, foe: 'down' },
} as const;

/** One line of the match menu. Everything a man knows is listed; what he cannot do says why. */
export interface MenuEntry {
  key: string;
  label: string;
  sub: string;
  /** Why it cannot be done now. */
  locked?: string;
  tone?: 'hot' | 'team' | 'dirty' | 'plain';
}

export interface CombatUnit {
  uid: string;
  team: 'player' | 'rival';
  templateId: string;
  name: string;
  styles: WrestlingStyle[];
  spriteKey: string;
  nativeFacing: 'right' | 'left';
  heightScale: number;
  unitScale: number;
  visibleHeight: number;
  tint?: number;
  appearance: WrestlerAppearance;
  hp: number;
  maxHp: number;
  sta: number;
  maxSta: number;
  strike: number;
  grapple: number;
  def: number;
  spd: number;
  guarding: boolean;
  tauntBuff: boolean;
  ko: boolean; // out of the match: pinned, tapped out, thrown out or disqualified
  down: boolean; // out of health and flat on the mat, but still in the match
  downChances: number; // turns the other side has had to finish him while he is down
  stance: Stance; // standing, turned around, down, or up on the top rope
  stunned: number; // turns lost since he was put down or turned around
  momentum: number; // 0..100, earned by landing moves and spent on the big ones
  lieX: number;
  lieFace: 'up' | 'down';
  holding?: string; // weapon still in his hands
  climbing: boolean; // halfway up the steel cage
  held?: boolean; // caught in a locked submission
  signatureIsHold?: boolean;
  neckInjury: boolean;
  loyalty: number;
  injury: InjuryKind | null; // Random mid-match injury locking a move
  activeSlot: number; // 0..activeSlots-1 if in-ring, -1 if KO'd or waiting Gauntlet entrant
  turnsIn: number; // turns wrestled since he was tagged in
  onApron: boolean; // waiting outside the ropes: he cannot be hit until he steps in
  moves: MoveDef[];
  signatureName?: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Image;
  /** Mat line the wrestler is over while he is out of his own spot. */
  groundY?: number;
  homeX: number;
  homeY: number;
}

export interface BattleUISnapshot {
  match: MatchDef;
  phase: 'intro' | 'player_menu' | 'animating' | 'ending' | 'victory' | 'defeat';
  exchange: number;
  activeUnitUid: string | null;
  players: CombatUnit[];
  rivals: CombatUnit[];
  crowdHype: number;
  logText: string;
  gauntletEliminations: number;
  gauntletTotal: number;
  areaMechanicStatus?: string;
  bankTurnsLeft?: number;
  unlockedTeamMove?: {
    partnerUid: string;
    partnerName: string;
    chemistry: number;
    tier: number;
    tierLabel: string;
    move: TeamMoveDef;
  } | null;
  /** Up while a match with no referee is being called. */
  finishCall?: { title: string; why: string };
  result?: {
    victory: boolean;
    isDQ?: boolean;
    finishText?: string;
    cashEarned: number;
    xpEarned: number;
    levelUps: string[];
    isChampionship: boolean;
    isGauntlet: boolean;
    eliminations?: number;
    popSummary?: MatchPopularitySummary;
    defeatStakes?: DefeatStakesSummary;
    postMatchMoment?: {
      kind: 'celebration' | 'humiliation';
      title: string;
      description: string;
      moralityDelta: number;
      popDelta: number;
    };
  };
}

// Where feet may stand on the painted canvas, and the back top rope, for each arena background PNG (2048x1024)
const APRON_DEPTH = 8;
/** Where each ring's side ropes run, as fractions of the painting, left side. */
const ROPE_RUN: Record<string, readonly [number, number]> = { arena_indie: [0, 0.152], arena_warehouse: [0.135, 0.245], arena_stadium: [0.12, 0.258] };
const ROPE_SLATS = 48;
/** Above every man in the ring, below sparks, balloons and floating words. */
const FRONT_ROPES_DEPTH = 1400;
/** In front of the waiting partners, behind the side ropes. */
const MANAGER_DEPTH = 11.5;
/** Anything handed over passes in front of the men. */
const STEP_IN_MS = 380;

// 'apron' is where partners wait on the left side, front man first. The manager stands at the near end.
// 'man' is how tall a wrestler stands in each painting, so the top rope comes up to his chest
/** How far down the screen the floor starts in a fight outside a ring. */
const AREA_FLOOR_TOP = 0.62;
/** The painting each brawl is fought in front of, and how far down it the floor starts. */
const BRAWL_ART = {
  street_fight: { key: 'arena_street', floor: 0.69 },
  cellblock_brawl: { key: 'room_jail', floor: 0.47 },
  vault_heist: { key: 'room_bank', floor: 0.4 },
  supermarket_brawl: { key: 'arena_grocery', floor: 0.72 },
} as const;
/** How long a turnbuckle fountain burns. */
const PYRO_MS = 1400;

const ARENA_RING_BOUNDS: Record<
  string,
  { matLeft: number; matRight: number; matTop: number; matBottom: number; topRopeY: number; postX: number; postTopY: number; man: number; apron: [number, number][]; manager: [number, number]; side: readonly [backX: number, backY: number, frontX: number, frontY: number] }
> = {
  arena_indie: { matLeft: 0.19, matRight: 0.81, matTop: 0.76, matBottom: 0.93, topRopeY: 0.478, postX: 0.145, postTopY: 0.45, man: 0.41, apron: [[0.055, 0.73], [0.112, 0.69]], manager: [0.05, 0.735], side: [0.15, 0.67, 0, 0.807] },
  arena_warehouse: { matLeft: 0.19, matRight: 0.81, matTop: 0.75, matBottom: 0.85, topRopeY: 0.57, postX: 0.237, postTopY: 0.555, man: 0.36, apron: [[0.155, 0.765], [0.207, 0.722]], manager: [0.103, 0.812], side: [0.237, 0.716, 0.08, 0.86] },
  arena_stadium: { matLeft: 0.19, matRight: 0.81, matTop: 0.73, matBottom: 0.86, topRopeY: 0.575, postX: 0.27, postTopY: 0.52, man: 0.35, apron: [[0.178, 0.745], [0.214, 0.718]], manager: [0.137, 0.785], side: [0.176, 0.69, 0.055, 0.88] },
};

// Layout works in the original 118px-tall wrestler; WRESTLER_SPRITE_UNIT converts to painted frames
const OPAQUE_WRESTLER_PX = 118;
/** On the ringside paintings: where the floor is, and where a man still in the ring stands behind the ropes. */
const RINGSIDE_BOUNDS = { matLeft: 0.17, matRight: 0.83, matTop: 0.77, matBottom: 0.92, mat: 0.478 } as const;
const THROW_OUT_STAMINA = 22;
const TAPS = 3;
const STAFF_NAMES: Record<string, string> = Object.fromEntries(MANAGERS.map((m) => [m.id, m.name]));
/** Long enough to cross the mat on foot: a man sent home walks, and the next turn waits for him. */
const WALK_HOME_MS = 1600;
/** How far apart, in body heights, two men can be and still start a move from where they stand. */
const CLOSE_ENOUGH = 1.6;
const GET_IN_STAMINA = 8;
const PORTRAIT_RING_ZOOM = 1.45;

// The painted rings start this far down their pictures; everything above is rafters and lights
const RING_ART_TOP = 0.36;

// How far up the cage a climber hangs, as a share of his own height
const CLIMB_HEIGHT = 0.45;

export function getInjuryLabel(injury: InjuryKind): string {
  switch (injury) {
    case 'sprained_wrist':
      return 'SPRAINED WRIST (No strikes)';
    case 'tweaked_back':
      return 'TWEAKED BACK (No throws)';
    case 'sore_shoulder':
      return 'SORE SHOULDER (No big moves)';
    case 'bruised_ribs':
      return 'BRUISED RIBS (No taunts)';
  }
}

export class BattleScene extends Phaser.Scene {
  private match!: MatchDef;
  private hasValidMatch = false;
  private lastTopHudSafeY = 112;
  private layoutEventHandler?: () => void;
  private bgImage!: Phaser.GameObjects.Image;
  private backArt?: Phaser.GameObjects.Image;
  private ringside!: Ringside;
  private brawl?: RoyalBrawl;
  private brawledFor = 0;
  private ropesImage?: Phaser.GameObjects.Image;
  private frontRopes?: Phaser.GameObjects.Image;
  private backRopes?: Phaser.GameObjects.Image;
  private nearPosts?: Phaser.GameObjects.Image;
  private cageGraphics: Phaser.GameObjects.Graphics | null = null;
  private players: CombatUnit[] = [];
  private rivals: CombatUnit[] = [];
  private turnQueue: string[] = [];
  private activeUnitUid: string | null = null;
  private phase: BattleUISnapshot['phase'] = 'intro';
  private exchange = 1;
  private turnsThisExchange = 0;
  private totalTurns = 0;
  private totalOffensiveMoves = 0;
  private crowdHype = 20;
  private logText = '';
  private ambushTriggered = false;
  /** You are out of a battle royal and the rest are still at it. */
  private watching = false;
  private cheatedInMatch = false;
  private turnArrow?: Phaser.GameObjects.Triangle;
  private fallWonBy: Side | null = null;
  private wonByDisqualification = false;
  private wonByCountout = false;
  private finishText = '';
  /** Men who are out on the floor, and how far the referee has counted. */
  private outside = new Set<string>();
  private ringCount = 0;
  private finishCall?: { title: string; why: string };
  private gauntletEliminations = 0;
  private splats: Phaser.GameObjects.Sprite[] = [];
  private bankTurnsLeft = 6;
  private bankAlarmTriggered = false;
  private resizeHandler?: () => void;
  private pinSavedIds = new Set<string>();
  /** The submission that is on, if one is. It lasts across turns until somebody ends it. */
  private hold: { by: CombatUnit; on: CombatUnit; move: MoveSpec; name: string } | null = null;
  private usedMoves = new Set<string>();
  private nearFalls = 0;
  private balloon?: Phaser.GameObjects.Container;
  private targetArrow?: Phaser.GameObjects.Triangle;
  /** Who the match menu is aimed at, so an arrow can point him out. */
  aimedAt: string | null = null;

  private recentMoves = new Map<string, string[]>();
  private stage!: MoveStage;
  private ringBox = { left: 0, right: 0, top: 0, bottom: 0 };
  /** What a brawl has lying about: where each lies, as a share of the floor. */
  private floorProps: { name: string; sprite: Phaser.GameObjects.Sprite; rx: number; ry: number }[] = [];
  /** Outside the ring there is no referee. Whoever is in charge of the place stands by instead. */
  private watcher?: Phaser.GameObjects.Sprite;
  private hpAtTurnStart = new Map<string, number>();
  private lastFall: { winner?: CombatUnit; loser: CombatUnit; kind: 'pin' | 'tap' | 'dq' | 'escape' | 'throw' | 'ko' | 'quit' | 'countout' } | null = null;

  constructor() {
    super({ key: 'BattleScene' });
  }

  init(data: { match?: MatchDef }): void {
    this.hasValidMatch = false;
    const resolved =
      data?.match ??
      gameState.pendingMatch ??
      gameState.createRandomMatchForStable(gameState.data.rivalStables[0]?.id ?? '');
    if (!resolved || resolved.rivals.length === 0) {
      gameState.screen = 'playing';
      this.scene.start('DojoScene');
      return;
    }
    this.match = resolved;
    this.hasValidMatch = true;
    this.players = [];
    this.rivals = [];
    this.turnQueue = [];
    this.activeUnitUid = null;
    this.phase = 'intro';
    this.exchange = 1;
    this.splats = [];
    this.mistAt.clear();
    this.bankTurnsLeft = 6;
    this.bankAlarmTriggered = false;
    this.turnsThisExchange = 0;
    this.recentMoves.clear();
    this.totalTurns = 0;
    this.totalOffensiveMoves = 0;
    this.crowdHype = gameState.data.activeManagerId === 'glamour_gus' ? 35 : 20;
    this.ambushTriggered = false;
    this.watching = false;
    this.cheatedInMatch = false;
    this.fallWonBy = null;
    this.wonByDisqualification = false;
    this.wonByCountout = false;
    this.finishText = '';
    this.finishCall = undefined;
    this.outside.clear();
    this.ringCount = 0;
    this.gauntletEliminations = 0;
    this.pinSavedIds.clear();
    this.lastFall = null;
    this.turnArrow = undefined;
    this.backArt = undefined;
    this.cageGraphics = null;
    gameState.activeMatchId = this.match.id;
    gameState.screen = 'battle';
  }

  /**
   * The match's own pictures. Not loaded at boot: every ring unpacked before the title screen cost a phone
   * seconds and memory for backdrops it might never show. The loader keeps them for the next match.
   */
  preload(): void {
    if (!this.hasValidMatch || !this.match) return;
    const image = (key: string, file: string) => {
      if (!this.textures.exists(key)) this.load.image(key, `assets/backgrounds/${file}.webp`);
    };
    const sheet = (key: string, size: number) => {
      if (!this.textures.exists(key)) this.load.spritesheet(key, `assets/sprites/doll/${key}.webp`, { frameWidth: size, frameHeight: size });
    };
    sheet('referee', 384);
    sheet('food', 192);
    const brawl = this.match.areaMatchType ? BRAWL_ART[this.match.areaMatchType].key : undefined;
    if (brawl?.startsWith('room_')) image(brawl, brawl);
    for (const key of [brawl, this.match.bgKey]) {
      if (!key) continue;
      const ring = key.replace('arena_', '');
      if (key === 'arena_street' || key === 'arena_grocery') image(key, key);
      else if (key.startsWith('arena_')) {
        image(key, `ring_${ring}_bare`);
        image(`ringside_${ring}`, `ringside_${ring}`);
        for (const part of ['ropes', 'back', 'posts']) image(`${key}_${part}`, `${key}_${part}`);
        if (ring !== 'indie') image(`${key}_front`, `${key}_front`);
      }
    }
    if (this.load.list.size) {
      this.add
        .text(this.scale.width / 2, this.scale.height / 2, 'Setting up the ring...', { fontFamily: 'sans-serif', fontSize: '20px', color: '#ffffff' })
        .setOrigin(0.5);
    }
  }

  create(): void {
    if (!this.hasValidMatch || !this.match) {
      return;
    }
    this.cameras.main.setBackgroundColor('#090b16');

    this.stage = new MoveStage(this);
    // A dim copy fills the screen behind the ring, so the whole ring can be shown at any shape of screen
    const artKey = this.match.areaMatchType ? BRAWL_ART[this.match.areaMatchType].key : this.match.bgKey;
    this.backArt = this.add.image(0, 0, artKey).setDepth(-1).setTint(0x6a7298);
    this.bgImage = this.add.image(0, 0, artKey).setOrigin(0.5, 0.5).setDepth(0);
    // The side ropes again, in front of the men on the apron and behind everyone in the ring
    this.ropesImage = !this.match.areaMatchType ? this.add.image(0, 0, `${this.match.bgKey}_ropes`).setDepth(APRON_DEPTH + 4) : undefined;
    // The far ropes and the near posts are their own paintings too: the ring underneath has none
    const layer = (name: string, depth: number) => (!this.match.areaMatchType ? this.add.image(0, 0, `${this.match.bgKey}_${name}`).setDepth(depth) : undefined);
    this.backRopes = layer('back', 0.5);
    this.nearPosts = layer('posts', APRON_DEPTH + 3);
    // The near ropes pass in front of everybody in the ring. The indie ring is painted from inside them.
    const front = `${this.match.bgKey}_front`;
    this.frontRopes = !this.match.areaMatchType && this.textures.exists(front) ? this.add.image(0, 0, front).setDepth(FRONT_ROPES_DEPTH) : undefined;

    this.stage.showReferee(!isBrawl(this.match));

    this.ringside = new Ringside(this);
    this.blind = null;
    this.knuxSpent.clear();
    this.knuckles.clear();
    this.brawl = this.match.isRoyal ? new RoyalBrawl(this) : undefined;
    this.brawledFor = 1;
    if (!this.match.areaMatchType) {
      const theirs = gameState.data.rivalStables.find((r) => r.id === this.match.rivalStableId)?.managerId;
      this.ringside.add('player', gameState.data.activeManagerId, MANAGER_DEPTH);
      this.ringside.add('rival', theirs, MANAGER_DEPTH);
    }

    // Build Player Stable units strictly matching the booked match format (no apron/tag bench)
    const roster = gameState.getActiveRoster();
    const playerMaxSlots = Math.max(1, this.match.playerSlots ?? this.match.activeSlots);
    const rivalMaxSlots = Math.max(1, this.match.rivalSlots ?? this.match.activeSlots);
    const matchPlayers = roster.slice(0, playerMaxSlots);
    const coachKowalPenalty = gameState.data.activeManagerId === 'coach_kowal' ? 0.8 : 1.0;

    matchPlayers.forEach((w, idx) => {
      const tpl = WRESTLER_TEMPLATES[w.id] ?? WRESTLER_TEMPLATES.rocco;
      const hasBelt = gameState.isWrestlerChampion(w.id);
      ensureWrestlerTexture(this, tpl.spriteKey, gameState.inStableGear(w.id, tpl.appearance), undefined, true, hasBelt);
      const neckPenaltyAtk = w.neckInjury ? 0.75 : 1.0;
      const neckPenaltySta = w.neckInjury ? 0.85 : 1.0;
      const maxSta = Math.max(30, Math.round(w.maxSta * neckPenaltySta * coachKowalPenalty));
      this.players.push({
        uid: `p_${w.id}`,
        team: 'player',
        templateId: w.id,
        name: tpl.name,
        styles: tpl.styles ?? ['Strong Style'],
        spriteKey: tpl.spriteKey,
        nativeFacing: 'right',
        heightScale: tpl.heightScale ?? 1.0,
        unitScale: 1.5,
        visibleHeight: 170,
        appearance: tpl.appearance,
        hp: w.maxHp,
        maxHp: w.maxHp,
        sta: maxSta,
        maxSta,
        strike: Math.round(w.strike * neckPenaltyAtk),
        grapple: Math.round(w.grapple * neckPenaltyAtk),
        def: w.def,
        spd: w.spd,
        guarding: false,
        tauntBuff: false,
        ko: false,
        down: false,
        downChances: 0,
        stance: 'up',
        stunned: 0,
        momentum: START_MOMENTUM,
        lieX: 0,
        lieFace: 'up',
        climbing: false,
        neckInjury: w.neckInjury,
        loyalty: w.loyalty,
        injury: boutInjury(w.injuries),
        activeSlot: idx,
        turnsIn: 0,
        onApron: this.usesApron() && idx > 0,
        moves: tpl.moves,
        homeX: 0,
        homeY: 0,
      });
    });

    // Build Rival units (Gauntlet keeps all 20 entrants queued; all other formats spawn exact rivalMaxSlots)
    const matchRivals = this.match.isGauntlet
      ? this.match.rivals
      : this.match.rivals.slice(0, rivalMaxSlots);
    const edge = rivalEdge(gameState.data.wins);
    matchRivals.forEach((r, idx) => {
      const tpl = WRESTLER_TEMPLATES[r.id];
      const own = r.appearance ?? tpl?.appearance ?? WRESTLER_TEMPLATES.rocco.appearance;
      // Men in street clothes or uniform wear those, whatever their stable
      const app = own.outfit ? own : gameState.inStableGear(r.id, own);
      const maxHp = this.match.isGauntlet ? r.maxHp : Math.round(r.maxHp * edge.hp);
      const texKey = r.spriteKey || `wrestler_tex_${r.id}`;
      const hasBelt = gameState.isWrestlerChampion(r.id);
      ensureWrestlerTexture(this, texKey, app, undefined, true, hasBelt);
      this.rivals.push({
        uid: `r_${r.id}_${idx}`,
        team: 'rival',
        templateId: r.id,
        name: r.name,
        styles: r.styles ?? tpl?.styles ?? ['Strong Style'],
        spriteKey: texKey,
        nativeFacing: 'right',
        heightScale: r.heightScale ?? 1.0,
        unitScale: 1.5,
        visibleHeight: 170,
        appearance: app,
        hp: maxHp,
        maxHp,
        sta: r.maxSta,
        maxSta: r.maxSta,
        strike: r.strike,
        grapple: r.grapple,
        def: r.def,
        spd: r.spd,
        guarding: false,
        tauntBuff: false,
        ko: false,
        down: false,
        downChances: 0,
        stance: 'up',
        stunned: 0,
        momentum: START_MOMENTUM,
        lieX: 0,
        lieFace: 'up',
        climbing: false,
        neckInjury: false,
        loyalty: 100,
        injury: null,
        activeSlot: idx < rivalMaxSlots ? idx : -1,
        turnsIn: 0,
        onApron: this.usesApron() && idx > 0,
        moves: tpl?.moves ?? [],
        signatureName: r.signatureName,
        signatureIsHold: r.signatureIsHold,
        homeX: 0,
        homeY: 0,
      });
    });

    this.spawnAllUnitSprites();
    this.addWatcher();
    this.layoutArena();
    this.layFloorProps();

    this.resizeHandler = () => this.layoutArena();
    this.layoutEventHandler = () => this.layoutArena();
    this.scale.on('resize', this.resizeHandler);
    this.game.events.on('battle-ui-layout', this.layoutEventHandler);
    this.events.once('shutdown', () => {
      this.brawl?.stop();
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      if (this.layoutEventHandler) {
        this.game.events.off('battle-ui-layout', this.layoutEventHandler);
      }
    });

    sound.playBgm(this.match.bgmKey as 'bgm_battle' | 'bgm_boss');
    sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
    this.firePyro();

    this.logText = this.match.isGauntlet
      ? `DING! DING! ${this.match.name.toUpperCase()}! THROW THEM OVER THE TOP ROPE!`
      : this.match.isJailbreakRiot
      ? `SIRENS BLARING!! JAILBREAK RIOT! SMASH THE GUARDS TO BUST THE CELL OPEN!`
      : `DING! DING! ${this.match.name.toUpperCase()}!`;
    for (const p of this.players) {
      if (p.injury) this.logText += ` ${p.name} is still hurt: ${getInjuryLabel(p.injury)}. A Physio Kit heals it.`;
    }
    this.emitSnapshot();

    // Long enough to read how the match is won; tapping the card starts it sooner
    this.time.delayedCall(3200, () => this.ringBell());
  }

  ringBell(): void {
    if (this.phase !== 'intro') return;
    this.phase = 'animating';
    sound.playSfx('sfx_bell');
    this.emitSnapshot();
    this.time.delayedCall(350, () => this.startTurns());
  }

  private spawnAllUnitSprites(): void {
    const createFor = (u: CombatUnit) => {
      u.shadow = addShadow(this).setDepth(5);
      u.sprite = this.add.sprite(0, 0, u.spriteKey, 0).setOrigin(0.5, 1).setDepth(25);
      this.applyUnitFacing(u);
    };
    this.players.forEach(createFor);
    this.rivals.forEach(createFor);
  }

  private layFloorProps(): void {
    this.floorProps = [];
    const area = this.match.areaMatchType;
    if (!area) return;
    const names =
      // a supermarket has food, not furniture (owner, December 26)
      area === 'supermarket_brawl' ? []
      : area === 'vault_heist' ? ['Sledgehammer']
      : area === 'cellblock_brawl' ? ['Lead Pipe']
      : ['Trash Can'];
    // against the back wall and out to the sides, clear of where either man starts (one stood on a trash can)
    const spots = [[0.1, 0.22], [0.9, 0.3], [0.5, 0.12]] as const;
    this.floorProps = names.map((name, i) => ({
      name,
      rx: spots[i][0],
      ry: spots[i][1],
      sprite: this.add.sprite(0, 0, 'weapons', weaponLook(name).cell).setDepth(6),
    }));
    if (area === 'supermarket_brawl') {
      // spilled off the shelves before anybody has thrown a thing
      for (const [cell, rx, ry] of [[0, 0.1, 0.16], [3, 0.66, 0.06], [7, 0.93, 0.3], [5, 0.4, 0.12]]) {
        this.floorProps.push({ name: `food_${cell}`, rx, ry, sprite: this.add.sprite(0, 0, 'food', cell).setDepth(6) });
      }
    }
    this.placeFloorProps();
  }

  private placeFloorProps(): void {
    const unit = (this.players[0] ?? this.rivals[0])?.visibleHeight;
    if (!unit) return;
    const box = this.ringBox;
    for (const p of this.floorProps) {
      p.sprite
        .setScale(p.name.startsWith('food_') ? (FOOD[Number(p.name.slice(5))].size * unit) / 180 : weaponScale(p.name, unit))
        .setPosition(box.left + (box.right - box.left) * p.rx, box.top + (box.bottom - box.top) * p.ry);
    }
  }

  private applyUnitFacing(u: CombatUnit): void {
    if (!u.sprite) return;
    // All modular wrestler sprites natively face RIGHT; rivals flipX to face LEFT!
    const turned = u.stance === 'back' && !u.down;
    u.sprite.setFlipX((u.team === 'rival') !== turned);
  }

  /** How high a climber hangs. Short screens have less room before his head leaves the top. */
  private climbRise(u: CombatUnit): number {
    const room = u.homeY - u.visibleHeight * 1.12 - this.lastTopHudSafeY;
    return Phaser.Math.Clamp(room, u.visibleHeight * 0.16, u.visibleHeight * CLIMB_HEIGHT);
  }

  /** Where he waits between turns: his own spot, flat inside the screen edges, or up the cage. */
  private restingSpot(u: CombatUnit): { x: number; y: number } {
    if (u.climbing) return { x: u.homeX, y: u.homeY - this.climbRise(u) };
    if (u.stance === 'top') {
      return { x: u.team === 'player' ? this.stage.ring.postLeft : this.stage.ring.postRight, y: this.stage.ring.postY };
    }
    if (u.stance !== 'down') return { x: u.homeX, y: u.homeY };
    const reach = u.visibleHeight * 0.55;
    const { left, right } = this.ringBox;
    return { x: Phaser.Math.Clamp(u.lieX || u.homeX, left + reach, Math.max(left + reach, right - reach)), y: u.homeY };
  }

  private setIdleExpression(u: CombatUnit): void {
    if (!u.sprite || u.ko) return;
    if (u.stance === 'down') {
      u.sprite.setAngle(0).setFrame(u.lieFace === 'down' ? POSE.FLAT + 1 : POSE.FLAT);
      return;
    }
    if (u.stance === 'top') {
      u.sprite.setAngle(0).setFrame(POSE.OVERHEAD);
      return;
    }
    if (u.climbing) {
      u.sprite.setAngle(0).setFrame(POSE.OVERHEAD);
      return;
    }
    // Frame 6 = exhausted (panting/sweating) when low stamina; Frame 0 = normal determined idle
    u.sprite.setAngle(0).setFrame(u.onApron ? POSE.STAND : u.sta / Math.max(1, u.maxSta) <= 0.28 ? 6 : 0);
  }

  /** Brawls are fought in front of the painting of the place, its floor where the mat would start. */
  private layoutBrawlArt(w: number, visibleH: number): void {
    const art = this.bgImage;
    if (!art || !this.match.areaMatchType) return;
    const scale = Math.max(w / art.width, visibleH / art.height);
    const height = art.height * scale;
    const floor = BRAWL_ART[this.match.areaMatchType].floor;
    const top = Phaser.Math.Clamp(visibleH * AREA_FLOOR_TOP - height * floor, visibleH - height, 0);
    art.setScale(scale).setPosition(w / 2, top + height / 2);
  }

  private addWatcher(): void {
    this.watcher = undefined;
    const area = this.match.areaMatchType;
    const inCharge =
      area === 'cellblock_brawl' ? [STAFF.officer, STAFF.captain]
      : area === 'vault_heist' ? [STAFF.banker]
      : area === 'supermarket_brawl' ? [STAFF.grocer]
      : [];
    const fighting = new Set(this.match.rivals.map((r) => r.spriteKey));
    const man = inCharge.find((m) => !fighting.has(m.spriteKey));
    if (!man) return;
    ensureWrestlerTexture(this, man.spriteKey, man.appearance, undefined, true, false);
    this.watcher = this.add.sprite(0, 0, man.spriteKey, POSE.STAND).setOrigin(0.5, 1).setFlipX(true).setDepth(1);
  }

  private layoutArena(): void {
    const w = this.scale.width;
    const h = this.scale.height;

    const isPortraitPhone = w <= 780 && h > w;
    const fallbackBottomReserve =
      h < 500
        ? Math.round(Math.max(168, h * 0.42))
        : isPortraitPhone
        ? Math.round(Math.max(305, h * 0.48))
        : Math.round(Math.max(246, h * 0.35));

    // Measure the real mounted command/status panel height so feet & pinned bodies are never covered
    let measuredBottomReserve = 0;
    if (typeof document !== 'undefined') {
      const battleBottomEl = document.querySelector<HTMLElement>('.battle-bottom');
      if (battleBottomEl) {
        const rect = battleBottomEl.getBoundingClientRect();
        if (rect.height > 40 && rect.top > 80 && rect.top < h) {
          measuredBottomReserve = Math.ceil(h - rect.top);
        }
      }
    }
    const bottomReserve = Math.min(
      Math.round(h * 0.62),
      measuredBottomReserve > 0 ? measuredBottomReserve + 6 : fallbackBottomReserve
    );
    const visibleH = Math.max(190, h - bottomReserve);

    // Measure the real top HUD height so heads never overlap the top HUD
    const fallbackTopHudSafeY = h < 500 ? 44 : isPortraitPhone ? 124 : 112;
    let measuredTopHudBottom = 0;
    if (typeof document !== 'undefined') {
      const topEl = document.querySelector<HTMLElement>('.battle-top');
      if (topEl) {
        const rect = topEl.getBoundingClientRect();
        if (rect.height > 10 && rect.bottom < visibleH - 60) {
          measuredTopHudBottom = Math.ceil(rect.bottom);
        }
      }
    }
    const topHudSafeY = Math.min(
      visibleH - 96,
      measuredTopHudBottom > 0 ? measuredTopHudBottom + 6 : fallbackTopHudSafeY
    );
    this.lastTopHudSafeY = topHudSafeY;

    this.layoutBrawlArt(w, visibleH);
    this.backArt
      ?.setVisible(!this.match.areaMatchType)
      .setPosition(w / 2, h / 2)
      .setScale(Math.max(w / 2048, h / 1024) * 1.05);

    const floorView = this.outside.size > 0;
    const inside = ARENA_RING_BOUNDS[this.match.bgKey] ?? ARENA_RING_BOUNDS.arena_indie;
    const bounds = floorView ? { ...inside, ...RINGSIDE_BOUNDS } : inside;
    if (this.bgImage && !this.match.areaMatchType) {
      const art = floorView ? this.match.bgKey.replace('arena_', 'ringside_') : this.match.bgKey;
      if (this.bgImage.texture.key !== art) this.bgImage.setTexture(art);
      for (const part of [this.backRopes, this.nearPosts, this.ropesImage, this.frontRopes]) part?.setVisible(!floorView);
    }
    this.stage.showReferee(!isBrawl(this.match) && !floorView);
    let bgLeft = 0;
    let bgTop = 0;
    let bgW = w;
    let bgH = h;

    if (this.bgImage && !this.match.areaMatchType) {
      // Fill only the space above the command panel, so the painted mat is never hidden behind it
      const artBottom = measuredBottomReserve > 0 ? h - measuredBottomReserve + 24 : visibleH;
      // Whole ring in view: full width, or less when the ropes would slide up under the health bars.
      // Upright phones have height to spare, so the ring runs off the sides to make the men bigger.
      const fill = isPortraitPhone ? PORTRAIT_RING_ZOOM : 1;
      const s = Math.min((w * fill) / this.bgImage.width, (artBottom - topHudSafeY) / (this.bgImage.height * (1 - RING_ART_TOP)));
      bgW = this.bgImage.width * s;
      bgH = this.bgImage.height * s;
      const centerY = artBottom - bgH / 2;
      this.bgImage.setScale(s).setPosition(w / 2, centerY);
      this.ropesImage?.setScale(s).setPosition(w / 2, centerY);
      this.frontRopes?.setScale(s).setPosition(w / 2, centerY);
      this.backRopes?.setScale(s).setPosition(w / 2, centerY);
      this.nearPosts?.setScale(s).setPosition(w / 2, centerY);
      bgLeft = w / 2 - bgW / 2;
      bgTop = centerY - bgH / 2;
    }

    const rawMatLeftX = this.match.areaMatchType ? w * 0.14 : bgLeft + bgW * bounds.matLeft;
    const rawMatRightX = this.match.areaMatchType ? w * 0.86 : bgLeft + bgW * bounds.matRight;
    const matLeftX = Math.max(8, rawMatLeftX);
    const matRightX = Math.min(w - 8, rawMatRightX);
    const matW = matRightX - matLeftX;
    const maxMatBottomY = visibleH - 10;
    const matBottomY = Math.min(maxMatBottomY, this.match.areaMatchType ? visibleH * 0.9 : bgTop + bgH * bounds.matBottom);
    const rawMatTopY = this.match.areaMatchType ? visibleH * AREA_FLOOR_TOP : bgTop + bgH * bounds.matTop;
    const matTopY = Math.min(matBottomY - 16, rawMatTopY);
    const topRopeScreenY = this.match.areaMatchType ? visibleH * 0.42 : bgTop + bgH * bounds.topRopeY;
    const matH = matBottomY - matTopY;
    const matMidY = (matTopY + matBottomY) * 0.5;

    // Steel Cage surround when in a Steel Cage stipulation match (from clamped values)
    if (this.match.isSteelCage) {
      if (!this.cageGraphics) {
        this.cageGraphics = this.add.graphics().setDepth(19);
      }
      const cg = this.cageGraphics;
      cg.clear();
      const cageTop = Math.max(topHudSafeY, topRopeScreenY - bgH * 0.2);
      const cageLeft = Math.max(4, matLeftX - 18);
      const cageRight = Math.min(w - 4, matRightX + 18);
      const cageBottom = Math.min(visibleH - 4, matBottomY + 6);
      const cageW = Math.max(40, cageRight - cageLeft);
      const cageH = Math.max(40, cageBottom - cageTop);

      cg.fillStyle(0x1d2536, 0.22);
      cg.fillRect(cageLeft, cageTop, cageW, cageH);
      cg.lineStyle(1, 0x9fb0cc, 0.42);
      const step = 18;
      for (let x = cageLeft; x <= cageRight; x += step) cg.lineBetween(x, cageTop, x, cageBottom);
      for (let y = cageTop; y <= cageBottom; y += step) cg.lineBetween(cageLeft, y, cageRight, y);
      cg.lineStyle(5, 0xcbd5e8, 0.92);
      cg.strokeRect(cageLeft, cageTop, cageW, cageH);
      cg.lineStyle(4, 0x7c8ca8, 0.9);
      cg.lineBetween(cageLeft + cageW * 0.5, cageTop, cageLeft + cageW * 0.5, cageBottom);
    } else if (this.cageGraphics) {
      this.cageGraphics.clear();
    }

    this.ringBox = { left: matLeftX, right: matRightX, top: matTopY, bottom: matBottomY };
    this.stage.ring = {
      ...this.ringBox,
      postLeft: bgLeft + bgW * bounds.postX,
      postRight: bgLeft + bgW * (1 - bounds.postX),
      postY: bgTop + bgH * bounds.postTopY,
      // where the painted left side rope is for a man standing at this height; the right side mirrors it
      ropeAt: this.match.areaMatchType || floorView
        ? undefined
        : (y: number) => {
            const [backX, backY, frontX, frontY] = bounds.side;
            const down = ((y - bgTop) / bgH - backY) / (frontY - backY);
            return bgLeft + bgW * Math.max(0.04, backX + (frontX - backX) * down);
          },
    };
    this.stage.view = { top: topHudSafeY, bottom: visibleH, width: w };
    this.time.delayedCall(0, () => this.placeFloorProps());

    const placeTeam = (units: CombatUnit[], isPlayer: boolean) => {
      // A man already on the mat keeps his spot, so nobody slides when his partner steps in
      const activeUnits = units
        .filter((u) => u.activeSlot >= 0 && !u.ko)
        .sort((a, b) => Number(a.onApron) - Number(b.onApron) || (this.usesApron() ? Number(a.stance === 'up') - Number(b.stance === 'up') : 0));
      const benchUnits = units.filter((u) => u.activeSlot < 0 && !u.ko);
      const inRing = activeUnits.filter((u) => !u.onApron).length;
      const count = this.usesApron() ? 1 : Math.max(1, activeUnits.length);

      activeUnits.forEach((u, activeIdx) => {
        const slot = activeIdx;
        // Short landscape phones: stand wider apart so the turn banner fits between the heads
        const inset = matW * (h < 500 ? 0.24 : 0.31);
        let xPos = isPlayer ? matLeftX + inset : matRightX - inset;
        let yPos = matMidY + matH * 0.14;

        // On short landscape phones the front men stay clear of the message box in the middle
        const short = h < 500;
        if (count === 2) {
          const across = short ? 0.08 + slot * 0.12 : 0.16 + slot * 0.16;
          xPos = isPlayer
            ? matLeftX + matW * across
            : matRightX - matW * across;
          yPos = matTopY + matH * (0.20 + slot * 0.68);
        } else if (count >= 3) {
          const across = short ? 0.04 + slot * 0.08 : 0.12 + slot * 0.12;
          xPos = isPlayer
            ? matLeftX + matW * across
            : matRightX - matW * across;
          yPos = matTopY + matH * (0.12 + slot * 0.40);
        }

        if (!u.onApron && this.usesApron() && slot > 0) {
          // In front of his fallen partner, or behind him when there is a third man
          xPos += (isPlayer ? 1 : -1) * matW * (slot === 1 ? 0.05 : -0.1);
          yPos = slot === 1 ? matBottomY : matTopY;
        }

        // Clamp vertical feet inside [matTopY, matBottomY]
        yPos = Phaser.Math.Clamp(yPos, matTopY, matBottomY);
        // seen from the floor, the man who stayed in the ring stands up on the mat behind
        const upInTheRing = floorView && !this.outside.has(u.uid);
        if (upInTheRing) yPos = bgTop + bgH * RINGSIDE_BOUNDS.mat;
        // In a battle royal nobody has a corner to go back to: he stays where the last exchange left him
        if (this.brawl && this.totalTurns > 0 && u.sprite?.visible) {
          xPos = Phaser.Math.Clamp(u.sprite.x, matLeftX, matRightX);
          yPos = Phaser.Math.Clamp(u.sprite.y, matTopY, matBottomY);
        }
        if (u.onApron) {
          const [ax, ay] = bounds.apron[Math.min(slot - inRing, bounds.apron.length - 1)] ?? bounds.apron[0];
          xPos = bgLeft + bgW * (isPlayer ? ax : 1 - ax);
          yPos = bgTop + bgH * ay;
        }

        const maxHeadroom = Math.max(60, yPos - topHudSafeY);
        const widthBudget = (matW / (count >= 3 ? 380 : count === 2 ? 330 : 290)) * OPAQUE_WRESTLER_PX;
        const paintedMan = this.match.areaMatchType ? visibleH * 0.62 : bgH * bounds.man;
        const desiredVisibleH = Math.min(maxHeadroom, Math.min(paintedMan, widthBudget) * (u.heightScale ?? 1.0));
        const unitScale = Phaser.Math.Clamp(desiredVisibleH / OPAQUE_WRESTLER_PX, 0.4, 2.8);

        // Keep full sprite width strictly on-screen (opaque torso/arms span ~72px * scale)
        const halfSpriteW = Math.ceil(36 * unitScale) + 4;
        xPos = Phaser.Math.Clamp(xPos, halfSpriteW, Math.max(halfSpriteW, w - halfSpriteW));

        // Mid-move the ring may still be re-fitted (rotating the phone). Carry everyone along with it.
        if (this.phase === 'animating' && u.sprite && u.homeY > 0) {
          u.sprite.x += xPos - u.homeX;
          u.sprite.y += yPos - u.homeY;
        }
        u.homeX = xPos;
        u.homeY = yPos;
        u.unitScale = unitScale;
        u.visibleHeight = unitScale * OPAQUE_WRESTLER_PX;

        if (u.sprite && u.shadow) {
          this.applyUnitFacing(u);
          u.sprite.setVisible(true).setAlpha(1).setScale(unitScale * WRESTLER_SPRITE_UNIT);
          // The painted apron spot is where a waiting man's soles go, not the empty foot of his picture
          if (u.onApron) u.homeY = yPos + (yPos - solesY(u.sprite, yPos));
          if (this.phase !== 'animating') {
            this.setIdleExpression(u);
            const rest = this.restingSpot(u);
            u.sprite.setPosition(rest.x, rest.y).setAngle(0);
            u.shadow.setPosition(u.homeX, solesY(u.sprite, u.homeY));
          }
          u.shadow.setVisible(!upInTheRing).setScale(unitScale * 0.55);
          u.sprite.setDepth(u.onApron ? APRON_DEPTH + activeUnits.length - slot : 25 + Math.round(u.homeY));
          u.shadow.setDepth(20 + Math.round(u.homeY));
        }
      });

      // Gauntlet men wait backstage. In a battle royal they are all in here, fighting each other.
      if (this.brawl && !isPlayer) this.placeBrawlers(benchUnits);
      else benchUnits.forEach((u) => {
        u.sprite?.setVisible(false);
        u.shadow?.setVisible(false);
      });

      units
        .filter((u) => u.ko)
        .forEach((u) => {
          u.sprite?.setVisible(false);
          u.shadow?.setVisible(false);
        });
    };

    placeTeam(this.players, true);
    placeTeam(this.rivals, false);
    const sizes = [...this.players, ...this.rivals].filter((u) => u.activeSlot >= 0 && !u.ko).map((u) => u.visibleHeight);
    if (sizes.length > 0) {
      const typical = sizes.reduce((a, b) => a + b, 0) / sizes.length;
      this.stage.layoutReferee(typical);
      this.watcher
        ?.setScale((typical / OPAQUE_WRESTLER_PX) * WRESTLER_SPRITE_UNIT)
        .setPosition(
          w * 0.9,
          // the shop's shelves come further down its picture than the other rooms' walls
          this.ringBox.top + typical * (this.match.areaMatchType === 'supermarket_brawl' ? 0.48 : 0.14)
        );
      const [mx, my] = bounds.manager;
      const edge = typical * 0.24;
      // on the ringside painting the managers stand by the barricades
      const managerY = floorView ? matTopY : bgTop + bgH * my;
      this.ringside.place('player', Math.max(edge, floorView ? matLeftX - edge : bgLeft + bgW * mx), managerY, typical);
      this.ringside.place('rival', Math.min(w - edge, floorView ? matRightX + edge : bgLeft + bgW * (1 - mx)), managerY, typical);
    }
  }

  private placeBrawlers(men: CombatUnit[]): void {
    const typical = this.players[0]?.unitScale ?? 1;
    for (const m of men) {
      m.unitScale = typical * (m.heightScale / (this.players[0]?.heightScale || 1));
      m.visibleHeight = m.unitScale * OPAQUE_WRESTLER_PX;
      m.sprite?.setScale(m.unitScale * WRESTLER_SPRITE_UNIT);
      m.shadow?.setScale(m.unitScale * 0.55);
    }
    this.brawl?.arrange(men, this.ringBox);
  }

  /** Everyone in the ring who is not in the fight whose turn it is. */
  private otherMen(): CombatUnit[] {
    return this.brawl ? this.rivals.filter((r) => !r.ko && r.activeSlot < 0) : [];
  }

  /** Between turns the others try to throw each other out. */
  private async othersFight(): Promise<void> {
    const go = otherMenFight(this.otherMen());
    if (!go || !this.brawl) return;
    const { thrower, victim, out } = go;
    this.phase = 'animating';
    this.activeUnitUid = null;
    this.brawl.release(thrower, victim);
    const middle = (this.ringBox.left + this.ringBox.right) / 2;
    await this.heaveOver(thrower, victim, out);
    if (out) this.recordFall('rival', victim, `${thrower.name} threw ${victim.name} over the top rope`, 'throw', thrower);
    if (out) this.logText = `${thrower.name} threw out ${victim.name}! ${this.rivals.filter((r) => !r.ko).length} left to beat.`;
    this.brawl.takeBack(thrower, victim);
    this.stage.focus(null);
    this.layoutArena();
    this.emitSnapshot();
    await this.wait(out ? 700 : 350);
  }

  /** Thrown out of a battle royal: the others carry on until one is left. */
  private async fightOnWithoutYou(): Promise<void> {
    this.phase = 'animating';
    this.activeUnitUid = null;
    this.turnQueue = [];
    const left = () => this.rivals.filter((r) => !r.ko);
    for (const r of left()) {
      r.activeSlot = -1;
      r.stance = 'up';
      r.down = false;
      r.climbing = false;
    }
    this.stage.focus(null);
    this.stage.refereeHome();
    this.layoutArena();
    this.logText = `You are out! ${left().length} men fight on.`;
    this.emitSnapshot();
    await this.wait(1100);
    const middle = (this.ringBox.left + this.ringBox.right) / 2;
    while (left().length > 1) {
      const { thrower, victim, out } = ropesTry(left(), ROYAL.outChance);
      this.brawl?.release(thrower, victim);
      await this.heaveOver(thrower, victim, out);
      if (out) {
        this.recordFall('rival', victim, `${thrower.name} threw ${victim.name} over the top rope`, 'throw', thrower);
        this.logText = `${thrower.name} threw out ${victim.name}! ${left().length} left.`;
      }
      this.brawl?.takeBack(thrower, victim);
      this.stage.focus(null);
      this.layoutArena();
      this.emitSnapshot();
      await this.wait(out ? 600 : 300);
    }
    // the winner stops brawling, or he would be posed over while the referee raises his arm
    this.brawl?.release(...left());
    this.phase = 'ending';
    this.firePyro();
    await this.playFinish('rival');
    await this.conclude('rival');
  }

  private getUnit(uid: string | null): CombatUnit | undefined {
    if (!uid) return undefined;
    return this.players.find((u) => u.uid === uid) ?? this.rivals.find((u) => u.uid === uid);
  }

  private startTurns(): void {
    if (this.checkBattleEnd()) return;
    if (this.brawl && this.brawledFor !== this.exchange) {
      this.brawledFor = this.exchange;
      void this.othersFight().then(() => this.startTurns());
      return;
    }

    // Random competing stable ambush once both sides have had a go (much higher rate when Champion!)
    const ambushChance = gameState.data.champion ? 0.62 : 0.28;
    if (
      !this.match.isGauntlet &&
      !this.match.isDoubleCross &&
      !this.ambushTriggered &&
      this.outside.size === 0 &&
      this.exchange >= 2 &&
      Math.random() < ambushChance
    ) {
      const inMatchIds = new Set<string>([
        ...this.players.map((p) => p.templateId),
        ...this.rivals.map((r) => r.templateId),
      ]);
      const candidate = pickCompetingAmbushCandidate(
        gameState.data.rivalStables,
        this.match.rivalStableId,
        inMatchIds,
        (id) => gameState.isWrestlerJailed(id)
      );
      this.ambushTriggered = true;
      // Only spend a protection charge or run the ambush if an eligible ambusher actually exists!
      if (candidate) {
        if (gameState.consumeProtectionCharge()) {
          // Hired Security/Bodyguards intercept and block the ambush!
          this.phase = 'animating';
          sound.playSfx('sfx_crowd_pop', { volume: 0.7 });
          this.addCrowdHype(10);
          this.logText = `SECURITY BLOCKED AMBUSH! Your hired bodyguards tossed ${candidate.stableName} out of the arena! (${gameState.data.protectionMatches} left)`;
          this.emitSnapshot();
          this.time.delayedCall(1100, () => this.startTurns());
          return;
        }
        this.triggerCompetingStableAmbush(candidate);
        return;
      }
    }

    const active = [
      ...this.players.filter((u) => !u.ko && u.activeSlot >= 0),
      ...this.rivals.filter((u) => !u.ko && u.activeSlot >= 0),
    ];
    active.sort((a, b) => b.spd - a.spd + (Math.random() - 0.5) * 3);
    const mine = active.filter((u) => u.team === 'player').map((u) => u.uid);
    const theirs = active.filter((u) => u.team === 'rival').map((u) => u.uid);
    const first = active[0]?.team ?? 'player';
    if (this.match.isGauntlet) this.turnQueue = active.map((u) => u.uid);
    else if (this.usesApron()) {
      // Which man takes the turn is settled when it comes up: he may have been tagged out by then
      const sides = alternateTurns(['side:player'], ['side:rival']);
      if (first === 'rival') sides.reverse();
      const turns = mine.length > 1 || theirs.length > 1 ? TURNS_BEFORE_TAG : 1;
      this.turnQueue = Array.from({ length: turns }, () => sides).flat();
    } else this.turnQueue = first === 'player' ? alternateTurns(mine, theirs) : alternateTurns(theirs, mine);
    this.advanceTurn();
  }

  private triggerCompetingStableAmbush(candidate: AmbushCandidate): void {
    this.phase = 'animating';
    const ambusherTpl = WRESTLER_TEMPLATES[candidate.wrestlerId];
    const activePlayers = this.players.filter((p) => !p.ko && !p.down && p.activeSlot >= 0 && !p.onApron);
    const victim = activePlayers[Math.floor(Math.random() * activePlayers.length)];

    if (!victim || !ambusherTpl) {
      this.startTurns();
      return;
    }

    sound.playSfx('sfx_bell');
    sound.playSfx('sfx_crowd_pop', { volume: 0.8 });
    this.logText = `RUN-IN! ${ambusherTpl.name} of ${candidate.stableName} is coming for ${victim.name}!`;
    this.addCrowdHype(16);
    this.emitSnapshot();
    void this.runIn(candidate, ambusherTpl, victim);
  }

  /** Runs in, says who sent him and why, lays the man out, and leaves through the ropes. */
  private async runIn(candidate: AmbushCandidate, who: WrestlerTemplate, victim: CombatUnit): Promise<void> {
    ensureWrestlerTexture(this, who.spriteKey, who.appearance);
    const h = victim.visibleHeight;
    const spr = this.add
      .sprite(this.scale.width + h, victim.homeY, who.spriteKey, POSE.WALK_1)
      .setOrigin(0.5, victim.sprite?.originY ?? 1)
      .setScale(Math.abs(victim.sprite?.scaleY ?? 1))
      .setFlipX(true)
      .setDepth(26 + Math.round(victim.homeY));
    const body = { sprite: spr, visibleHeight: h };
    await this.walk(body, victim.homeX + h * 1.15, victim.homeY, 900, true);
    spr.setFrame(POSE.IDLE);
    this.stage.focus({ x: victim.homeX + h * 0.5, y: victim.homeY - h * 0.5, spread: h * 1.2 });
    const why = this.match.titleTier || gameState.data.champion
      ? `That belt belongs to ${candidate.stableName}!`
      : `${candidate.stableName} runs this town. Remember it!`;
    await this.say(body, why, 1900);

    spr.setFrame(POSE.WIND_UP);
    await this.wait(180);
    await this.tween({ targets: spr, x: victim.homeX + h * 0.5, duration: 130 });
    spr.setFrame(POSE.CLOTHESLINE);
    const dmg = Math.max(10, Math.round(victim.maxHp * 0.12));
    victim.hp = Math.max(1, victim.hp - dmg);
    victim.climbing = false; // a hit from behind knocks him off the cage
    victim.stance = 'up';
    this.applyUnitFacing(victim);
    victim.sprite?.setPosition(victim.homeX, victim.homeY).setFrame(POSE.HURT);
    sound.playSfx('sfx_slam');
    this.cameras.main.shake(200, 0.014);
    this.spawnImpactBurst(victim.homeX, victim.homeY - h * 0.6, 0xff4757, 18);
    if (victim.sprite) this.flashDamage(victim.sprite);
    this.showFloatingText(victim.homeX, victim.homeY - h * 1.05, `-${dmg}`, '#ff4757');
    this.logText = `${who.name} blindsides ${victim.name}! That's ${candidate.stableName}'s doing!`;
    this.emitSnapshot();
    await this.wait(900);
    this.stage.focus(null);
    await this.walk(body, this.scale.width + h, victim.homeY, 800, true);
    spr.destroy();
    this.setIdleExpression(victim);
    this.startTurns();
  }

  private everyoneHasGone(): void {
    if (this.checkBattleEnd()) return;

    this.exchange += 1;
    this.turnsThisExchange = 0;

    // A spent man gets a second wind once everybody has had a go
    const secondWind: string[] = [];
    for (const u of [...this.players, ...this.rivals]) {
      if (!u.ko && u.activeSlot >= 0 && u.sta <= 12) {
        u.sta = Math.min(u.maxSta, u.sta + 26);
        this.setIdleExpression(u);
        secondWind.push(u.name);
      }
    }
    this.phase = 'animating';
    if (this.match.areaMatchType === 'vault_heist') {
      this.bankTurnsLeft = Math.max(0, this.bankTurnsLeft - 1);
      if (this.bankTurnsLeft === 0 && !this.bankAlarmTriggered) {
        this.bankAlarmTriggered = true;
        gameState.data.wantedLevel = Math.min(5, gameState.data.wantedLevel + 1);
        for (const r of this.rivals) {
          if (!r.ko) {
            r.strike = Math.round(r.strike * 1.2);
            r.grapple = Math.round(r.grapple * 1.2);
          }
        }
        this.logText = `SECURITY LOCKDOWN!! Bank alarm triggered — Rivals reinforced (+20% ATK) & +1 Wanted Heat!`;
      } else {
        this.logText = `VAULT ALARM IN ${this.bankTurnsLeft}! Finish fast for the speed bonus!`;
      }
    } else if (secondWind.length > 0) {
      this.logText = `${secondWind.join(' and ')} ${secondWind.length > 1 ? 'get' : 'gets'} a second wind!`;
    } else {
      this.startTurns();
      return;
    }
    this.emitSnapshot();
    this.time.delayedCall(700, () => this.startTurns());
  }

  private advanceTurn(): void {
    if (this.checkBattleEnd()) return;
    if (this.changeMen()) {
      this.time.delayedCall(STEP_IN_MS, () => this.advanceTurn());
      return;
    }

    while (this.turnQueue.length > 0) {
      const next = this.turnQueue.shift()!;
      const u = next.startsWith('side:') ? this.manUp(next === 'side:player' ? this.players : this.rivals) : this.getUnit(next);
      if (!u || u.ko || u.activeSlot < 0) continue;

      if (this.countThemOut()) return;
      u.guarding = false;
      this.hpAtTurnStart = new Map([...this.players, ...this.rivals].map((m) => [m.uid, m.hp]));
      this.activeUnitUid = u.uid;
      this.turnsThisExchange += 1;
      u.sta = Math.min(u.maxSta, u.sta + TURN_BREATHER);

      if (u !== this.hold?.on && u !== this.hold?.by && !this.pullsHimselfTogether(u)) {
        this.phase = 'animating';
        this.emitSnapshot();
        this.time.delayedCall(700, () => this.advanceTurn());
        return;
      }
      for (const foe of this.foesOf(u)) {
        if (foe.down) foe.downChances += 1;
      }
      const ready = u.onApron ? this.tagIn(u) : Promise.resolve();
      void ready.then(() => this.managerTurn(u)).then(() => this.takeTurn(u));
      return;
    }

    // Everyone active has acted once -> go again
    this.everyoneHasGone();
  }

  private manUp(team: CombatUnit[]): CombatUnit | undefined {
    const men = team.filter((m) => !m.ko && m.activeSlot >= 0);
    const tied = men.find((m) => m === this.hold?.on || m === this.hold?.by);
    if (tied) return tied;
    return this.getUnit(manForTurn(men.map((m) => ({ ...m, canLeave: m.stance === 'up' && !m.down && !m.climbing }))));
  }

  /** The tired man walks to his corner and slaps his partner's hand before they change places. */
  private async tagIn(fresh: CombatUnit): Promise<void> {
    const mates = fresh.team === 'player' ? this.players : this.rivals;
    const tired = mates.find((m) => m !== fresh && !m.ko && m.activeSlot >= 0 && !m.onApron);
    this.phase = 'animating';
    this.logText = tired ? `${tired.name} tags in ${fresh.name}!` : `${fresh.name} steps in!`;
    this.emitSnapshot();
    if (tired?.sprite && fresh.sprite) {
      const side = fresh.team === 'player' ? 1 : -1;
      const x = fresh.sprite.x + side * fresh.visibleHeight * 0.62;
      await this.walk(tired, x, Math.max(this.ringBox.top, fresh.homeY), 700);
      tired.sprite.setFlipX(side > 0).setFrame(POSE.TAG);
      fresh.sprite.setFrame(POSE.TAG);
      await this.wait(120);
      sound.playSfx('sfx_hit', { volume: 0.5 });
      this.spawnImpactBurst((tired.sprite.x + fresh.sprite.x) / 2, fresh.sprite.y - fresh.visibleHeight * 0.6, 0xffd447, 6);
      this.showFloatingText(x, fresh.sprite.y - fresh.visibleHeight * 1.05, 'TAG!', '#ffd447');
      await this.wait(320);
      tired.turnsIn = 0;
    }
    fresh.turnsIn = 0;
    this.changeMen(fresh);
    await this.wait(STEP_IN_MS);
    if (tired) await this.say(fresh, banter('tag'), 750);
  }

  /** A speech balloon over a man's head. Resolves when he has said it. */
  private async say(u: { sprite?: Phaser.GameObjects.Sprite; visibleHeight: number }, words: string, ms = 1100): Promise<void> {
    if (!u.sprite?.active || !u.sprite.visible) return;
    this.balloon?.destroy();
    const zoom = this.stage.zoom;
    const cam = this.cameras.main;
    const { x: sx, y: sy } = u.sprite;
    const lying = Math.abs(u.sprite.angle) > 45 || [POSE.FLAT, POSE.COVER].includes(Number(u.sprite.frame.name) as never);
    const headY = sy - u.visibleHeight * (lying ? 0.4 : 1.04);
    const made = makeBalloon(this, words, zoom, (w, h) => {
      const half = w / 2 / zoom + 4;
      const x = Phaser.Math.Clamp(sx, cam.worldView.left + half, Math.max(cam.worldView.left + half, cam.worldView.right - half));
      const y = Math.max(headY - (h / 2 + 12) / zoom, cam.worldView.top + (this.lastTopHudSafeY + h / 2) / zoom);
      return { x, y, tail: (sx - x) * zoom };
    }).setDepth(1700);
    this.balloon = made;
    await this.wait(ms);
    if (this.balloon === made) this.balloon = undefined;
    made.destroy();
  }

  /** Most moves pass without a word, so the ones that get a line stand out. */
  private async mouthOff(u: CombatUnit, event: BanterEvent, chance: number): Promise<void> {
    if (Math.random() < chance && !u.ko) await this.say(u, banter(event));
  }

  private takeTurn(u: CombatUnit): void {
    u.turnsIn += 1;
    if (u.team === 'player') {
      this.totalTurns += 1;
      this.phase = 'player_menu';
      this.logText = `${u.name.toUpperCase()}'S TURN!`;
      this.emitSnapshot();
      return;
    }
    this.phase = 'animating';
    this.emitSnapshot();
    this.time.delayedCall(360, () => this.executeRivalTurn(u));
  }

  /** Partners wait on the apron in ring matches. Cages, streets and the Gauntlet have everyone inside. */
  private usesApron(): boolean {
    return !this.match.areaMatchType && !this.match.isGauntlet && !this.match.isSteelCage;
  }

  /**
   * Brings a man in for his turn and sends his standing partners out. With nobody named, it only makes
   * sure each side has somebody in the ring. True when anyone had to move.
   */
  private changeMen(entering?: CombatUnit): boolean {
    if (!this.usesApron()) return false;
    const next = new Map<CombatUnit, boolean>();
    for (const team of [this.players, this.rivals]) {
      const men = team.filter((m) => !m.ko && m.activeSlot >= 0);
      if (entering && men.includes(entering)) {
        // A man who is down, dazed or on the turnbuckle cannot leave
        for (const m of men) next.set(m, m !== entering && (m.onApron || m.stance === 'up'));
      } else if (men.length > 0 && men.every((m) => m.onApron)) next.set(men[0], false);
    }
    const moving = [...next].filter(([m, out]) => m.onApron !== out);
    if (moving.length === 0) return false;
    const from = [...this.players, ...this.rivals].map((m) => ({ m, x: m.sprite?.x ?? 0, y: m.sprite?.y ?? 0 }));
    for (const [m, out] of moving) m.onApron = out;
    this.phase = 'animating';
    this.logText = entering ? `${entering.name} steps in!` : this.logText;
    this.layoutArena();
    for (const { m, x, y } of from) {
      if (!m.sprite || m.ko || m.activeSlot < 0) continue;
      const rest = this.restingSpot(m);
      m.sprite.setPosition(x, y);
      if (Math.hypot(rest.x - x, rest.y - y) < 2) continue;
      if (next.has(m) && m.stance === 'up') {
        void this.walk(m, rest.x, rest.y, STEP_IN_MS - 60).then(() => {
          this.applyUnitFacing(m);
          this.setIdleExpression(m);
        });
        continue;
      }
      this.tweens.add({
        targets: m.sprite,
        x: rest.x,
        y: rest.y,
        duration: STEP_IN_MS - 60,
        ease: 'Sine.easeInOut',
        onComplete: () => this.setIdleExpression(m),
      });
    }
    this.emitSnapshot();
    return true;
  }

  /** A man who is down or turned around may lose his turn. He never loses two in a row to the same fall. */
  private pullsHimselfTogether(u: CombatUnit): boolean {
    if (u.down) {
      if (u.downChances < DOWN_CHANCES) {
        this.logText = `${u.name} is still down!`;
        return false;
      }
      this.getBackUp(u);
      this.logText = `${u.name.toUpperCase()} GETS BACK TO HIS FEET!`;
      sound.playSfx('sfx_crowd_pop', { volume: 0.6 });
      return false;
    }
    if (u.stance !== 'down' && u.stance !== 'back') return true;
    // Somebody is up top over him: he sometimes moves in time, more often the fresher he is
    const beingAimedAt = u.stance === 'down' && this.foesOf(u).some((f) => f.stance === 'top');
    const stays = beingAimedAt
      ? Math.random() >= escapeFromTopChance(this.conditionOf(u))
      : u.stunned < 1 && Math.random() >= recoverChance(this.conditionOf(u));
    if (stays) {
      u.stunned += 1;
      this.logText = u.stance === 'down' ? `${u.name} can't get up yet!` : `${u.name} is dazed and facing the wrong way!`;
      return false;
    }
    this.standUp(u);
    return true;
  }

  private standUp(u: CombatUnit): void {
    u.stance = 'up';
    u.stunned = 0;
    this.applyUnitFacing(u);
    this.setIdleExpression(u);
    this.goHome(u, 200);
  }

  /** Returns how long he will take to get there. */
  private goHome(u: CombatUnit, ms: number): number {
    if (!u.sprite) return 0;
    const rest = this.restingSpot(u);
    // on his feet he walks back; lying or climbing he is only nudged into place
    if (u.stance === 'up' && !u.climbing) {
      const far = Math.hypot(rest.x - u.sprite.x, rest.y - u.sprite.y);
      if (far > u.visibleHeight * 0.25) {
        const arrived = () => {
          this.applyUnitFacing(u);
          this.setIdleExpression(u);
        };
        return walkTo(this, u, rest.x, rest.y, { maxMs: WALK_HOME_MS, arrived })?.duration ?? 0;
      }
    }
    this.tweens.add({ targets: u.sprite, x: rest.x, y: rest.y, duration: ms, ease: 'Quad.easeOut' });
    return ms;
  }

  private foesOf(u: CombatUnit): CombatUnit[] {
    return (u.team === 'player' ? this.rivals : this.players).filter((f) => !f.ko && f.activeSlot >= 0 && !f.onApron);
  }

  // --- Falls: every way a wrestler can leave the match ends up here ---

  private conditionOf(u: CombatUnit): Condition {
    return { hpRatio: u.hp / u.maxHp, staRatio: u.sta / u.maxSta, down: u.down };
  }

  /** Out of health is not a loss. He drops, and somebody still has to beat him. */
  private knockDown(target: CombatUnit): void {
    target.hp = 0;
    target.guarding = false;
    target.climbing = false;
    if (!target.down) target.downChances = 0;
    if (target.stance !== 'down') target.lieX = target.homeX;
    target.down = true;
    target.stance = 'down';
    this.setIdleExpression(target);
    sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
    this.showFloatingText(target.lieX || target.homeX, target.homeY - target.visibleHeight * 0.6, 'DOWN!', '#ffd447');
    const next = this.match.isGauntlet ? 'THROW HIM OUT!' : isBrawl(this.match) ? '' : 'COVER HIM!';
    this.logText = `${target.name.toUpperCase()} IS DOWN!${target.team === 'rival' ? ` ${next}` : ''}`;
  }

  private getBackUp(u: CombatUnit): void {
    u.down = false;
    u.downChances = 0;
    u.hp = Math.max(1, Math.round(u.maxHp * GET_UP_HP_RATIO));
    u.sta = Math.min(u.maxSta, u.sta + 15);
    this.standUp(u);
  }

  private recordFall(
    winner: Side,
    loser: CombatUnit,
    finishText: string,
    kind: 'pin' | 'tap' | 'dq' | 'throw' | 'ko' | 'quit' | 'countout',
    by?: CombatUnit
  ): void {
    if (this.hold && (this.hold.by === loser || this.hold.on === loser)) this.releaseHold();
    loser.hp = 0;
    loser.down = false;
    loser.climbing = false;
    loser.ko = true;
    loser.activeSlot = -1;
    this.finishText = finishText;
    this.lastFall = { winner: by, loser, kind };
    const lastOfHisSide = (loser.team === 'player' ? this.players : this.rivals).every((u) => u.ko);
    if (this.finishRule() === 'one_fall') this.fallWonBy = winner;
    if (this.finishRule() === 'one_fall' || lastOfHisSide) {
      this.wonByDisqualification = kind === 'dq';
      this.wonByCountout = kind === 'countout';
    }
  }

  private finishRule(): FinishRule {
    return getFinishRule(this.match);
  }

  private breakAtTheRopes(target: CombatUnit): void {
    sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
    this.showFloatingText(this.bodyX(target), target.homeY - target.visibleHeight * 0.6, 'ROPE BREAK!', '#38d9ff');
    this.logText = `ROPE BREAK! ${target.name} gets a hand on the ropes and the ref forces the break!`;
  }

  /** A hold locks on rather than finishing there, unless it is put on a man who was already beaten. */
  private holdsOn(target: CombatUnit, move: MoveSpec): boolean {
    return move.group === 'hold' && !this.match.isGauntlet && !target.down;
  }

  private releaseHold(say?: string): void {
    const hold = this.hold;
    if (!hold) return;
    this.hold = null;
    hold.on.held = false;
    this.stage.unlock();
    hold.by.stance = 'up';
    if (!hold.on.ko) this.leave(hold.on, hold.move);
    // the stage left both in the hold's last picture; nobody else puts them back (a man stayed arched after a break)
    for (const u of [hold.by, hold.on]) if (!u.ko) {
      this.setIdleExpression(u);
      this.goHome(u, 220);
    }
    if (say) this.logText = say;
  }

  private specialist(u: CombatUnit): boolean {
    return u.styles.includes('Submission');
  }

  /** He cannot take any more, or says so. */
  private submit(how: 'taps out' | 'passes out'): void {
    const { by, on, name } = this.hold!;
    // he taps while still caught in it; the hold lets go after (owner, December 26: tapping after the dismount looked wrong)
    this.stage.strain();
    this.logText = `${on.name.toUpperCase()} ${how.toUpperCase()} TO THE ${name.toUpperCase()}!!`;
    this.showFloatingText(this.bodyX(on), on.homeY - on.visibleHeight * 0.7, how.toUpperCase() + '!', '#ffd447');
    this.emitSnapshot();
    this.time.delayedCall(1300, () => {
      this.releaseHold();
      this.recordFall(by.team, on, `${by.name} made ${on.name} ${how === 'taps out' ? 'tap out' : 'pass out'} to the ${name}`, 'tap', by);
      this.emitSnapshot();
      this.time.delayedCall(500, () => this.finishTurn(by));
    });
  }

  /** The holder's turn: he wrenches it. */
  private wrench(): void {
    const { by, on, move, name } = this.hold!;
    by.sta = Math.max(0, by.sta - HOLD_COST.wrench);
    const dmg = wrenchDamage(move.rules.power, on.maxHp, this.specialist(by));
    on.hp = Math.max(0, on.hp - dmg);
    on.sta = Math.max(0, on.sta - Math.round(dmg * 0.25));
    this.stage.strain();
    sound.playSfx('sfx_hit');
    this.cameras.main.shake(120, 0.006);
    this.showFloatingText(this.bodyX(on), on.homeY - on.visibleHeight * 0.6, `-${dmg}`, '#ff6b6b');
    this.logText = `${by.name} WRENCHES the ${name}! ${dmg} DMG!`;
    this.emitSnapshot();
    this.time.delayedCall(1100, () => (on.hp <= 0 ? this.submit('passes out') : this.advanceTurn()));
  }

  private letGo(): void {
    const { by, name } = this.hold!;
    this.releaseHold(`${by.name} lets go of the ${name}.`);
    this.emitSnapshot();
    this.time.delayedCall(700, () => this.advanceTurn());
  }

  private switchHold(move: MoveSpec): void {
    const { by, on } = this.hold!;
    by.sta = Math.max(0, by.sta - HOLD_COST.switch);
    this.releaseHold();
    void this.takeTurnWith(by, on, move, { free: true });
  }

  /** The turn of the man in the hold. */
  private escape(how: Escape): void {
    const { by, on, name } = this.hold!;
    if (how === 'tap') return this.submit('taps out');
    on.sta = Math.max(0, on.sta - (how === 'ropes' ? HOLD_COST.ropes : how === 'reverse' ? HOLD_COST.reverse : HOLD_COST.breakFree));
    this.stage.strain();
    const strength = this.conditionOf(on);
    const odds =
      how === 'ropes'
        ? Math.max(0.3, ropeBreakChance(this.match, strength))
        : how === 'reverse'
          ? reverseChance(strength, on.sta + HOLD_COST.reverse, this.specialist(by))
          : breakFreeChance(strength, this.specialist(by));
    const made = Math.random() < odds;
    this.logText = `${on.name} ${how === 'ropes' ? 'claws for the ropes' : how === 'reverse' ? 'tries to turn it round' : 'fights to break free'}...`;
    this.emitSnapshot();
    this.time.delayedCall(850, () => {
      if (!made) {
        this.logText = `${by.name} HANGS ON to the ${name}!`;
        this.emitSnapshot();
        this.time.delayedCall(700, () => this.advanceTurn());
        return;
      }
      if (how === 'ropes') {
        this.breakAtTheRopes(on);
        this.releaseHold();
      } else if (how === 'break') this.releaseHold(`${on.name} BREAKS FREE of the ${name}!`);
      else {
        this.releaseHold(`${on.name} REVERSES the ${name}!`);
        on.stance = 'up';
        const counter = this.knownMoves(on).find((m) => m.group === 'hold');
        if (counter) return void this.takeTurnWith(on, by, counter, { free: true });
        by.stance = 'down';
        by.stunned = 0;
      }
      this.emitSnapshot();
      this.time.delayedCall(800, () => this.advanceTurn());
    });
  }

  /** True when this turn belongs to a hold, so nothing else is on offer. */
  private rivalHoldTurn(rival: CombatUnit): boolean {
    const hold = this.hold;
    if (!hold) return false;
    if (rival === hold.on) {
      const strength = this.conditionOf(rival);
      const tapOdds = tapOutChance({ ...strength, down: false }, { specialist: this.specialist(hold.by) });
      this.escape(escapeChoice(strength, rival.sta, { tapOdds, ropes: this.hasRopes(), roll: Math.random() }));
    } else if (rival === hold.by) {
      if (rival.sta >= HOLD_COST.wrench) this.wrench();
      else this.letGo();
    } else if (rival.team === hold.by.team) {
      // whatever he is about to do, his partner has to let go for it
      this.releaseHold();
      return false;
    } else if (rival.team === hold.on.team) {
      this.releaseHold(`${rival.name} storms in and BREAKS UP the ${hold.name}!`);
      this.emitSnapshot();
      this.time.delayedCall(800, () => this.advanceTurn());
    } else return false;
    return true;
  }

  // --- Steel cage: climbing out ---

  private executeClimb(u: CombatUnit): void {
    const foes = (u.team === 'player' ? this.rivals : this.players).filter((f) => !f.ko && f.activeSlot >= 0);
    const foe = foes.find((f) => !f.down) ?? foes[0];
    if (!foe) {
      this.advanceTurn();
      return;
    }
    const overTheTop = u.climbing;
    const success = Math.random() < climbChance(this.conditionOf(foe), overTheTop);
    u.sta = Math.max(0, u.sta - CLIMB_STAMINA);
    this.logText = overTheTop
      ? `${u.name} REACHES FOR THE TOP OF THE CAGE!`
      : `${u.name} starts climbing the steel cage!`;
    this.emitSnapshot();
    sound.playSfx('sfx_hit', { volume: 0.5 });
    u.sprite?.setFrame(POSE.OVERHEAD);
    const riseTo = u.homeY - this.climbRise(u) * (overTheTop ? 1.9 : 1);

    const settle = () => {
      if (!success) {
        u.climbing = false;
        sound.playSfx('sfx_timing_miss');
        this.showFloatingText(u.homeX, u.homeY - 115, 'SLIPPED!', '#ff7675');
        this.logText = `${u.name} loses his grip and drops back into the cage!`;
        this.emitSnapshot();
        this.finishTurn(u);
        return;
      }
      if (!overTheTop) {
        u.climbing = true;
        this.logText = `${u.name} is halfway up the cage! One more climb and he's out!`;
        this.emitSnapshot();
        this.time.delayedCall(420, () => this.advanceTurn());
        return;
      }
      u.climbing = false;
      this.fallWonBy = u.team;
      this.lastFall = { winner: u, loser: foe, kind: 'escape' };
      this.finishText = `${u.name} escaped the steel cage`;
      sound.playSfx('sfx_crowd_pop', { volume: 0.95 });
      this.showFloatingText(u.homeX, u.homeY - 125, 'ESCAPED!', '#ffd447');
      this.logText = `${u.name.toUpperCase()} IS OVER THE TOP AND OUT OF THE CAGE!!`;
      this.emitSnapshot();
      this.time.delayedCall(700, () => {
        u.sprite?.setPosition(u.homeX, u.homeY);
        this.advanceTurn();
      });
    };
    if (u.sprite) {
      this.tweens.add({ targets: u.sprite, y: riseTo, duration: 520, ease: 'Sine.easeInOut', onComplete: settle });
    } else {
      settle();
    }
  }

  /** A man on the cage has to be dragged down before anything else can be done to him. */
  private pullDownClimber(attacker: CombatUnit, target: CombatUnit): boolean {
    if (!target.climbing) return false;
    const pulled = Math.random() < pullDownChance(this.conditionOf(attacker));
    this.logText = `${attacker.name} grabs ${target.name}'s boot...`;
    this.emitSnapshot();
    const resolve = () => {
      if (!pulled) {
        this.showFloatingText(target.homeX, target.homeY - 120, 'KICKED AWAY!', '#38d9ff');
        this.logText = `${target.name} kicks ${attacker.name} away and hangs on to the cage!`;
        this.emitSnapshot();
        this.finishTurn(attacker);
        return;
      }
      target.climbing = false;
      const land = () => {
        const dmg = Math.max(8, Math.round(target.maxHp * 0.1));
        target.hp = Math.max(0, target.hp - dmg);
        sound.playSfx('sfx_slam');
        this.cameras.main.shake(200, 0.014);
        this.spawnImpactBurst(target.homeX, target.homeY - 18, 0xcbd5e8, 18);
        this.showFloatingText(target.homeX, target.homeY - 115, `-${dmg} PULLED DOWN!`, '#ff4757');
        this.logText = `${attacker.name} DRAGS ${target.name} OFF THE CAGE!`;
        if (target.hp <= 0) this.knockDown(target);
        target.stance = 'down';
        target.lieX = target.homeX;
        target.sprite?.setFrame(POSE.FLAT);
        this.emitSnapshot();
        this.time.delayedCall(320, () => {
          this.setIdleExpression(target);
          this.finishTurn(attacker);
        });
      };
      if (target.sprite) {
        this.tweens.add({ targets: target.sprite, y: target.homeY, duration: 170, ease: 'Cubic.easeIn', onComplete: land });
      } else {
        land();
      }
    };
    if (attacker.sprite) {
      attacker.sprite.setFrame(POSE.OVERHEAD);
      const dir = attacker.team === 'player' ? 1 : -1;
      this.tweens.add({
        targets: attacker.sprite,
        x: target.homeX - dir * target.visibleHeight * 0.25,
        y: target.homeY,
        duration: 240,
        onComplete: resolve,
      });
    } else {
      resolve();
    }
    return true;
  }

  // --- The menu: everything a man can do, and why he cannot do the rest ---

  private moverOf(u: CombatUnit): Mover {
    return { sta: u.sta, maxSta: u.maxSta, momentum: u.momentum, injury: u.injury, onTop: u.stance === 'top' };
  }

  private victimOf(u: CombatUnit): Victim {
    return { stance: u.stance, hpRatio: u.hp / u.maxHp, staRatio: u.sta / u.maxSta };
  }

  /** His own moves first, then the strikes of his type, then what every wrestler knows. */
  knownMoves(u: CombatUnit): MoveSpec[] {
    const names = [
      ...u.moves.map((m) => m.name),
      ...(u.signatureName ? [u.signatureName] : []),
      ...FREE_STRIKES[WRESTLER_TEMPLATES[u.templateId]?.archetype ?? 'All-Rounder'],
      ...COMMON_MOVES,
    ];
    return [...new Map(names.map((n) => getMove(n)).map((m) => [m.id, m])).values()];
  }

  private whyNotMove(u: CombatUnit, target: CombatUnit, move: MoveSpec): string | null {
    return whyNot(move, this.moverOf(u), this.victimOf(target), this.hasRopes());
  }

  private needs(u: CombatUnit, stamina: number, momentum = 0): string | undefined {
    if (u.sta < stamina) return `Needs ${stamina} stamina`;
    if (u.momentum < momentum) return `Needs ${momentum} momentum`;
    return undefined;
  }

  getMenu(targetUid: string): MenuEntry[] {
    const u = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!u || !target || this.phase !== 'player_menu') return [];
    const price = (stamina: number, momentum = 0) => (momentum > 0 ? `${stamina} stamina + ${momentum} momentum` : `${stamina} stamina`);
    const onTop = u.stance === 'top' ? 'Climb down first' : undefined;
    const upTop = onTop ?? (target.stance === 'top' ? 'He is on the top rope' : undefined);
    const mustBeDown = onTop ?? (target.stance === 'down' ? undefined : 'He must be down');
    const list: MenuEntry[] = [];
    const add = (key: string, label: string, sub: string, locked?: string | null, tone: MenuEntry['tone'] = 'plain') =>
      list.push({ key, label, sub, locked: locked ?? undefined, tone });

    const hold = this.hold;
    if (hold && u === hold.on) {
      add('escape:break', 'BREAK FREE', price(HOLD_COST.breakFree), null, 'hot');
      add('escape:reverse', 'Reverse it', price(HOLD_COST.reverse), this.needs(u, HOLD_COST.reverse), 'hot');
      if (this.hasRopes()) add('escape:ropes', 'Reach for the ropes', price(HOLD_COST.ropes), null, 'hot');
      add('escape:tap', 'TAP OUT', 'Lose the fall, save your neck', null, 'dirty');
      return list;
    }
    if (hold && u === hold.by) {
      add('wrench', `WRENCH THE ${hold.name.toUpperCase()}`, price(HOLD_COST.wrench), this.needs(u, HOLD_COST.wrench), 'hot');
      for (const m of this.knownMoves(u)) {
        if (m.group === 'hold' && m.id !== hold.move.id) add(`switch:${m.id}`, `Switch to ${m.name}`, price(HOLD_COST.switch), this.needs(u, HOLD_COST.switch));
      }
      add('letgo', 'Let go', 'Free');
      return list;
    }
    if (hold && u.team === hold.on.team) add('breakup', 'BREAK UP THE HOLD', `Save ${hold.on.name}`, null, 'team');

    // one man in and one out: all either can do is close the gap, or wait
    if (this.outside.has(u.uid) !== this.outside.has(target.uid)) {
      if (this.outside.has(u.uid)) add('get_in', 'GET BACK IN THE RING', price(GET_IN_STAMINA), this.needs(u, 0), 'hot');
      else add('go_out', 'Go out after him', price(GET_IN_STAMINA), onTop, 'hot');
      add('rest', 'Catch your breath', `+${REST_STAMINA} stamina, take half damage`, this.restIsPointless(u));
      add('taunt', 'Play to the crowd', `+${TAUNT_MOMENTUM} momentum, next hit harder`, u.injury === 'bruised_ribs' ? 'You are hurt' : null);
      return list;
    }
    const onTheFloor = this.outside.has(u.uid);

    if (target.climbing) add('pull', 'DRAG HIM DOWN', 'Off the cage', onTop, 'hot');
    else {
      if (this.match.isGauntlet) add('throw', 'THROW HIM OUT', price(THROW_STAMINA), upTop ?? this.needs(u, THROW_STAMINA), 'hot');
      // where nobody counts them out, falls count anywhere
      else if (!isBrawl(this.match) && (!onTheFloor || countLimit(this.match) === null)) add('pin', 'PIN HIM', price(PIN_STAMINA), mustBeDown ?? this.needs(u, PIN_STAMINA), 'hot');
      if (onTheFloor) add('get_in', 'Get back in the ring', price(GET_IN_STAMINA), undefined, 'hot');
      else if (this.canGoOutside()) {
        add('out_throw', 'Throw him out of the ring', price(THROW_OUT_STAMINA), upTop ?? this.needs(u, THROW_OUT_STAMINA), 'hot');
      }
      for (const m of this.knownMoves(u)) {
        add(`move:${m.id}`, m.name, price(m.rules.stamina, m.rules.momentum), this.whyNotMove(u, target, m), m.rules.momentum >= 25 ? 'hot' : 'plain');
      }
      const team = this.getBestUnlockedTeamMoveForUnit(u);
      if (team) {
        add('team', team.move.name, `${price(team.move.staminaCost, TEAM_MOMENTUM)} with ${team.partnerName}`, upTop ?? this.needs(u, team.move.staminaCost, TEAM_MOMENTUM), 'team');
      }
      for (const p of this.partnersOf(u)) {
        add(`double:${p.uid}`, `Double team with ${p.name}`, price(DOUBLE_TEAM_STAMINA), upTop ?? this.needs(u, DOUBLE_TEAM_STAMINA), 'team');
      }
      if (this.match.isSteelCage) {
        for (const kind of ['cage_slam', 'cage_dive'] as const) {
          const c = CAGE[kind];
          const wrong = c.foe === 'down' ? mustBeDown : upTop ?? (target.stance === 'down' ? 'He must be standing' : undefined);
          add(kind, c.name, `${price(c.stamina, c.momentum)}, hurts you too`, wrong ?? this.needs(u, c.stamina, c.momentum), 'hot');
        }
      }
      if (this.match.areaMatchType === 'supermarket_brawl') {
        add('food', 'Throw food off the shelf', price(FOOD_STAMINA), upTop ?? this.needs(u, FOOD_STAMINA), 'hot');
      }
      if (this.match.areaMatchType && this.match.areaMatchType !== 'supermarket_brawl') add('area', 'Use the surroundings', price(AREA_STAMINA), upTop ?? this.needs(u, AREA_STAMINA), 'hot');
      const legal = this.isWeaponLegalInMatch();
      for (const w of gameState.data.weapons) {
        const def = WEAPON_CATALOG[w.weaponId];
        if (!def || w.durability <= 0) continue;
        const m = getMove(def.name);
        add(`weapon:${w.uid}`, `Hit him: ${def.name}`, `${price(m.rules.stamina)}${legal ? '' : ', illegal'}`, this.whyNotMove(u, target, m), legal ? 'plain' : 'dirty');
      }
      add('cheat_strike', 'Low blow', legal ? 'No rules here' : 'Illegal: the ref may see', this.whyNotMove(u, target, getMove('Low Blow')), 'dirty');
      if (!this.match.isGauntlet && !onTheFloor) {
        add('cheat_pin', 'Pin with feet on the ropes', 'Illegal: the ref may see', this.hasRopes() ? mustBeDown ?? this.needs(u, PIN_STAMINA) : 'No ropes here', 'dirty');
      }
    }
    if (this.hasRopes() && !u.climbing) {
      if (u.stance === 'top') add('down', 'Climb back down', 'Free');
      else {
        // No use climbing when nothing he does up there works on the man as he is now
        const canLand = this.knownMoves(u).some((m) => m.group === 'diving' && m.rules.foe.includes(target.stance));
        add('post', 'Climb the turnbuckle', `${price(CLIMB_POST_STAMINA)}, then dive`, canLand ? this.needs(u, CLIMB_POST_STAMINA) : 'Knock him down first');
      }
    }
    if (this.match.isSteelCage) {
      add('cage', u.climbing ? 'GO OVER THE TOP' : 'Climb the cage', price(CLIMB_STAMINA), onTop ?? this.needs(u, CLIMB_STAMINA), 'hot');
    }
    add('rest', 'Catch your breath', `+${REST_STAMINA} stamina, take half damage`, this.restIsPointless(u));
    add('taunt', 'Play to the crowd', `+${TAUNT_MOMENTUM} momentum, next hit harder`, u.injury === 'bruised_ribs' ? 'You are hurt' : null);
    if (this.knuckles.has(u.team)) {
      add('knux', 'Brass knuckles', this.blind === u.team ? 'The ref is not looking!' : isNoDqMatch(this.match) ? 'No rules here' : 'Illegal: the ref may see', this.whyNotKnux(u, target), 'dirty');
      list.unshift(list.pop()!); // just handed to him: it goes where he will see it
    }
    if (this.canFleeMatch()) add('flee', 'Run away', 'Ends the fight');
    // Stay on the list with a reason: the pin, his own moves, and anything only short of stamina or momentum.
    // The rest would bury them, so it waits until the situation calls for it.
    const own = new Set(u.moves.map((m) => `move:${findMove(m.name)?.id}`));
    const worthShowing = (e: MenuEntry) =>
      own.has(e.key) || e.key === 'pin' || e.key === 'throw' || e.tone === 'team' || /^Needs \d/.test(e.locked ?? '');
    return [...list.filter((e) => !e.locked), ...list.filter((e) => e.locked && worthShowing(e))];
  }

  /** The one way the player acts. Anything the menu shows as locked is refused here too. */
  doMenu(key: string, targetUid: string): void {
    const entry = this.getMenu(targetUid).find((e) => e.key === key);
    const u = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!entry || entry.locked || !u || !target) return;
    const [kind, id] = [key.split(':')[0], key.slice(key.indexOf(':') + 1)];

    if (kind === 'down') {
      this.standUp(u);
      this.emitSnapshot();
      return;
    }
    this.phase = 'animating';
    // a partner stepping in on the man in his side's hold ends it
    if (this.hold && u !== this.hold.by && u.team === this.hold.by.team && !['rest', 'taunt', 'post'].includes(kind)) this.releaseHold();
    if (kind === 'escape') return this.escape(id as Escape);
    if (kind === 'wrench') return this.wrench();
    if (kind === 'letgo') return this.letGo();
    if (kind === 'switch') return this.switchHold(getMove(id));
    if (kind === 'breakup') {
      this.releaseHold(`${u.name} BREAKS UP the hold!`);
      this.emitSnapshot();
      this.time.delayedCall(800, () => this.advanceTurn());
      return;
    }
    if (kind === 'flee') return this.flee(u);
    if (kind === 'rest') return this.rest(u);
    if (kind === 'taunt') return this.taunt(u);
    if (kind === 'post') return this.climbPost(u);
    if (kind === 'get_in') return this.getInTheRing(u);
    if (kind === 'go_out') return this.goOutAfter(u);
    if (kind === 'out_throw') return void this.throwOutside(u, target);

    this.totalOffensiveMoves += 1;
    if (kind === 'cage') return this.executeClimb(u);
    if (kind === 'pull') {
      this.pullDownClimber(u, target);
      return;
    }
    if (kind === 'throw') return void this.executeThrowOut(u, target);
    if (kind === 'pin') return void this.executePin(u, target);
    if (kind === 'cheat_pin') return void this.executePin(u, target, { feetOnRopes: true });
    if (kind === 'move') return void this.takeTurnWith(u, target, getMove(id));
    if (kind === 'weapon') return void this.swingWeapon(u, target, id);
    if (kind === 'cheat_strike') return void this.lowBlow(u, target);
    if (kind === 'knux') return void this.brassKnuckles(u, target);
    if (kind === 'cage_slam' || kind === 'cage_dive') return void this.cageMove(u, target, kind);
    if (kind === 'area') return void this.areaMove(u, target);
    if (kind === 'food') return void this.throwFood(u, target);
    if (kind === 'double') {
      const partner = this.getUnit(id);
      if (!partner) return this.finishTurn(u);
      u.sta -= DOUBLE_TEAM_STAMINA;
      partner.sta = Math.max(0, partner.sta - 10);
      return this.executeTandemAttack(u, partner, target);
    }
    if (kind === 'team') {
      const best = this.getBestUnlockedTeamMoveForUnit(u);
      const partner = this.getUnit(best?.partnerUid ?? null);
      if (!best || !partner) return this.finishTurn(u);
      u.sta -= best.move.staminaCost;
      u.momentum -= TEAM_MOMENTUM;
      if (best.move.kind === 'assist') u.guarding = partner.guarding = true;
      this.executeTeamMoveAnimation(u, partner, target, best.move);
    }
  }

  private canGoOutside(): boolean {
    return canLeaveTheRing(this.match, this.players.length, this.rivals.length);
  }

  /** Changes who is out on the floor. Anybody going through the ropes starts the count again. */
  private putOutside(u: CombatUnit, out: boolean): void {
    if (out) this.outside.add(u.uid);
    else this.outside.delete(u.uid);
    this.ringCount = 0;
    this.cameras.main.flash(220, 9, 11, 22);
    this.layoutArena();
    for (const m of [...this.players, ...this.rivals]) {
      if (m.ko || m.activeSlot < 0 || !m.sprite) continue;
      this.tweens.killTweensOf(m.sprite);
      const rest = this.restingSpot(m);
      m.sprite.setPosition(rest.x, rest.y).setAngle(0);
      m.shadow?.setPosition(rest.x, solesY(m.sprite, m.homeY));
      this.applyUnitFacing(m);
      this.setIdleExpression(m);
    }
  }

  private async throwOutside(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    attacker.sta -= THROW_OUT_STAMINA;
    this.phase = 'animating';
    const thrown = Math.random() < throwOutChance(this.conditionOf(target));
    // drag him to the ropes and heave: over he goes, or he hangs on and climbs back
    await this.heaveOver(attacker, target, thrown);
    this.stage.focus(null);
    if (!thrown) {
      // they stay by the ropes where they fought, not back across the ring
      this.stayPut(attacker, target);
      return this.finishTurn(attacker);
    }
    sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
    this.logText = `${attacker.name.toUpperCase()} DUMPS ${target.name.toUpperCase()} OUT TO THE FLOOR!`;
    target.stance = 'down';
    target.stunned = 0;
    target.lieX = target.sprite?.x ?? 0;
    attacker.homeX = attacker.sprite?.x ?? attacker.homeX;
    target.lieFace = 'up';
    target.hp = Math.max(1, target.hp - Math.round(target.maxHp * 0.06));
    await this.wait(500);
    this.putOutside(target, true);
    this.emitSnapshot();
    await this.wait(900);
    this.finishTurn(attacker);
  }

  private goOutAfter(u: CombatUnit): void {
    u.sta = Math.max(0, u.sta - GET_IN_STAMINA);
    this.logText = `${u.name} goes out after him!`;
    this.putOutside(u, true);
    this.emitSnapshot();
    this.time.delayedCall(700, () => this.finishTurn(u));
  }

  private getInTheRing(u: CombatUnit): void {
    u.sta = Math.max(0, u.sta - GET_IN_STAMINA);
    this.logText = `${u.name} slides back into the ring!`;
    this.putOutside(u, false);
    this.emitSnapshot();
    this.time.delayedCall(700, () => this.finishTurn(u));
  }

  /** The referee counts whoever is outside, once a turn. True if that settled the match. */
  private countThemOut(): boolean {
    const limit = countLimit(this.match);
    if (this.outside.size === 0 || limit === null) return false;
    const { count, out } = nextCount(this.ringCount, limit);
    this.ringCount = count;
    const men = [...this.players, ...this.rivals].filter((m) => this.outside.has(m.uid));
    this.showFloatingText(this.scale.width / 2, this.lastTopHudSafeY + 60, `${count}!`, out ? '#ff6b6b' : '#ffd447');
    if (!out) return false;
    // both still out there is nobody's win, and a challenger who has not won has lost
    const gone = men.find((m) => m.team === 'player') ?? men[0];
    this.recordFall(gone.team === 'player' ? 'rival' : 'player', gone, men.length > 1 ? 'Both men were counted out' : `${gone.name} was counted out`, 'countout');
    this.logText = `${count}! ${gone.name.toUpperCase()} IS COUNTED OUT!`;
    return this.checkBattleEnd();
  }

  private partnersOf(u: CombatUnit): CombatUnit[] {
    return this.players.filter((p) => p.uid !== u.uid && !p.ko && p.stance === 'up' && !p.climbing && p.activeSlot >= 0);
  }

  /** The side ropes on his side bow out where he hits them and spring back. */
  private giveRopes(x: number): void {
    const ropes = this.ropesImage;
    const run = ROPE_RUN[this.match.bgKey];
    if (!ropes?.visible || !run) return;
    const left = x < ropes.x;
    const { width, height } = ropes;
    // the stretch between post and pad on his side; every ring is painted symmetrically
    const from = (left ? run[0] : 1 - run[1]) * width;
    const span = (run[1] - run[0]) * width;
    const copy = (cropX: number, cropW: number) =>
      this.add.image(ropes.x, ropes.y, ropes.texture.key).setScale(ropes.scaleX, ropes.scaleY).setDepth(ropes.depth).setCrop(cropX, 0, cropW, height);
    const still = [copy(0, from), copy(from + span, width - from - span)];
    const reach = (this.stage.ring.right - this.stage.ring.left) * 0.045 * (left ? -1 : 1);
    // each slat overlaps its neighbours by as far as they can part, or the rope breaks into dashes
    const lap = (Math.abs(reach / ropes.scaleX) * Math.PI) / ROPE_SLATS + 1;
    const slats = Array.from({ length: ROPE_SLATS }, (_, i) => copy(from + (i * span) / ROPE_SLATS - lap, span / ROPE_SLATS + lap * 2));
    ropes.setVisible(false);
    sound.playSfx('sfx_hit');
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ROPE_GIVE_MS * 2,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        // out, back past straight, and again smaller each time
        const swing = Math.sin(t * Math.PI * 3) * (1 - t);
        slats.forEach((slat, i) => (slat.x = ropes.x + reach * swing * Math.sin((Math.PI * (i + 0.5)) / ROPE_SLATS)));
      },
      onComplete: () => {
        [...still, ...slats].forEach((part) => part.destroy());
        ropes.setVisible(this.outside.size === 0);
      },
    });
  }

  hasRopes(): boolean {
    return !this.match.areaMatchType && this.outside.size === 0;
  }

  isWeaponLegalInMatch(): boolean {
    return isNoDqMatch(this.match);
  }

  private bodyX(u: CombatUnit): number {
    return u.sprite?.x ?? u.homeX;
  }

  // --- Doing a move ---

  private gainMomentum(u: CombatUnit, n: number): void {
    u.momentum = Phaser.Math.Clamp(u.momentum + n, 0, MAX_MOMENTUM);
  }

  private async takeTurnWith(attacker: CombatUnit, target: CombatUnit, move: MoveSpec, opts: { free?: boolean } = {}): Promise<void> {
    if (this.pullDownClimber(attacker, target)) return;
    const landed = await this.performMove(attacker, target, move, opts);
    // A roll-up is a pin: the count starts the moment he is folded over
    if (landed && move.id === 'roll_up' && !this.match.isGauntlet) {
      await this.executePin(attacker, target, { rolledUp: true });
      return;
    }
    this.finishTurn(attacker);
  }

  private hitDamage(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveSpec,
    power: number,
    extra: boolean
  ): { dmg: number; label?: string; color: string } {
    const striking = move.group === 'strike' || move.group === 'ground' || move.group === 'weapon';
    let dmg = Math.max(8, (striking ? attacker.strike : attacker.grapple) * power - target.def * 0.45);
    if (attacker.tauntBuff) {
      dmg *= 1.25;
      attacker.tauntBuff = false;
    }
    if (attacker.team === 'player' && this.crowdHype >= 100) dmg *= 1.2;
    if (target.guarding) dmg *= 0.5;

    const eff = getStyleEffectiveness(attacker.styles, target.styles);
    // Only plain strikes can be shrugged off completely, so no match can get stuck
    let mult = eff.multiplier === 0 && (extra || !striking) ? 0.25 : eff.multiplier;
    const wins = gameState.data.wins;
    if (attacker.team === 'rival') {
      dmg *= rivalEdge(wins).damage;
      const level = gameState.getAverageLevel();
      mult = Math.min(mult, level <= 1 ? 1.45 : level === 2 ? 1.55 : 2);
    }
    if (mult === 0) return { dmg: 0, label: eff.label, color: eff.color };
    let final = Math.max(4, softenHit(Math.round(dmg * mult * (0.94 + Math.random() * 0.12)), target.maxHp, hitCap(power)));
    if (attacker.team === 'rival' && (this.totalTurns === 0 || (wins < 3 && this.exchange === 1))) {
      final = Math.min(final, Math.max(12, Math.round(target.maxHp * 0.26)));
    }
    return { dmg: final, label: eff.label, color: eff.color };
  }

  /** Pays for a move, plays it, and leaves both men where it leaves them. True when it landed. */
  /** Men left standing far apart: he walks up to him before the move, rather than sliding into it. */
  private async closeIn(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    const a = attacker.sprite;
    const t = target.sprite;
    if (!a || !t || attacker.stance !== 'up') return;
    const reach = target.visibleHeight * CLOSE_ENOUGH;
    if (Math.abs(t.x - a.x) <= reach && Math.abs(t.y - a.y) <= reach / 2) return;
    const x = t.x + (a.x < t.x ? -1 : 1) * target.visibleHeight * 0.9;
    await this.walk(attacker, x, target.homeY, WALK_HOME_MS);
    this.applyUnitFacing(attacker);
    attacker.homeX = x;
    attacker.homeY = target.homeY;
  }

  private async performMove(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveSpec,
    opts: { name?: string; power?: number; weapon?: string; free?: boolean; special?: boolean } = {}
  ): Promise<boolean> {
    const name = opts.name ?? move.name;
    const power = opts.power ?? move.rules.power;
    const recent = this.recentMoves.get(attacker.uid) ?? [];
    const repeats = recent.filter((id) => id === move.id).length;
    this.recentMoves.set(attacker.uid, [...recent, move.id].slice(-3));
    // a supermarket floor covered in food takes a man's feet out from under him
    const slips = this.match.areaMatchType === 'supermarket_brawl' && attacker.stance === 'up' && Math.random() < slipChance(this.foodOnFloor());
    const lands = !slips && Math.random() < landChance(move, attacker, this.victimOf(target), repeats);
    if (!opts.free) {
      attacker.sta = Math.max(0, attacker.sta - move.rules.stamina);
      attacker.momentum = Math.max(0, attacker.momentum - move.rules.momentum);
    }
    const wasTop = attacker.stance === 'top';
    this.logText = `${attacker.name}: ${name.toUpperCase()}!`;
    this.emitSnapshot();
    await this.closeIn(attacker, target);

    if (!lands) {
      await this.missMove(attacker, target, move, name, repeats > 0, opts.weapon);
      if (slips) {
        this.logText = `${attacker.name} SLIPS on the food and blows the ${name}!`;
        this.emitSnapshot();
      }
      if (wasTop && attacker.stance === 'top') attacker.stance = 'up';
      return false;
    }

    const { dmg, label, color } = this.hitDamage(attacker, target, move, power, Boolean(opts.special || opts.weapon));
    const locks = this.holdsOn(target, move);
    const beaten = move.group === 'hold' && !this.match.isGauntlet && target.down;
    // anything that lands on either of them tears the old hold loose
    if (this.hold && (locks || [this.hold.by, this.hold.on].some((u) => u === target || u === attacker))) this.releaseHold();
    if (move.group === 'hold') void this.stage.refereeTo(
      target.homeX + (target.homeX > (this.ringBox.left + this.ringBox.right) / 2 ? -1 : 1) * target.visibleHeight * 1.15, target.homeY - target.visibleHeight * 0.12, REF.CROUCH, 320, target.homeX <= (this.ringBox.left + this.ringBox.right) / 2
    );
    let paid = false;
    const pay = (x: number, y: number) => {
      if (paid) return;
      paid = true;
      // a hold never finishes him on the way in: he gets his turn to do something about it
      target.hp = Math.max(locks ? 1 : 0, target.hp - dmg);
      target.sta = Math.max(0, target.sta - Math.round(dmg * 0.18));
      this.showFloatingText(x, y - 20, dmg === 0 ? 'NO EFFECT' : `-${dmg}`, dmg === 0 ? '#cbd5e8' : '#ff6b6b');
      if (label) this.showFloatingText(x, y - 44, label, color);
      this.logText = dmg === 0 ? `${target.name} shrugs off the ${name}!` : `${attacker.name} hits the ${name.toUpperCase()}! ${dmg} DMG!`;
      this.emitSnapshot();
    };
    await this.stage.play({
      attacker,
      target,
      move,
      outcome: 'land',
      weapon: opts.weapon,
      keep: locks,
      power,
      onImpact: (kind, _first, x, y) => {
        const hit = impactOf(kind, power);
        sound.playSfx(kind === 'slam' ? 'sfx_slam' : 'sfx_hit');
        this.cameras.main.shake(hit.shakeMs, hit.shake);
        const spooky = attacker.styles.includes('Supernatural');
        this.spawnImpactBurst(x, y, spooky ? 0xa78bfa : 0xffd447, hit.sparks);
        if (spooky) this.haunt(attacker, x, y);
        if (target.sprite) this.flashDamage(target.sprite);
        pay(x, y);
      },
      onRope: (x) => this.giveRopes(x),
    });
    pay(this.bodyX(target), target.homeY - target.visibleHeight / 2);

    attacker.stance = 'up';
    this.gainMomentum(attacker, momentumGain(move));
    if (attacker.team === 'player') this.addCrowdHype(Math.round(4 + power * 7));
    if (locks) {
      target.stance = 'down';
      target.lieX = target.sprite?.x ?? target.homeX;
      this.hold = { by: attacker, on: target, move, name };
      target.held = true;
    } else this.leave(target, move);
    this.rollInjury(target, dmg);
    this.usedMoves.add(name);
    const big = power >= 1.5;
    if (big) this.ringside.shout(attacker.team);
    const mouthy = beaten ? undefined : this.mouthOff(attacker, big ? 'bighit' : 'hit', big ? 0.55 : 0.2);
    if (beaten) {
      // already out cold when it went on
      this.recordFall(attacker.team, target, `${attacker.name} made ${target.name} pass out to the ${name}`, 'tap', attacker);
      this.logText = `${target.name.toUpperCase()} PASSES OUT TO THE ${name.toUpperCase()}!!`;
    } else if (locks) {
      this.logText = `${name.toUpperCase()} IS LOCKED IN! ${target.name} has to do something!`;
    } else if (target.hp <= 0) this.knockDown(target);
    this.emitSnapshot();
    await mouthy;
    return true;
  }

  /** Puts a man in the state a move leaves him in: up, turned around or flat on the mat. */
  private leave(target: CombatUnit, move: MoveSpec): void {
    const next = move.rules.leaves;
    if (next !== target.stance) target.stunned = 0;
    target.stance = next;
    target.climbing = false;
    if (next !== 'down') return;
    const end = move.keys[move.keys.length - 1].d;
    const s = target.sprite;
    target.lieX = s ? s.x + Math.sin(s.rotation) * target.visibleHeight * 0.5 : target.homeX;
    target.lieFace = end.p === 'onbelly' || end.p === 'bellypulled' ? 'down' : 'up';
  }

  private rollInjury(target: CombatUnit, dmg: number): void {
    const mine = target.team === 'player';
    if (target.hp <= 0 || target.injury || (mine && this.totalTurns < 2)) return;
    if (dmg < target.maxHp * (mine ? 0.3 : 0.22)) return;
    const base = mine && gameState.getAverageLevel() <= 2 ? 0.08 : 0.16;
    if (Math.random() >= base + (mine && gameState.data.activeManagerId === 'coach_kowal' ? 0.2 : 0)) return;
    this.injure(target);
  }

  private injure(u: CombatUnit): void {
    const injuries: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];
    u.injury = injuries[Math.floor(Math.random() * injuries.length)];
    this.showFloatingText(this.bodyX(u), u.homeY - u.visibleHeight * 0.8, 'INJURED!', '#ff4757');
    this.logText += ` INJURY: ${u.name} suffered ${getInjuryLabel(u.injury)}!`;
  }

  /** Throws and holds get blocked; anything swung or jumped gets dodged, and a missed dive hurts. */
  private async missMove(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveSpec,
    name: string,
    predictable: boolean,
    weapon?: string
  ): Promise<void> {
    const grabbing = move.group === 'grapple' || move.group === 'behind' || move.group === 'hold' || move.group === 'toprope';
    const crash = move.group === 'running' || move.group === 'diving' ? CRASH_DAMAGE[move.group] : 0;
    await this.stage.play({
      attacker,
      target,
      move,
      outcome: grabbing ? 'block' : 'dodge',
      weapon,
      onImpact: () => undefined,
      onWhiff: () => {
        sound.playSfx(crash ? 'sfx_slam' : grabbing ? 'sfx_hit' : 'sfx_timing_miss');
        this.showFloatingText(this.bodyX(target), target.homeY - target.visibleHeight, grabbing ? 'REVERSED!' : 'MISSED!', '#38d9ff');
      },
    });
    attacker.stance = 'up';
    this.gainMomentum(target, 8);
    const why = predictable ? `${target.name} knew it was coming!` : `${target.name} ${grabbing ? 'fights out' : 'gets out of the way'}!`;
    let dmg = 0;
    if (crash) {
      dmg = Math.round(attacker.maxHp * crash);
      attacker.stance = 'down';
      attacker.stunned = 0;
      attacker.lieX = this.bodyX(attacker);
      attacker.lieFace = 'down';
    } else if (grabbing) {
      dmg = Math.max(4, Math.round(attacker.maxHp * 0.05));
    } else if (move.group === 'strike' && move.rules.power >= 1 && Math.random() < 0.4) {
      attacker.stance = 'back';
      attacker.stunned = 0;
    }
    attacker.hp = Math.max(0, attacker.hp - dmg);
    if (dmg > 0) this.showFloatingText(this.bodyX(attacker), attacker.homeY - attacker.visibleHeight * 0.6, `-${dmg}`, '#ff8a47');
    this.logText = `${why} The ${name} ${crash ? 'hits nothing but mat!' : 'fails!'}`;
    if (attacker.hp <= 0) this.knockDown(attacker);
    this.emitSnapshot();
    await this.mouthOff(target, grabbing ? 'reversal' : 'dodge', 0.4);
  }

  /** Team moves and double teams: both men have already hit him, this settles it. */
  private landTogether(attacker: CombatUnit, target: CombatUnit, _name: string, dmg: number, crowd: number): void {
    target.hp = Math.max(0, target.hp - dmg);
    target.sta = Math.max(0, target.sta - Math.round(dmg * 0.18));
    this.showFloatingText(this.bodyX(target), target.homeY - target.visibleHeight * 0.7, `-${dmg}`, '#ff6b6b');
    this.addCrowdHype(crowd);
    target.stance = 'down';
    target.stunned = 0;
    target.climbing = false;
    target.lieX = target.homeX;
    target.lieFace = 'up';
    this.rollInjury(target, dmg);
    if (target.hp <= 0) this.knockDown(target);
    this.setIdleExpression(target);
    this.emitSnapshot();
    this.finishTurn(attacker);
  }

  /** Everybody back to his place, whole ring in view, next man's turn. */
  /** Outside the ring a man who is flattened is finished, and a badly hurt one may give up. */
  private settleBrawl(attacker: CombatUnit): void {
    if (!isBrawl(this.match)) return;
    for (const u of [...this.players, ...this.rivals]) {
      if (u.ko || u.activeSlot < 0) continue;
      const out = u.down;
      // only rivals give up on their own; the player decides for his man (Run away) (owner, December 26)
      const quits = !out && u.team === 'rival' && u.team !== attacker.team && u.hp < (this.hpAtTurnStart.get(u.uid) ?? u.hp) && Math.random() < giveUpChance(this.conditionOf(u));
      if (!out && !quits) continue;
      const other: Side = u.team === 'player' ? 'rival' : 'player';
      this.recordFall(other, u, out ? `${attacker.name} knocked out ${u.name}` : `${u.name} gave up to ${attacker.name}`, out ? 'ko' : 'quit', attacker);
      // a man who quits says so himself (owner, December 26); the line only describes it
      this.logText = out ? `${u.name.toUpperCase()} IS OUT COLD!!` : `${u.name} waves it off.`;
      u.sprite?.setAngle(0).setFrame(out ? POSE.FLAT : POSE.EXHAUSTED);
      if (!out) void this.say(u, banter('quit'), 1600);
      this.emitSnapshot();
    }
  }

  private finishTurn(attacker: CombatUnit): void {
    if (this.blind === attacker.team) this.blind = null;
    attacker.climbing = false;
    this.settleBrawl(attacker);
    if (this.checkBattleEnd()) return;
    this.stage.focus(null);
    this.stage.refereeHome();
    let walking = 0;
    for (const u of [...this.players, ...this.rivals]) {
      if (!u.sprite || u.ko || u.activeSlot < 0 || u.climbing || this.tweens.isTweening(u.sprite)) continue;
      if (u === this.hold?.by || u === this.hold?.on) continue;
      u.sprite.setAngle(0);
      this.applyUnitFacing(u);
      this.setIdleExpression(u);
      walking = Math.max(walking, this.goHome(u, 240));
    }
    this.time.delayedCall(Math.max(440, walking + 120), () => {
      this.layoutArena();
      this.advanceTurn();
    });
  }

  // --- Turns that are not moves ---

  private climbPost(u: CombatUnit): void {
    u.sta = Math.max(0, u.sta - CLIMB_POST_STAMINA);
    u.stance = 'top';
    this.logText = `${u.name} climbs the turnbuckle!`;
    this.emitSnapshot();
    const rest = this.restingSpot(u);
    const settle = () => {
      this.setIdleExpression(u);
      sound.playSfx('sfx_crowd_pop', { volume: 0.5 });
      this.time.delayedCall(260, () => this.advanceTurn());
    };
    if (!u.sprite) return settle();
    u.sprite.setFrame(POSE.OVERHEAD);
    this.tweens.add({ targets: u.sprite, x: rest.x, y: rest.y, duration: 520, ease: 'Sine.easeInOut', onComplete: settle });
  }

  /** Resting with his tank nearly full gained nothing (owner saw +0), so it is offered only when it helps. */
  private restIsPointless(u: CombatUnit): string | null {
    return u.maxSta - u.sta < REST_MIN_GAIN ? 'You are not tired' : null;
  }

  private rest(u: CombatUnit): void {
    u.guarding = true;
    const gain = Math.min(u.maxSta - u.sta, REST_STAMINA);
    u.sta += gain;
    if (u.stance === 'top') this.standUp(u);
    this.setIdleExpression(u);
    if (u.team === 'player') sound.playSfx('sfx_menu_confirm');
    this.logText = `${u.name} covers up and catches his breath. +${gain} stamina`;
    this.showFloatingText(this.bodyX(u), u.homeY - u.visibleHeight * 0.8, `+${gain} STAMINA`, '#ffd447');
    this.emitSnapshot();
    this.time.delayedCall(720, () => this.advanceTurn());
  }

  private taunt(u: CombatUnit): void {
    u.tauntBuff = true;
    this.gainMomentum(u, TAUNT_MOMENTUM);
    if (u.team === 'player') this.addCrowdHype(18);
    u.sprite?.setFrame(POSE.TAUNT);
    sound.playSfx('sfx_crowd_pop');
    this.logText = `${u.name} plays to the crowd! +${TAUNT_MOMENTUM} momentum`;
    this.showFloatingText(this.bodyX(u), u.homeY - u.visibleHeight * 0.8, `+${TAUNT_MOMENTUM} MOMENTUM`, '#ffd447');
    this.emitSnapshot();
    void this.say(u, banter('taunt'), 1100);
    this.time.delayedCall(1150, () => {
      this.setIdleExpression(u);
      this.advanceTurn();
    });
  }

  private flee(u: CombatUnit): void {
    sound.playSfx('sfx_menu_move');
    this.logText = `${u.name} runs for it and gets away!`;
    this.showFloatingText(u.homeX, u.homeY - u.visibleHeight * 0.8, 'ESCAPED!', '#38d9ff');
    this.emitSnapshot();
    this.time.delayedCall(620, () => this.returnToDojo());
  }

  // --- Weapons, dirty tricks and the referee ---

  private refCatches(): boolean {
    if (isNoDqMatch(this.match) || this.blind === 'player') return false;
    const mgr = gameState.data.activeManagerId;
    const bonus = mgr === 'viper_vance' ? 0.06 : mgr === 'eddie_vane' ? 0.03 : 0;
    return Math.random() < refSeesChance(gameState.data.ruleBreakerLevel, bonus);
  }

  private async swingWeapon(attacker: CombatUnit, target: CombatUnit, weaponUid: string): Promise<void> {
    const owned = gameState.data.weapons.find((w) => w.uid === weaponUid);
    const def = owned && WEAPON_CATALOG[owned.weaponId];
    if (!def) return this.finishTurn(attacker);
    const legal = this.isWeaponLegalInMatch();
    const caught = this.refCatches();
    await this.pickUp(attacker, def.name, legal ? 'grabs' : 'pulls out');
    const landed = await this.performMove(attacker, target, getMove(def.name), {
      name: def.name,
      power: 1.45 + def.brutality * 0.16,
      weapon: def.name,
    });
    if (landed) target.sta = Math.max(0, target.sta - 20);
    const used = gameState.consumeWeaponUse(weaponUid);
    if (used.broken) {
      attacker.holding = undefined;
      this.showFloatingText(this.bodyX(attacker), attacker.homeY - attacker.visibleHeight, `${def.name.toUpperCase()} BROKE!`, '#ff8a47');
    }
    gameState.adjustMorality(legal ? -3 : -8);
    if (caught) return this.disqualify(attacker);
    if (!legal) {
      this.cheatedInMatch = true;
      gameState.recordCheatSuccess();
    }
    this.finishTurn(attacker);
  }

  /** He bends down for it and comes up holding it, so nobody wonders where it came from. */
  private async pickUp(u: CombatUnit, weapon: string, verb: string): Promise<void> {
    if (u.holding === weapon || !u.sprite) {
      u.holding = weapon;
      return;
    }
    this.phase = 'animating';
    this.logText = `${u.name} ${verb} a ${weapon}!`;
    this.emitSnapshot();
    const prop = this.floorProps.find((p) => p.name === weapon && p.sprite.visible);
    const at = prop ? { x: prop.sprite.x, y: prop.sprite.y } : { x: u.sprite.x, y: Math.max(u.homeY, this.ringBox.bottom - 2) };
    await this.walk(u, at.x, at.y, 600);
    u.sprite.setFrame(POSE.EXHAUSTED);
    await this.wait(300);
    prop?.sprite.setVisible(false);
    u.holding = weapon;
    if (prop) await this.walk(u, u.homeX, u.homeY, 600);
    this.applyUnitFacing(u);
    u.sprite.setFrame(POSE.IDLE);
    sound.playSfx('sfx_hit', { volume: 0.4 });
    await this.say(u, banter('weapon'), 900);
  }

  private async lowBlow(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    const viper = gameState.data.activeManagerId === 'viper_vance';
    const caught = attacker.team === 'player' ? this.refCatches() : this.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE;
    const landed = await this.performMove(attacker, target, getMove('Low Blow'), { power: attacker.team === 'player' && viper ? 2 : 1.5 });
    if (landed) target.sta = Math.max(0, target.sta - 24);
    if (caught) return this.disqualify(attacker);
    if (attacker.team === 'player') {
      this.cheatedInMatch = true;
      gameState.recordCheatSuccess();
    }
    this.finishTurn(attacker);
  }

  /** The referee saw it. He says so in the ring, and the cheater is out of the match. */
  private async disqualify(cheater: CombatUnit): Promise<void> {
    if (cheater.team === 'player') gameState.recordCheatCaughtDQ();
    const x = this.bodyX(cheater);
    const side = x > this.stage.refereeX ? -1 : 1;
    this.stage.focus({ x, y: cheater.homeY - cheater.visibleHeight / 2, spread: cheater.visibleHeight });
    await this.stage.refereeTo(x + side * cheater.visibleHeight * 0.7, cheater.homeY, REF.POINT, 320, side > 0);
    sound.playSfx('sfx_timing_miss');
    this.showFloatingText(x, cheater.homeY - cheater.visibleHeight, 'DISQUALIFIED!', '#ff4757');
    this.logText = `THE REF SAW IT! ${cheater.name.toUpperCase()} IS DISQUALIFIED!`;
    this.recordFall(cheater.team === 'player' ? 'rival' : 'player', cheater, `${cheater.name} was disqualified for cheating`, 'dq');
    this.emitSnapshot();
    await this.wait(900);
    this.finishTurn(cheater);
  }

  private async cageMove(attacker: CombatUnit, target: CombatUnit, kind: 'cage_slam' | 'cage_dive'): Promise<void> {
    const c = CAGE[kind];
    attacker.sta = Math.max(0, attacker.sta - c.stamina);
    attacker.momentum = Math.max(0, attacker.momentum - c.momentum);
    const landed = await this.performMove(attacker, target, getMove(c.move), { name: c.name, power: c.power, free: true, special: true });
    if (landed) {
      const recoil = Math.max(4, Math.round(attacker.maxHp * c.recoil));
      attacker.hp = Math.max(1, attacker.hp - recoil);
      this.spawnImpactBurst(this.bodyX(target), target.homeY - 30, 0xcbd5e8, 14);
      this.showFloatingText(this.bodyX(attacker), attacker.homeY - attacker.visibleHeight * 0.6, `-${recoil}`, '#ffa94d');
      if (!attacker.injury && Math.random() < (kind === 'cage_dive' ? 0.2 : 0.1)) this.injure(attacker);
      this.emitSnapshot();
    }
    this.finishTurn(attacker);
  }

  private async areaMove(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    attacker.sta = Math.max(0, attacker.sta - AREA_STAMINA);
    let name = 'Trash Can Smash';
    let weapon: string | undefined = 'Trash Can';
    let power = 1.6;
    const area = this.match.areaMatchType;
    if (area === 'vault_heist') {
      name = 'Vault Hammer Smash';
      weapon = 'Sledgehammer';
      power = this.bankTurnsLeft > 0 ? 1.8 : 1.6;
      if (this.bankTurnsLeft > 0) {
        gameState.data.cash += 25;
        this.showFloatingText(attacker.homeX, attacker.homeY - attacker.visibleHeight, '+$25 LOOT!', '#ffd447');
      }
    } else if (area === 'cellblock_brawl') {
      name = 'Lead Pipe Shot';
      weapon = 'Lead Pipe';
      target.def = Math.max(4, target.def - 2);
    } else attacker.sta = Math.min(attacker.maxSta, attacker.sta + 10);
    if (weapon) await this.pickUp(attacker, weapon, 'grabs');
    await this.performMove(attacker, target, getMove(weapon ?? 'Snap Suplex'), { name, power, free: true, special: true, weapon });
    attacker.holding = undefined;
    this.finishTurn(attacker);
  }

  /** He walks back to the shelves, pulls something off and throws it from there. */
  private async throwFood(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    attacker.sta = Math.max(0, attacker.sta - FOOD_STAMINA);
    const cell = pickFood(Math.random());
    const food = FOOD[cell];
    const a = attacker.sprite;
    const t = target.sprite;
    if (!a || !t) return this.finishTurn(attacker);
    const tall = attacker.visibleHeight;
    this.logText = `${attacker.name} pulls a ${food.name} off the shelf!`;
    this.emitSnapshot();

    // the shelves are along the back of the floor
    await this.walk(attacker, a.x, this.ringBox.top + tall * 0.08, 600);
    a.setFlipX(t.x < a.x);
    a.setFrame(POSE.REACH);
    await this.wait(260);
    const side = t.x < a.x ? -1 : 1;
    a.setFrame(POSE.OVERHEAD);
    const item = this.add
      .sprite(a.x, a.y - tall * 1.02, 'food', cell)
      .setScale((food.size * tall) / 180)
      .setDepth(60);
    await this.wait(320);

    const hit = Math.random() < FOOD_HIT_CHANCE;
    const down = target.stance === 'down';
    const aim = {
      x: this.bodyX(target) + (hit ? 0 : side * target.visibleHeight * 0.7),
      y: target.homeY - target.visibleHeight * (!hit || down ? 0.1 : 0.72),
    };
    a.setFrame(POSE.STRIKE);
    sound.playSfx('sfx_timing_miss', { volume: 0.4 });
    const from = { x: item.x, y: item.y };
    const flight = { k: 0 };
    await new Promise<void>((done) => {
      this.tweens.add({
        targets: flight,
        k: 1,
        duration: 420,
        onUpdate: () => {
          const k = flight.k;
          item.setPosition(
            from.x + (aim.x - from.x) * k,
            from.y + (aim.y - from.y) * k - Math.sin(Math.PI * k) * tall * 0.3
          );
          item.setAngle(side * 360 * k);
        },
        onComplete: () => done(),
      });
    });
    item.setFrame(FOOD_SPLAT + cell).setAngle(0).setScale(item.scaleX * 1.5);
    sound.playSfx('sfx_hit', { volume: 0.8 });

    if (hit) {
      const { dmg } = this.hitDamage(attacker, target, getMove('Trash Can'), food.power, true);
      target.hp = Math.max(0, target.hp - dmg);
      if (!down) t.setFrame(POSE.HURT);
      this.showFloatingText(this.bodyX(target), target.homeY - target.visibleHeight * 0.9, `-${dmg}`, '#ff6b6b');
      this.gainMomentum(attacker, 10);
      this.addCrowdHype(8);
      this.logText = `SPLAT! ${attacker.name} nails ${target.name} with the ${food.name}! ${dmg} DMG`;
      if (target.hp <= 0) this.knockDown(target);
    } else {
      this.logText = `The ${food.name} sails past ${target.name}!`;
    }
    this.emitSnapshot();
    await this.wait(650);

    // the mess stays on the floor for the rest of the fight
    item.setPosition(item.x, target.homeY - (food.size * tall) / 3).setDepth(6);
    this.splats.push(item);
    if (hit && !down && target.hp > 0) t.setFrame(POSE.IDLE);
    await this.walk(attacker, attacker.homeX, attacker.homeY, 500);
    this.applyUnitFacing(attacker);
    a.setFrame(POSE.IDLE);
    this.finishTurn(attacker);
  }

  private foodOnFloor(): number {
    return this.splats.length + this.floorProps.filter((p) => p.name.startsWith('food_')).length;
  }

  // --- Pins: the referee gets down and counts ---

  private async executePin(
    attacker: CombatUnit,
    target: CombatUnit,
    how: { feetOnRopes?: boolean; rolledUp?: boolean } = {}
  ): Promise<void> {
    const mine = attacker.team === 'player';
    attacker.sta = Math.max(0, attacker.sta - (how.rolledUp ? 0 : PIN_STAMINA));
    const helpers = (mine ? this.rivals : this.players).filter(
      (u) => !u.ko && u.stance === 'up' && !u.climbing && u.activeSlot >= 0 && u.uid !== target.uid
    );
    const fresh = helpers.length > 0 ? helpers.reduce((s, u) => s + u.sta / u.maxSta, 0) / helpers.length : 0;
    const saveChance = mine ? (fresh > 0.45 ? fresh * 0.52 : 0) : fresh > 0.3 ? Math.min(0.85, 0.35 + fresh * 0.5) : 0;
    const everyoneTired = [...this.players, ...this.rivals]
      .filter((u) => !u.ko && u.activeSlot >= 0)
      .every((u) => u.sta / u.maxSta <= 0.35);
    const caught = Boolean(how.feetOnRopes) && (mine ? this.refCatches() : this.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE);
    const cond = this.conditionOf(target);
    const saved = Math.random() < saveChance;
    const ropes = !saved && !how.feetOnRopes && Math.random() < ropeBreakChance(this.match, cond);
    let three = !saved && !ropes && Math.random() < pinChance(cond, { ...how, everyoneTired });
    // Your man under the cover: any key or tap is him fighting to get a shoulder up
    const struggle = mine ? undefined : this.listenForStruggle();

    this.logText = `${attacker.name} covers ${target.name}${how.feetOnRopes ? ' with his FEET ON THE ROPES' : ''}!`;
    this.emitSnapshot();
    const h = target.visibleHeight;
    const dir = mine ? 1 : -1;
    const at = this.restingSpot({ ...target, stance: 'down' });
    target.sprite?.setAngle(0).setFrame(target.lieFace === 'down' && !how.rolledUp ? POSE.FLAT + 1 : POSE.FLAT).setPosition(at.x, at.y).setDepth(1200);
    target.lieX = at.x;
    this.stage.focus({ x: at.x, y: at.y - h * 0.3, spread: h * 1.3 });
    const cover = attacker.sprite
      ? this.tween({ targets: attacker.sprite, x: at.x + dir * h * 0.02, y: at.y - h * 0.1, duration: 220, ease: 'Quad.easeOut' })
      : this.wait(220);
    attacker.sprite?.setAngle(0).setDepth(1204).setFrame(POSE.COVER);
    target.sprite?.setFrame(POSE.FLAT);
    const refSide = at.x > (this.ringBox.left + this.ringBox.right) / 2 ? -1 : 1;
    await Promise.all([cover, this.stage.refereeTo(at.x + refSide * h * 1.2, at.y + h * 0.05, REF.HAND_UP, 380, refSide > 0)]);

    // A fresh man gets out at one. Everybody else makes the crowd wait for it.
    let stopsAt = three ? 3 : cond.hpRatio > 0.7 && !saved ? 1 : 2;
    if (struggle) this.showFloatingText(at.x, at.y - h * 0.9, 'STRUGGLE! PRESS ANYTHING!', '#38d9ff');
    for (let n = 1; n <= stopsAt; n++) {
      if (n === 3 && struggle?.tried() && Math.random() < struggleChance(target.sta / target.maxSta)) {
        three = false;
        stopsAt = 2;
        break;
      }
      this.stage.refereeShows(REF.HAND_UP);
      await this.wait(n === 3 ? 520 : 330);
      this.stage.refereeShows(REF.SLAP);
      sound.playSfx('sfx_hit', { volume: 0.7 });
      this.showFloatingText(at.x, at.y - h * 0.6, n === 3 ? '3!!' : `${n}!`, '#ffd447');
      this.logText = ['ONE!', 'ONE! TWO!', 'ONE! TWO! THREE!!'][n - 1];
      this.emitSnapshot();
      await this.wait(230);
    }
    struggle?.stop();

    if (caught) return this.disqualify(attacker);
    if (how.feetOnRopes && mine) {
      this.cheatedInMatch = true;
      gameState.recordCheatSuccess();
    }
    if (three) {
      this.recordFall(attacker.team, target, `${attacker.name} pinned ${target.name}${how.feetOnRopes ? ' with his feet on the ropes' : ''}`, 'pin', attacker);
      this.logText = `${attacker.name.toUpperCase()} PINS ${target.name.toUpperCase()}!!`;
      if (mine) this.addCrowdHype(25);
      this.emitSnapshot();
      this.finishTurn(attacker);
      return;
    }

    attacker.sprite?.setFrame(POSE.WALK_1);
    this.stage.refereeShows(REF.STAND);
    if (saved) {
      const helper = helpers[0];
      applyPinSave(gameState.data, helper, target);
      if (!mine) this.pinSavedIds.add(target.templateId);
      if (helper.sprite) {
        helper.sprite.setFrame(POSE.WALK_2).setDepth(1206);
        await this.tween({ targets: helper.sprite, x: at.x + dir * h * 0.4, y: at.y, duration: 220, ease: 'Quad.easeIn' });
      }
      sound.playSfx('sfx_hit');
      this.cameras.main.shake(150, 0.01);
      this.showFloatingText(at.x, at.y - h * 0.6, 'PIN SAVE!', mine ? '#ff4757' : '#2ed573');
      this.logText = `${helper.name} breaks up the pin on ${target.name}!`;
    } else if (ropes) {
      this.breakAtTheRopes(target);
    } else {
      if (target.down) this.getBackUp(target);
      else target.stunned = 1; // the kickout wakes him: he will not miss his next turn
      target.sta = Math.min(target.maxSta, target.sta + 8);
      this.gainMomentum(target, 10);
      sound.playSfx('sfx_crowd_pop', { volume: 0.65 });
      if (mine) this.addCrowdHype(10);
      this.showFloatingText(at.x, at.y - h * 0.6, 'KICKOUT!', '#38d9ff');
      this.logText = `${target.name} KICKS OUT AT ${stopsAt}!`;
    }
    if (stopsAt === 2) this.nearFalls += 1;
    this.emitSnapshot();
    await this.wait(380);
    if (saved) await this.say(helpers[0], banter('save'), 800);
    else if (!ropes) await this.mouthOff(target, 'kickout', 0.6);
    this.finishTurn(attacker);
  }

  private listenForStruggle(): { tried: () => boolean; stop: () => void } {
    let tried = false;
    const note = () => void (tried = true);
    const events = ['keydown', 'pointerdown'] as const;
    events.forEach((e) => window.addEventListener(e, note));
    const stop = () => events.forEach((e) => window.removeEventListener(e, note));
    this.events.once('shutdown', stop);
    return { tried: () => tried, stop };
  }

  // --- Rivals play by the same prices and conditions ---

  private executeRivalTurn(rival: CombatUnit): void {
    const foes = this.foesOf(rival);
    if (foes.length === 0) {
      this.checkBattleEnd();
      return;
    }
    if (this.rivalHoldTurn(rival)) return;
    if (rival.climbing) return this.executeClimb(rival);
    const out = this.outside.has(rival.uid);
    const limit = countLimit(this.match);
    if (out !== this.outside.has(foes[0].uid)) {
      // outside, he hurries back; inside, he waits for the count, unless there is none
      if (out) return this.getInTheRing(rival);
      return limit === null || Math.random() < 0.3 ? this.goOutAfter(rival) : this.rest(rival);
    }
    if (out && limit !== null && this.ringCount >= limit - 6) return this.getInTheRing(rival);
    if (!out && this.canGoOutside() && this.totalTurns >= 3 && rival.sta >= THROW_OUT_STAMINA && foes[0].hp < foes[0].maxHp * 0.7 && Math.random() < 0.12) {
      return void this.throwOutside(rival, foes[0]);
    }
    if (this.match.areaMatchType === 'supermarket_brawl' && rival.sta >= FOOD_STAMINA && Math.random() < 0.25) {
      return void this.throwFood(rival, foes[Math.floor(Math.random() * foes.length)]);
    }
    const climber = foes.find((p) => p.climbing);
    if (climber && this.pullDownClimber(rival, climber)) return;

    const wins = gameState.data.wins;
    const inGauntlet = Boolean(this.match.isGauntlet);
    const cage = Boolean(this.match.isSteelCage);
    const ratio = (u: CombatUnit) => u.hp / u.maxHp;
    const beaten = foes.find((p) => p.down);
    if (beaten && rival.stance !== 'top' && Math.random() < 0.9) {
      if (inGauntlet) return void this.executeThrowOut(rival, beaten);
      if (cage && Math.random() < 0.3) return this.executeClimb(rival);
      if (!out || limit === null) return void this.executePin(rival, beaten);
    }
    const weakest = [...foes].sort((a, b) => ratio(a) - ratio(b))[0];
    const target = Math.random() < Math.min(0.75, 0.2 + wins * 0.05) ? weakest : foes[Math.floor(Math.random() * foes.length)];

    if (rival.stance !== 'top') {
      const worn = ratio(target) <= 0.45;
      if (!inGauntlet && !isBrawl(this.match) && (!out || limit === null) && target.stance === 'down' && ratio(target) <= 0.4 && this.totalTurns >= 2 && Math.random() < Math.min(0.6, 0.3 + wins * 0.03)) {
        return void this.executePin(rival, target);
      }
      if (this.totalTurns >= 5 && Math.random() < rivalCheatChance(this.match, rival.styles)) {
        if (!isBrawl(this.match) && !out && target.stance === 'down' && worn) return void this.executePin(rival, target, { feetOnRopes: true });
        if (!this.whyNotMove(rival, target, getMove('Low Blow'))) return void this.lowBlow(rival, target);
      }
      if (worn && inGauntlet && target.stance !== 'top' && rival.sta >= THROW_STAMINA && Math.random() < 0.18) {
        return void this.executeThrowOut(rival, target);
      }
      if (worn && cage && rival.sta >= CLIMB_STAMINA && Math.random() < 0.22) return this.executeClimb(rival);
      if (rival.sta < 14 || (rival.sta < rival.maxSta * 0.3 && Math.random() < 0.4)) return this.rest(rival);
      if (this.wantsToFly(rival, target)) return this.climbPost(rival);
      if (rival.momentum < 40 && target.stance !== 'up' && Math.random() < 0.06) return this.taunt(rival);
    }
    if (this.knuckles.has('rival') && !this.whyNotKnux(rival, target)) return void this.brassKnuckles(rival, target);
    if (this.blind === 'rival' && !this.whyNotMove(rival, target, getMove('Low Blow'))) return void this.lowBlow(rival, target);
    const move = this.pickRivalMove(rival, target);
    if (move) return void this.takeTurnWith(rival, target, move);
    this.rest(rival);
  }

  /** Worth climbing only when he has a dive he can pay for and somebody lying there to land on. */
  private wantsToFly(rival: CombatUnit, target: CombatUnit): boolean {
    if (!this.hasRopes() || this.totalTurns === 0 || target.stance !== 'down') return false;
    const up: Mover = { ...this.moverOf(rival), sta: rival.sta - CLIMB_POST_STAMINA, onTop: true };
    const canDive = this.knownMoves(rival).some((m) => m.group === 'diving' && !whyNot(m, up, this.victimOf(target)));
    return canDive && Math.random() < (rival.styles.includes('High Flyer') ? 0.4 : 0.15);
  }

  private pickRivalMove(rival: CombatUnit, target: CombatUnit): MoveSpec | null {
    const recent = this.recentMoves.get(rival.uid) ?? [];
    const sharp = Math.min(1, 0.35 + gameState.data.wins * 0.05);
    const options = this.knownMoves(rival)
      .filter((m) => !this.whyNotMove(rival, target, m))
      // Nothing heavy before the player has had a turn
      .filter((m) => this.totalTurns > 0 || m.group === 'strike')
      .map((m) => {
        const odds = landChance(m, rival, this.victimOf(target), recent.filter((id) => id === m.id).length);
        const own = rival.moves.some((x) => getMove(x.name).id === m.id) ? 1.5 : 1;
        const hold = m.group === 'hold' && target.hp / target.maxHp < 0.4 ? 1.8 : 1;
        // Better opposition leans harder on what is likely to hurt
        return { m, w: Math.pow(m.rules.power * odds * hold, 1 + sharp * 2) * own * (recent.includes(m.id) ? 0.3 : 1) };
      });
    let pick = Math.random() * options.reduce((s, o) => s + o.w, 0);
    for (const o of options) {
      pick -= o.w;
      if (pick <= 0) return o.m;
    }
    return options[0]?.m ?? null;
  }

  // --- The finish, played out in the ring ---

  private async playFinish(winner: Side): Promise<void> {
    const fall = this.lastFall;
    const team = winner === 'player' ? this.players : this.rivals;
    const hero = fall?.winner && fall.winner.team === winner && !fall.winner.ko ? fall.winner : team.find((u) => !u.ko && u.activeSlot >= 0);
    this.emitSnapshot();
    if (fall?.kind === 'tap') {
      const x = this.bodyX(fall.loser);
      this.stage.focus({ x, y: fall.loser.homeY - fall.loser.visibleHeight * 0.4, spread: fall.loser.visibleHeight });
      this.stage.refereeShows(REF.WAVE);
      // the man on top has let go: he drops out of the hold, onto his face
      fall.loser.sprite?.setAngle(0).setFrame(POSE.FLAT + 1).setPosition(x, fall.loser.homeY);
      const tapper = fall.loser.sprite;
      for (let i = 0; i < TAPS; i++) {
        // hand up, on its way down, then flat on the mat: the noise comes with the slap
        for (const step of [0, 1]) {
          tapper?.setFrame(POSE.TAP + step);
          await this.wait(90);
        }
        tapper?.setFrame(POSE.TAP + 2);
        sound.playSfx('sfx_hit', { volume: 0.9 });
        this.cameras.main.shake(90, 0.006);
        this.showFloatingText(x + (i - 1) * fall.loser.visibleHeight * 0.3, fall.loser.homeY - fall.loser.visibleHeight * 0.45, 'TAP!', '#ffd447');
        if (tapper) this.spawnImpactBurst(x + fall.loser.visibleHeight * 0.4, fall.loser.homeY - 6, 0xffffff, 6);
        await this.wait(130);
        tapper?.setFrame(POSE.TAP + 3);
        await this.wait(90);
      }
    }
    sound.playSfx('sfx_bell');
    if (isBrawl(this.match) && (fall?.kind === 'ko' || fall?.kind === 'quit') && fall.winner) {
      this.finishCall = callTheFinish(fall.kind, fall.winner.name, fall.loser.name);
      this.cameras.main.shake(350, 0.012);
      this.cameras.main.flash(250, 255, 236, 150);
      sound.playSfx('sfx_crowd_pop', { volume: 1 });
      this.emitSnapshot();
      await this.wait(1800);
    }
    await this.wait(750);
    if (!hero?.sprite) {
      this.stage.focus(null);
      return;
    }
    if (hero.stance !== 'up') {
      hero.stance = 'up';
      hero.down = false;
    }
    const h = hero.visibleHeight;
    const mid = (this.ringBox.left + this.ringBox.right) / 2;
    const floor = Math.min(this.ringBox.bottom - 4, hero.homeY + h * 0.12);
    hero.sprite.setDepth(1300);
    this.stage.focus({ x: mid, y: floor - h * 0.5, spread: h });
    await Promise.all([
      this.walk(hero, mid + h * 0.22, floor, 900),
      this.stage.refereeTo(mid - h * 0.24, floor, REF.RAISE, 480),
    ]);
    this.stage.refereeShows(REF.RAISE, false, 1299);
    hero.sprite.setFlipX(false).setFrame(POSE.TAUNT);
    sound.playSfx('sfx_crowd_pop');
    this.showFloatingText(mid, floor - h * 1.1, 'WINNER!', '#ffd447');
    this.logText = `THE WINNER: ${hero.name.toUpperCase()}!`;
    this.emitSnapshot();
    await this.wait(1500);
    this.stage.focus(null);
  }

  private getBestUnlockedTeamMoveForUnit(attacker: CombatUnit | null): BattleUISnapshot['unlockedTeamMove'] {
    if (!attacker || attacker.team !== 'player') return null;
    const alivePartners = this.players.filter((p) => p.uid !== attacker.uid && !p.ko && !p.down && p.activeSlot >= 0);
    if (alivePartners.length === 0) return null;

    let best: BattleUISnapshot['unlockedTeamMove'] = null;
    for (const partner of alivePartners) {
      const info = getUnlockedTeamMoves(gameState.data, attacker.templateId, partner.templateId);
      if (info.unlocked.length === 0) continue;
      const topMove = info.unlocked[info.unlocked.length - 1];
      if (!best || topMove.tier > best.tier || (topMove.tier === best.tier && info.chemistry > best.chemistry)) {
        best = {
          partnerUid: partner.uid,
          partnerName: partner.name,
          chemistry: info.chemistry,
          tier: topMove.tier,
          tierLabel: info.tierLabel,
          move: topMove,
        };
      }
    }
    return best;
  }

  /** The only way out of a gauntlet, for either side. */
  private async executeThrowOut(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    const joiner = whoJoinsIn(this.otherMen());
    const chance = throwOutChance(this.conditionOf(target)) + (joiner?.assists ? ROYAL.assistBonus : 0);
    const thrown = (!joiner || joiner.assists) && Math.random() < chance;
    attacker.sta = Math.max(0, attacker.sta - THROW_STAMINA);
    this.phase = 'animating';
    if (joiner) this.brawl?.release(joiner.man);
    await this.heaveOver(attacker, target, thrown, joiner);
    if (joiner) this.brawl?.takeBack(joiner.man);
    if (thrown) this.eliminated(attacker, target);
    this.stayPut(attacker, ...(thrown ? [] : [target]));
    this.finishTurn(attacker);
  }

  private stayPut(...men: CombatUnit[]): void {
    for (const m of men) m.homeX = m.sprite?.x ?? m.homeX;
  }

  /** Another man runs over: he lends a hand, or he breaks it up. */
  private async joinIn(man: CombatUnit, assists: boolean, attacker: CombatUnit, target: CombatUnit, dir: 1 | -1): Promise<void> {
    const s = man.sprite;
    const a = attacker.sprite;
    const t = target.sprite;
    if (!s || !a || !t) return;
    this.logText = assists ? `${man.name} helps heave ${target.name} out!` : `${man.name} breaks it up!`;
    this.emitSnapshot();
    s.setDepth(a.depth + 1);
    await this.walk(man, a.x - dir * man.visibleHeight * (assists ? 0.22 : 0.42), a.y);
    s.setFlipX(dir < 0);
    if (assists) {
      s.setFrame(POSE.HEAVE);
      void this.say(man, banter('assist'), 700);
      for (let i = 0; i < 2; i++) await this.tween({ targets: [a, s], x: `+=${dir * 5}`, duration: 150, yoyo: true });
      return;
    }
    s.setFrame(POSE.STRIKE);
    a.setFrame(POSE.HURT);
    sound.playSfx('sfx_hit');
    this.spawnImpactBurst(a.x, a.y - attacker.visibleHeight * 0.7, 0xffd447, 8);
    await this.say(man, banter('breakup'), 650);
  }

  /** Resolves once he has walked there. */
  private walk(u: Parameters<typeof walkTo>[1], x: number, y: number, maxMs?: number, run = false): Promise<void> {
    return new Promise((done) => {
      walkTo(this, u, x, y, { maxMs, run, arrived: () => done() });
      if (!u.sprite) done();
    });
  }

  /** Drives him back to the ropes, heaves, and he either sails over or hangs on. */
  private async heaveOver(attacker: CombatUnit, target: CombatUnit, thrown: boolean, joiner?: { man: CombatUnit; assists: boolean } | null): Promise<void> {
    const a = attacker.sprite;
    const t = target.sprite;
    if (!a || !t) return;
    const tall = target.visibleHeight;
    const floor = Phaser.Math.Clamp(target.homeY, this.ringBox.top, this.ringBox.bottom);
    // over whichever side he is nearer to, never across the whole ring
    const dir = t.x < (this.ringBox.left + this.ringBox.right) / 2 ? -1 : 1;
    const leftRope = this.stage.ring.ropeAt?.(floor) ?? this.ringBox.left;
    const ropeX = (dir > 0 ? this.ringBox.left + this.ringBox.right - leftRope : leftRope) - dir * tall * 0.08;
    this.logText = `${attacker.name} drags ${target.name} to the ropes!`;
    this.emitSnapshot();

    // Grab him where he is and run him backwards
    a.setFlipX(dir < 0).setFrame(POSE.WALK_1).setAngle(0);
    await this.walk(attacker, t.x - dir * tall * 0.42, floor);
    a.setFlipX(dir < 0);
    this.stage.focus({ x: ropeX - dir * tall * 0.4, y: floor - tall * 0.6, spread: tall * 1.3 });
    a.setDepth(26 + Math.round(floor));
    t.setDepth(25 + Math.round(floor));
    const drive = [this.walk(attacker, ropeX - dir * tall * 0.4, floor), this.walk(target, ropeX, floor)];
    // he is going backwards: still facing the man pushing him
    t.setFlipX(dir > 0);
    a.setFlipX(dir < 0);
    await Promise.all(drive);
    a.setFlipX(dir < 0).setFrame(POSE.REACH);
    t.setFlipX(dir > 0).setFrame(POSE.HURT);
    sound.playSfx('sfx_hit');

    // The struggle: one heaves, the other has his arms hooked over the rope
    t.setFrame(POSE.CLING);
    a.setFrame(POSE.HEAVE);
    for (let i = 0; i < THROW_HEAVES; i++) {
      this.tweens.add({ targets: a, x: a.x + dir * tall * 0.05, duration: 170, yoyo: true });
      await this.tween({ targets: t, y: floor - tall * (0.07 + i * 0.05), angle: dir * (6 + i * 5), duration: 170, yoyo: true });
      if (i === 0) void this.mouthOff(target, 'hangon', 0.6);
    }

    if (joiner) await this.joinIn(joiner.man, joiner.assists, attacker, target, dir);

    a.setFrame(POSE.OVERHEAD);
    if (!thrown) {
      // Over he goes, but his hands never leave the rope
      t.setDepth(APRON_DEPTH + 3).setFrame(POSE.HANG);
      await this.tween({ targets: t, x: ropeX + dir * tall * 0.24, y: floor + tall * 0.14, angle: 0, duration: 260 });
      sound.playSfx('sfx_timing_miss');
      this.logText = `${target.name} hangs on and pulls himself back in!`;
      this.showFloatingText(t.x, t.y - tall * 1.1, 'HE HELD ON!', '#ff7675');
      this.emitSnapshot();
      await this.tween({ targets: t, angle: dir * 7, duration: 220, yoyo: true });
      t.setFrame(POSE.AIRBORNE).setDepth(25 + Math.round(floor));
      await this.tween({ targets: t, x: ropeX - dir * tall * 0.3, y: floor, duration: 300, ease: 'Sine.easeOut' });
      return;
    }

    const outX = ropeX + dir * tall * 0.72;
    this.balloon?.destroy();
    t.setFrame(POSE.THROWN);
    await this.tween({ targets: t, x: ropeX + dir * tall * 0.3, y: floor - tall * 0.62, angle: dir * 24, duration: 240, ease: 'Quad.easeOut' });
    t.setDepth(APRON_DEPTH + 3);
    await this.tween({ targets: t, x: outX, y: floor + tall * 0.3, angle: dir * 50, duration: 260, ease: 'Quad.easeIn' });
    t.setAngle(0).setFrame(POSE.FLAT);
    sound.playSfx('sfx_slam');
    sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
    this.cameras.main.shake(220, 0.012);
    this.showFloatingText(outX - dir * tall * 0.4, floor - tall * 0.9, 'OVER THE TOP!', '#ffd447');
    a.setFrame(POSE.TAUNT);
    await this.wait(620);
    await this.tween({ targets: t, alpha: 0, duration: 200 });
    t.setVisible(false).setAlpha(1);
    target.shadow?.setVisible(false);
  }

  /** Counts a man thrown over the top, and lets the next one in. */
  private eliminated(attacker: CombatUnit, target: CombatUnit): void {
    const freedSlot = target.activeSlot;
    this.recordFall(attacker.team, target, `${attacker.name} threw ${target.name} over the top rope`, 'throw', attacker);
    if (target.team === 'rival') {
      this.gauntletEliminations += 1;
      this.addCrowdHype(14);
      // Adrenaline for surviving another entrant
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 18);
      attacker.sta = Math.min(attacker.maxSta, attacker.sta + 22);
      const next = this.rivals.find((u) => !u.ko && u.activeSlot < 0);
      if (next && freedSlot >= 0) this.bringIn(next, freedSlot);
      this.logText = `ELIMINATED (${this.rivals.filter((r) => r.ko).length}/${this.rivals.length})! ${
        next ? (this.brawl ? `Now ${next.name} turns on you!` : `${next.name} storms into the ring!`) : 'LAST WRESTLER STANDING!!'
      }`;
    } else {
      this.logText = `${target.name.toUpperCase()} GOES OVER THE TOP ROPE! ELIMINATED!`;
    }
    this.emitSnapshot();
  }

  /** Puts a waiting wrestler in the ring and has him run in from his side. */
  private bringIn(u: CombatUnit, slot: number): void {
    u.activeSlot = slot;
    const stood = u.sprite && { x: u.sprite.x, y: u.sprite.y };
    this.layoutArena();
    const spr = u.sprite;
    if (!spr) return;
    // in a battle royal he is already in the ring: he walks over from where he stands
    if (this.brawl && stood) {
      spr.setPosition(stood.x, stood.y);
      this.goHome(u, 900);
      return;
    }
    const fromX = u.team === 'rival' ? this.scale.width + u.visibleHeight * 0.4 : -u.visibleHeight * 0.4;
    spr.setPosition(fromX, u.homeY);
    void this.walk(u, u.homeX, u.homeY, 900).then(() => {
      this.applyUnitFacing(u);
      this.setIdleExpression(u);
    });
  }

  canFleeMatch(): boolean {
    if (
      this.match.isChampionship ||
      this.match.isDoubleCross ||
      this.match.isJailBreak ||
      this.match.isGauntlet
    ) {
      return false;
    }
    return this.match.id.startsWith('roving_') || Boolean(this.match.areaMatchType);
  }

  private executeTandemAttack(
    attacker: CombatUnit,
    partner: CombatUnit,
    target: CombatUnit
  ): void {
    const atkSpr = attacker.sprite;
    const partSpr = partner.sprite;
    const tgtSpr = target.sprite;
    this.stage.focus({ x: target.homeX, y: target.homeY - target.visibleHeight / 2, spread: target.visibleHeight * 1.2 });
    const dmg = softenHit(
      Math.max(
        20,
        Math.round(
          ((attacker.grapple + partner.strike * 0.72) * 1.38 - target.def * 0.35) *
            (target.guarding ? 0.6 : 1)
        )
      ),
      target.maxHp
    );

    const moveLabel = `${attacker.name} & ${partner.name} DOUBLE TEAM SLAM`;
    this.logText = `${moveLabel}!! ${dmg} DMG!`;
    this.emitSnapshot();

    if (atkSpr && partSpr && tgtSpr) {
      const partOrigX = partner.homeX;
      const partOrigY = partner.homeY;
      atkSpr.setDepth(520).setFrame(3);
      partSpr.setDepth(522).setFrame(3).setFlipX(true);

      // Both active wrestlers rush target from left & right!
      this.tweens.add({
        targets: atkSpr,
        x: target.homeX - target.visibleHeight * 0.36,
        y: target.homeY,
        duration: 210,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: partSpr,
        x: target.homeX + target.visibleHeight * 0.36,
        y: target.homeY,
        duration: 230,
        ease: 'Quad.easeOut',
        onComplete: () => {
          tgtSpr.setFrame(POSE.FLAT);
          this.flashDamage(tgtSpr);
          sound.playSfx('sfx_slam');
          sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
          this.cameras.main.shake(260, 0.017);
          this.spawnImpactBurst(target.homeX, target.homeY - 60, 0xffd447, 28);
          this.spawnShockwave(target.homeX, target.homeY - 12, 0xffd447);

          // Target bounces on mat
          this.tweens.add({
            targets: tgtSpr,
            y: target.homeY - 12,
            duration: 200,
            yoyo: true,
            onComplete: () => {
              tgtSpr.setAngle(0);
              this.tweens.add({
                targets: partSpr,
                x: partOrigX,
                y: partOrigY,
                duration: 220,
                onComplete: () => {
                  this.applyUnitFacing(partner);
                  this.setIdleExpression(partner);
                },
              });
              this.landTogether(attacker, target, 'double team', dmg, 26);
            },
          });
        },
      });
    } else {
      this.landTogether(attacker, target, 'double team', dmg, 26);
    }
  }

  /** Whose manager has the referee looking the wrong way, until that man's turn is over. */
  private blind: 'player' | 'rival' | null = null;
  private knuxSpent = new Set<'player' | 'rival'>();
  private knuckles = new Set<'player' | 'rival'>();

  /** His manager picks his moment: a word in his ear, the referee's back turned, or something slipped to him. */
  private async managerTurn(u: CombatUnit): Promise<void> {
    const corner = this.ringside.at(u.team);
    if (!corner || !u.sprite || u.stance !== 'up' || u.climbing || this.match.areaMatchType || this.outside.size > 0) return;
    const play = managerPlay(
      corner.managerId,
      {
        turn: this.totalTurns,
        staminaRatio: u.sta / Math.max(1, u.maxSta),
        knuxSpent: this.knuxSpent.has(u.team),
        refereed: !isNoDqMatch(this.match),
      },
      Math.random()
    );
    if (!play) return;
    const back = this.phase;
    this.phase = 'animating';
    const tall = u.visibleHeight;
    const boss = STAFF_NAMES[corner.managerId] ?? 'His manager';
    if (play === 'pep') {
      this.ringside.act(u.team, 'clap', 1500);
      u.sta = Math.min(u.maxSta, u.sta + MANAGER_PLAY.pepStamina);
      u.momentum = Math.min(100, u.momentum + MANAGER_PLAY.pepMomentum);
      this.logText = `${boss} fires ${u.name} up!`;
      this.showFloatingText(u.sprite.x, u.sprite.y - tall * 1.05, 'FIRED UP!', '#2ed573');
      this.emitSnapshot();
      await this.say(corner, banter('corner'), 1100);
    } else if (play === 'distract') {
      this.blind = u.team;
      this.ringside.act(u.team, 'argue', 900);
      this.logText = `${boss} distracts the referee!`;
      this.emitSnapshot();
      await this.stage.refereeTo(corner.sprite.x + corner.dir * tall * 0.9, corner.sprite.y, REF.POINT, 420, corner.dir > 0);
      this.ringside.act(u.team, 'jab', 2600);
      await this.say(corner, banter('distract'), 1000);
    } else {
      this.knuxSpent.add(u.team);
      this.knuckles.add(u.team);
      this.ringside.act(u.team, 'knux', 1400);
      this.logText = `${boss} slips ${u.name} a pair of brass knuckles!`;
      this.showFloatingText(corner.sprite.x, corner.sprite.y - corner.visibleHeight * 1.05, 'PSST!', '#ffd447');
      this.emitSnapshot();
      await this.say(corner, banter('knux'), 1100);
    }
    this.phase = back;
  }

  /** A fist is a fist: none of the Haymaker's own conditions, only a man standing in front of him. */
  private whyNotKnux(u: CombatUnit, target: CombatUnit): string | null {
    if (target.stance !== 'up') return 'He must be standing';
    return this.needs(u, MANAGER_PLAY.knuxStamina) ?? null;
  }

  private async brassKnuckles(attacker: CombatUnit, target: CombatUnit): Promise<void> {
    this.knuckles.delete(attacker.team);
    const legal = isNoDqMatch(this.match);
    const caught = attacker.team === 'player' ? this.refCatches() : this.blind !== 'rival' && Math.random() < RIVAL_CAUGHT_CHANCE;
    attacker.sta = Math.max(0, attacker.sta - MANAGER_PLAY.knuxStamina);
    const landed = await this.performMove(attacker, target, getMove('Haymaker'), { name: 'Brass Knuckles', power: MANAGER_PLAY.knuxPower, free: true });
    if (landed) target.sta = Math.max(0, target.sta - 24);
    if (caught) return this.disqualify(attacker);
    if (attacker.team === 'player' && !legal) {
      this.cheatedInMatch = true;
      gameState.recordCheatSuccess();
    }
    this.finishTurn(attacker);
  }

  /**
   * Synchronized two-wrestler choreography for unlocked Chemistry Team Moves:
   * both the active attacker and the selected partner enter the attack, combine on the target,
   * and return cleanly to their home ring positions.
   */
  private executeTeamMoveAnimation(
    attacker: CombatUnit,
    partner: CombatUnit,
    target: CombatUnit,
    move: TeamMoveDef
  ): void {
    const combinedBase = attacker.grapple * 0.72 + Math.max(partner.strike, partner.grapple) * 0.42;
    let dmg = Math.max(12, combinedBase * move.power - target.def * 0.42);
    dmg *= 1.2;

    if (attacker.tauntBuff) {
      dmg *= 1.25;
      attacker.tauntBuff = false;
    }
    if (this.crowdHype >= 100) dmg *= 1.2;
    if (target.guarding) dmg *= 0.5;

    const eff = getStyleEffectiveness([...attacker.styles, ...partner.styles], target.styles);
    const effectiveMult = eff.multiplier === 0 ? 0.35 : eff.multiplier;
    const finalDmg = softenHit(Math.max(8, Math.round(dmg * effectiveMult * (0.95 + Math.random() * 0.1))), target.maxHp);

    this.logText = `${attacker.name} & ${partner.name} hit ${move.name.toUpperCase()}!! ${finalDmg} DMG!`;
    this.emitSnapshot();

    const atkSpr = attacker.sprite;
    const partSpr = partner.sprite;
    const tgtSpr = target.sprite;
    this.stage.focus({ x: target.homeX, y: target.homeY - target.visibleHeight / 2, spread: target.visibleHeight * 1.2 });

    if (!atkSpr || !partSpr || !tgtSpr) {
      this.landTogether(attacker, target, move.name, finalDmg, move.crowdBonus);
      return;
    }

    const dir = attacker.team === 'player' ? 1 : -1;
    const baseDepth = Math.max(atkSpr.depth, partSpr.depth, tgtSpr.depth) + 12;
    const partOrigX = partner.homeX;
    const partOrigY = partner.homeY;
    const isAerialLaunch =
      move.id.includes('launchpad') || move.id.includes('doomsday') || move.id.includes('spotlight');

    atkSpr.setDepth(baseDepth + 4).setFrame(1);
    partSpr.setDepth(baseDepth + 2).setFrame(1);
    tgtSpr.setDepth(baseDepth);
    this.showFloatingText(partner.homeX, partner.homeY - 108, 'PARTNER ASSIST!', '#38d9ff');

    // Step 1: Partner rushes in to flank/set up the target while Attacker closes in
    this.tweens.add({
      targets: partSpr,
      x: target.homeX + dir * target.visibleHeight * 0.32,
      y: target.homeY,
      duration: 185,
      ease: 'Quad.easeOut',
      onStart: () => {
        partSpr.setFlipX(dir > 0);
      },
    });
    this.tweens.add({
      targets: atkSpr,
      x: target.homeX - dir * target.visibleHeight * 0.32,
      y: isAerialLaunch ? target.homeY - target.visibleHeight * 0.4 : target.homeY,
      duration: 200,
      ease: 'Quad.easeOut',
      onComplete: () => {
        // Step 2: Synchronized tandem hoist / impact!
        atkSpr.setFrame(4);
        partSpr.setFrame(4);
        tgtSpr.setFrame(POSE.FLAT);
        const liftH = Math.round(attacker.visibleHeight * (isAerialLaunch ? 1.1 : 0.95));

        this.tweens.add({
          targets: tgtSpr,
          y: target.homeY - liftH,
          duration: 180,
          ease: 'Quad.easeOut',
          onComplete: () => {
            // Step 3: Drive target into the mat together!
            this.tweens.add({
              targets: atkSpr,
              y: target.homeY,
              angle: dir * 16,
              duration: 145,
              ease: 'Cubic.easeIn',
            });
            this.tweens.add({
              targets: partSpr,
              x: target.homeX + dir * target.visibleHeight * 0.18,
              angle: -dir * 16,
              duration: 145,
              ease: 'Cubic.easeIn',
            });
            this.tweens.add({
              targets: tgtSpr,
              y: target.homeY,
              duration: 145,
              ease: 'Cubic.easeIn',
              onComplete: () => {
                sound.playSfx('sfx_slam');
                sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
                this.cameras.main.shake(240, 0.015);
                this.spawnImpactBurst(target.homeX, target.homeY - 36, 0xffd447, 26);
                this.spawnImpactBurst(target.homeX, target.homeY - 36, 0x38d9ff, 14);
                this.spawnShockwave(target.homeX, target.homeY - 8, 0xffd447);
                this.flashDamage(tgtSpr);

                // Target bounces off mat while partner smoothly returns to home slot
                this.tweens.add({
                  targets: partSpr,
                  x: partOrigX,
                  y: partOrigY,
                  angle: 0,
                  duration: 220,
                  ease: 'Quad.easeInOut',
                  onComplete: () => {
                    partSpr.setAngle(0);
                    this.applyUnitFacing(partner);
                    this.setIdleExpression(partner);
                  },
                });
                this.tweens.add({
                  targets: tgtSpr,
                  y: target.homeY - 10,
                  duration: 115,
                  yoyo: true,
                  hold: 160,
                  onComplete: () => {
                    atkSpr.setAngle(0);
                    tgtSpr.setPosition(target.homeX, target.homeY).setAngle(0);
                    this.setIdleExpression(target);
                    this.landTogether(attacker, target, move.name, finalDmg, move.crowdBonus);
                  },
                });
              },
            });
          },
        });
      },
    });
  }

  private spawnShockwave(x: number, y: number, color: number): void {
    const ring = this.add.ellipse(x, y, 36, 12, color, 0).setStrokeStyle(4, color, 0.95).setDepth(1190);
    this.tweens.add({
      targets: ring,
      scaleX: 3.6,
      scaleY: 2.8,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.add({ ...config, onComplete: () => resolve() });
    });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.time.delayedCall(ms, () => resolve());
    });
  }

  private checkBattleEnd(): boolean {
    if (this.watching || this.phase === 'victory' || this.phase === 'defeat' || this.phase === 'ending') return true;
    const winner = getMatchWinner({
      rule: this.finishRule(),
      fallWonBy: this.fallWonBy,
      playersLeft: this.players.filter((u) => !u.ko).length,
      rivalsLeft: this.rivals.filter((u) => !u.ko).length,
      lastManStanding: this.match.isRoyal,
    });
    if (!winner) {
      if (!this.match.isRoyal || this.players.some((u) => !u.ko)) return false;
      this.watching = true;
      void this.fightOnWithoutYou();
      return true;
    }
    this.phase = 'ending';
    this.firePyro();
    void this.playFinish(winner).then(() => this.conclude(winner));
    return true;
  }

  /** Pays out and shows the result, once the ending has played in the ring. */
  private stars(winner: Side): number {
    const men = winner === 'player' ? this.players : this.rivals;
    return rateMatch({
      crowdHype: this.crowdHype,
      winnerHpRatio: men.reduce((n, m) => n + m.hp, 0) / Math.max(1, men.reduce((n, m) => n + m.maxHp, 0)),
      exchanges: this.exchange,
      differentMoves: this.usedMoves.size,
      nearFalls: this.nearFalls,
    });
  }

  /** What the winner does to the man he beat, acted out before the results come up. */
  private async playMoment(kind: 'celebration' | 'humiliation'): Promise<void> {
    const hero = this.lastFall?.winner?.team === 'player' ? this.lastFall.winner : this.players.find((p) => !p.ko && !p.down);
    const loser = this.lastFall?.loser;
    if (!hero?.sprite) return;
    const h = hero.visibleHeight;
    if (kind === 'humiliation' && loser?.sprite && loser.team === 'rival') {
      const x = Phaser.Math.Clamp(this.bodyX(loser), this.ringBox.left + h * 0.6, this.ringBox.right - h * 0.6);
      loser.sprite.setVisible(true).setAlpha(1).setAngle(0).setFrame(POSE.FLAT).setPosition(x, loser.homeY).setDepth(1200);
      this.stage.focus({ x, y: loser.homeY - h * 0.5, spread: h * 1.2 });
      hero.sprite.setDepth(1202);
      await this.walk(hero, x - h * 0.3, loser.homeY + 2, 900);
      hero.sprite.setFlipX(false).setFrame(POSE.KICK);
      sound.playSfx('sfx_hit');
      await this.wait(350);
      hero.sprite.setFrame(POSE.TAUNT);
    } else {
      this.stage.focus({ x: hero.sprite.x, y: hero.sprite.y - h * 0.5, spread: h });
      hero.sprite.setFrame(POSE.OVERHEAD);
    }
    await this.say(hero, banter(kind === 'humiliation' ? 'humiliate' : 'celebrate'), 1700);
    this.stage.focus(null);
  }

  private async conclude(winner: Side): Promise<void> {
    const byDisqualification = this.wonByDisqualification;
    const byCountout = this.wonByCountout;
    const stars = this.stars(winner);
    recordMatchInjuries(gameState.data, this.players);
    if (winner === 'player') {
      this.phase = 'victory';
      sound.playSfx('sfx_victory');
      this.players.forEach((p) => {
        if (!p.ko && p.stance === 'up') p.sprite?.setFrame(POSE.TAUNT);
      });

      const totalHpLeft = this.players.reduce((s, p) => s + p.hp, 0);
      const totalMaxHp = Math.max(1, this.players.reduce((s, p) => s + p.maxHp, 0));
      const participatedIds = this.players
        .filter((p) => p.activeSlot >= 0 || p.hp < p.maxHp || p.sta < p.maxSta)
        .map((p) => p.templateId);
      const koPlayerIds = this.players.filter((p) => p.ko).map((p) => p.templateId);
      const reward = gameState.applyMatchVictory(this.match, {
        totalTurns: Math.max(1, this.totalTurns),
        totalMoves: Math.max(1, this.totalOffensiveMoves),
        crowdHype: this.crowdHype,
        remainingHpRatio: totalHpLeft / totalMaxHp,
        eliminations: this.gauntletEliminations,
        participatedIds,
        koPlayerIds,
        pinSavedIds: Array.from(this.pinSavedIds),
        cheatedInMatch: this.cheatedInMatch,
        byDisqualification,
        byCountout,
        stars,
      });

      const postMatchMoment = gameState.rollPostMatchMoment();

      // If player won a championship belt, immediately update their sprite to physically wear the Gold Belt!
      if (this.match.titleTier) {
        this.players.forEach((p) => {
          const hasBelt = gameState.isWrestlerChampion(p.templateId);
          ensureWrestlerTexture(this, p.spriteKey, gameState.inStableGear(p.templateId, p.appearance), undefined, true, hasBelt);
          p.sprite?.setTexture(p.spriteKey, p.stance === 'down' ? POSE.FLAT : POSE.TAUNT);
        });
      }

      await this.playMoment(postMatchMoment.kind);

      this.logText = this.match.isGauntlet
        ? this.match.isRoyal
          ? 'BATTLE ROYAL WINNER!! LAST MAN STANDING!!'
          : `GAUNTLET WINNER!! ALL ${this.rivals.length} RIVALS ELIMINATED!!`
        : byDisqualification
        ? `YOU WIN BY DISQUALIFICATION!${this.match.titleTier ? ' TITLES DO NOT CHANGE HANDS ON A DQ!' : ''}`
        : byCountout && this.match.titleTier
        ? 'YOU WIN BY COUNT-OUT! THE CHAMPION KEEPS THE TITLE!'
        : this.match.titleTier
        ? `NEW ${this.match.titleTier.toUpperCase()} CHAMPIONS!! ${gameState.data.stableName} CLAIMS THE BELT!!`
        : `VICTORY!! ${this.match.name.toUpperCase()} WON!`;

      this.emitSnapshot({
        victory: true,
        isDQ: byDisqualification,
        finishText: this.finishText,
        cashEarned: reward.cashEarned,
        xpEarned: reward.xpEarned,
        levelUps: reward.levelUps,
        isChampionship: Boolean(this.match.isChampionship) && !byDisqualification && !byCountout,
        isGauntlet: Boolean(this.match.isGauntlet),
        eliminations: this.gauntletEliminations,
        popSummary: reward.popSummary,
        postMatchMoment,
      });
      return;
    }

    {
      this.phase = 'defeat';
      const caught = this.wonByDisqualification;
      const defeatStakes = gameState.applyMatchDefeat(this.match, { byDisqualification: caught, byCountout: this.wonByCountout });
      this.logText = `DEFEATED! Lost $${defeatStakes.cashLost}${
        defeatStakes.departedWrestlerName ? ` & ${defeatStakes.departedWrestlerName} quit the stable!` : '!'
      }`;
      this.emitSnapshot({
        victory: false,
        isDQ: caught,
        finishText: this.finishText,
        cashEarned: 0,
        xpEarned: 0,
        levelUps: [],
        isChampionship: false,
        isGauntlet: Boolean(this.match.isGauntlet),
        eliminations: this.gauntletEliminations,
        defeatStakes,
      });
    }
  }

  returnToDojo(): void {
    gameState.activeMatchId = null;
    gameState.pendingMatch = null;
    gameState.screen = 'playing';
    this.scene.start('DojoScene');
    sound.playBgm('bgm_dojo');
    this.game.events.emit('battle-ended');
  }

  private addCrowdHype(delta: number): void {
    // no crowd at a brawl: nobody to cheer, no hype bonus
    if (isBrawl(this.match)) return;
    this.crowdHype = Phaser.Math.Clamp(this.crowdHype + delta, 0, 100);
  }

  private flashDamage(sprite: Phaser.GameObjects.Sprite): void {
    sprite.setTint(0xff8a8a);
    this.time.delayedCall(120, () => {
      if (sprite.active) sprite.clearTint();
    });
  }

  private spawnImpactBurst(x: number, y: number, color: number, count: number): void {
    const emitter = this.add.particles(x, y, 'px_spark', {
      speed: { min: 90, max: 340 },
      scale: { start: 0.6, end: 0 },
      tint: [color, 0xffffff],
      lifespan: 340,
      quantity: count,
      emitting: false,
    });
    emitter.setDepth(1500);
    emitter.explode(count);
    this.time.delayedCall(400, () => emitter.destroy());
  }

  /** Fountains off the far turnbuckles, to open and close a big match. */
  private firePyro(): void {
    const bought = gameState.data.purchasedClosetUpgrades.includes('pyro_walkout');
    if (this.match.areaMatchType || (this.match.venueId !== 'stadium' && !bought)) return;
    const { postLeft, postRight, postY } = this.stage.ring;
    [postLeft, postRight].forEach((x) => {
      const emitter = this.add.particles(x, postY, 'px_spark', {
        speed: { min: 180, max: 360 },
        angle: { min: 258, max: 282 },
        gravityY: 420,
        scale: { start: 0.5, end: 0 },
        tint: [0xffd447, 0xff9f43, 0xffffff],
        lifespan: 700,
        frequency: 25,
        quantity: 3,
        duration: PYRO_MS,
      });
      emitter.setDepth(4);
      this.time.delayedCall(PYRO_MS + 800, () => emitter.destroy());
    });
  }

  /** A Supernatural man's hit: a skull rises off it, and now and then he says something to chill the blood. */
  private haunt(u: CombatUnit, x: number, y: number): void {
    const skull = this.add
      .text(x, y, '\u2620', { fontSize: `${Math.round(u.visibleHeight * 0.32)}px`, color: '#e9e4ff' })
      .setOrigin(0.5)
      .setDepth(950)
      .setAlpha(0.95);
    this.tweens.add({ targets: skull, y: y - u.visibleHeight * 0.6, alpha: 0, scale: 1.6, duration: 1100, ease: 'Quad.easeOut', onComplete: () => skull.destroy() });
    if (Math.random() < 0.35) void this.say(u, banter('spooky'), 1300);
  }

  /** Supernatural men trail a low purple mist, thicker while they move. */
  private mistAt = new Map<string, { x: number; due: number }>();
  private mist(now: number): void {
    for (const u of [...this.players, ...this.rivals]) {
      const s = u.sprite;
      if (!s || u.ko || !s.visible || !u.styles.includes('Supernatural')) continue;
      const last = this.mistAt.get(u.uid) ?? { x: s.x, due: 0 };
      const moving = Math.abs(s.x - last.x) > 0.5;
      if (now < last.due) {
        last.x = s.x;
        this.mistAt.set(u.uid, last);
        continue;
      }
      this.mistAt.set(u.uid, { x: s.x, due: now + (moving ? 70 : 420) });
      const w = u.visibleHeight * (0.18 + Math.random() * 0.12);
      const puff = this.add
        .ellipse(s.x + (Math.random() - 0.5) * u.visibleHeight * 0.3, s.y - 2, w, w * 0.45, 0x8b5cf6, moving ? 0.32 : 0.18)
        .setDepth(s.depth - 0.5);
      this.tweens.add({ targets: puff, y: puff.y - u.visibleHeight * 0.12, scaleX: 1.8, scaleY: 1.5, alpha: 0, duration: 900 + Math.random() * 500, onComplete: () => puff.destroy() });
    }
  }

  private showFloatingText(x: number, y: number, text: string, color: string): void {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#090b16',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setScale(1 / this.stage.zoom)
      .setDepth(1600);
    this.tweens.add({
      targets: txt,
      y: y - 42 / this.stage.zoom,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private emitSnapshot(result?: BattleUISnapshot['result']): void {
    const activeUnit = this.getUnit(this.activeUnitUid);
    const unlockedTeamMove =
      activeUnit?.team === 'player' ? this.getBestUnlockedTeamMoveForUnit(activeUnit) : null;

    let areaMechanicStatus: string | undefined;
    if (this.outside.size > 0) {
      const limit = countLimit(this.match);
      areaMechanicStatus = limit === null ? 'RINGSIDE' : `COUNT ${this.ringCount}/${limit}`;
    } else if (this.match.areaMatchType === 'vault_heist') {
      areaMechanicStatus =
        this.bankTurnsLeft > 0
          ? `LOCKDOWN IN ${this.bankTurnsLeft}`
          : 'LOCKDOWN!';
    }

    const snap: BattleUISnapshot = {
      match: this.match,
      phase: this.phase,
      finishCall: this.finishCall,
      exchange: this.exchange,
      activeUnitUid: this.activeUnitUid,
      players: this.players,
      rivals: this.rivals,
      crowdHype: this.crowdHype,
      logText: this.logText,
      gauntletEliminations: this.rivals.filter((r) => r.ko).length,
      gauntletTotal: this.match.isGauntlet ? this.rivals.length : 0,
      areaMechanicStatus,
      bankTurnsLeft: this.match.areaMatchType === 'vault_heist' ? this.bankTurnsLeft : undefined,
      unlockedTeamMove,
      result,
    };
    this.game.events.emit('battle-ui-update', snap);
  }

  /** The near ropes go faint while a move plays, so they do not cut across the men doing it. */
  private clearTheRopes(): void {
    const ropes = this.frontRopes;
    if (ropes) ropes.setAlpha(Phaser.Math.Linear(ropes.alpha, this.stage.playing ? 0.2 : 1, 0.15));
  }

  /** Keeps each shadow on the mat under the middle of the body, however far it is lifted or turned. */
  private trackShadows(): void {
    for (const u of [...this.players, ...this.rivals]) {
      if (!u.sprite?.visible || !u.shadow) continue;
      if (!this.stage.playing) u.groundY = undefined;
      const lean = Math.sin(u.sprite.rotation) * u.visibleHeight * 0.5;
      u.shadow.setPosition(u.sprite.x + lean, solesY(u.sprite, u.groundY ?? u.homeY));
    }
  }

  /** Points at whoever you are controlling, so nobody has to read a label to find him. */
  private trackTurnArrow(): void {
    const u = this.phase === 'player_menu' ? this.getUnit(this.activeUnitUid) : undefined;
    if (!u?.sprite || u.team !== 'player') {
      this.turnArrow?.setVisible(false);
      this.targetArrow?.setVisible(false);
      return;
    }
    if (!this.turnArrow?.active) {
      this.turnArrow = this.add
        .triangle(0, 0, 0, 0, 20, 0, 10, 13, 0xffd447)
        .setStrokeStyle(2, 0x0b1024)
        .setDepth(1100);
    }
    const bob = Math.sin(this.time.now / 170) * 3;
    const foe = this.getUnit(this.aimedAt);
    if (!this.targetArrow?.active) {
      this.targetArrow = this.add.triangle(0, 0, 0, 0, 20, 0, 10, 13, 0xff4757).setStrokeStyle(2, 0x0b1024).setDepth(1100);
    }
    this.targetArrow
      .setVisible(Boolean(foe?.sprite && !foe.ko))
      .setPosition(foe ? this.bodyX(foe) : 0, foe?.sprite ? foe.sprite.y - foe.visibleHeight * (foe.stance === 'down' ? 0.45 : 1.05) - 8 : 0);
    this.turnArrow.setVisible(true).setPosition(u.sprite.x, u.sprite.y - u.visibleHeight * 1.05 - 8 + bob);
  }

  update(_time: number, delta: number): void {
    if (!this.hasValidMatch || !this.match) return;
    const dt = Math.min(delta, 50) / 1000;
    this.stage.update(delta);
    if (this.phase !== 'animating') {
      [...this.players, ...this.rivals].forEach((u, i) => {
        if (u.sprite && !u.ko && u.stance === 'up' && !u.climbing && !this.tweens.isTweening(u.sprite)) breathe(u.sprite, _time, i * 1.3, condition(u));
      });
    }
    this.stage.carryWeapons([...this.players, ...this.rivals]);
    this.mist(_time);
    this.trackShadows();
    this.clearTheRopes();
    this.trackTurnArrow();
  }
}
