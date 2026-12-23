import Phaser from 'phaser';
import {
  climbChance,
  type Condition,
  CRASH_DAMAGE,
  crashChance,
  DOWN_CHANCES,
  type FinishRule,
  GET_UP_HP_RATIO,
  getFinishRule,
  getMatchWinner,
  isNoDqMatch,
  pinChance,
  pullDownChance,
  type Quality,
  RIVAL_CAUGHT_CHANCE,
  rivalCheatChance,
  rivalEdge,
  ropeBreakChance,
  type Side,
  softenHit,
  LAUNCH_HIT_CAP,
  reversalChance,
  tapOutChance,
  throwOutChance,
} from '../systems/matchRules';
import { FREE_STRIKES, WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../data/roster';
import { getStyleEffectiveness } from '../data/styles';
import { sound } from '../systems/audio';
import { ensureWrestlerTexture, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { POSE } from '../systems/paperDoll';
import {
  gameState,
  type DefeatStakesSummary,
  type MatchPopularitySummary,
} from '../systems/gameState';
import { applyPinSave, getUnlockedTeamMoves } from '../systems/relationships';
import { pickCompetingAmbushCandidate, type AmbushCandidate } from '../systems/worldSimulation';
import type { InjuryKind, InventoryState, MatchDef, MoveDef, TeamMoveDef, WrestlerAppearance, WrestlingStyle } from '../types';

type HoldOutcome = 'none' | 'tap' | 'rope_break';

const CLIMB_STAMINA = 14;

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
  climbing: boolean; // halfway up the steel cage
  signatureIsHold?: boolean;
  neckInjury: boolean;
  loyalty: number;
  injury: InjuryKind | null; // Random mid-match injury locking a move
  activeSlot: number; // 0..activeSlots-1 if in-ring, -1 if KO'd or waiting Gauntlet entrant
  moves: MoveDef[];
  signatureName?: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Ellipse;
  /** Mat line the wrestler is over while he is out of his own spot. */
  groundY?: number;
  homeX: number;
  homeY: number;
}

export interface BattleUISnapshot {
  match: MatchDef;
  phase: 'intro' | 'player_menu' | 'timing' | 'animating' | 'victory' | 'defeat';
  roundNumber: number;
  activeUnitUid: string | null;
  players: CombatUnit[];
  rivals: CombatUnit[];
  crowdHype: number;
  logText: string;
  gauntletEliminations: number;
  gauntletTotal: number;
  areaMechanicStatus?: string;
  groceryPropsLeft?: number;
  bankTurnsLeft?: number;
  unlockedTeamMove?: {
    partnerUid: string;
    partnerName: string;
    chemistry: number;
    tier: number;
    tierLabel: string;
    move: TeamMoveDef;
  } | null;
  timing?: {
    moveName: string;
    isCheat?: boolean;
    pos: number; // 0..1
    goodStart: number;
    goodEnd: number;
    perfStart: number;
    perfEnd: number;
  };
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
const ARENA_RING_BOUNDS: Record<
  string,
  { matLeft: number; matRight: number; matTop: number; matBottom: number; topRopeY: number; postX: number; postTopY: number }
> = {
  arena_indie: { matLeft: 0.19, matRight: 0.81, matTop: 0.76, matBottom: 0.93, topRopeY: 0.478, postX: 0.145, postTopY: 0.45 },
  arena_warehouse: { matLeft: 0.19, matRight: 0.81, matTop: 0.75, matBottom: 0.85, topRopeY: 0.57, postX: 0.237, postTopY: 0.555 },
  arena_stadium: { matLeft: 0.19, matRight: 0.81, matTop: 0.73, matBottom: 0.86, topRopeY: 0.575, postX: 0.27, postTopY: 0.52 },
};

// Layout works in the original 118px-tall wrestler; WRESTLER_SPRITE_UNIT converts to painted frames
const OPAQUE_WRESTLER_PX = 118;

// How far up the cage a climber hangs, as a share of his own height
const CLIMB_HEIGHT = 0.45;

export function getInjuryLabel(injury: InjuryKind): string {
  switch (injury) {
    case 'sprained_wrist':
      return 'SPRAINED WRIST (Strike Locked)';
    case 'tweaked_back':
      return 'TWEAKED BACK (Grapple 1 Locked)';
    case 'sore_shoulder':
      return 'SORE SHOULDER (Finisher Locked)';
    case 'bruised_ribs':
      return 'BRUISED RIBS (Taunt Locked)';
  }
}

export class BattleScene extends Phaser.Scene {
  private match!: MatchDef;
  private hasValidMatch = false;
  private lastVisibleH = 420;
  private lastTopHudSafeY = 112;
  private layoutEventHandler?: () => void;
  private bgImage!: Phaser.GameObjects.Image;
  private areaBackdropGraphics: Phaser.GameObjects.Graphics | null = null;
  private cageGraphics: Phaser.GameObjects.Graphics | null = null;
  private players: CombatUnit[] = [];
  private rivals: CombatUnit[] = [];
  private turnQueue: string[] = [];
  private activeUnitUid: string | null = null;
  private phase: BattleUISnapshot['phase'] = 'intro';
  private roundNumber = 1;
  private turnsInCurrentRound = 0;
  private totalTurns = 0;
  private totalOffensiveMoves = 0;
  private crowdHype = 20;
  private logText = '';
  private ambushTriggered = false;
  private cheatedInMatch = false;
  private turnArrow?: Phaser.GameObjects.Triangle;
  private fallWonBy: Side | null = null;
  private wonByDisqualification = false;
  private finishText = '';
  private gauntletEliminations = 0;
  /** Where the ropes and the top turnbuckle are on screen. */
  private ring = { left: 0, right: 0, postLeft: 0, postRight: 0, postY: 0 };
  private groceryPropsLeft = 3;
  private bankTurnsLeft = 6;
  private bankAlarmTriggered = false;
  private resizeHandler?: () => void;
  private pyroTimer = 0;
  private pinSavedIds = new Set<string>();

  // Timing bar state (shared by Signature Grapples, Hardcore Weapons & Cheat Challenges)
  private timingActive = false;
  private timingMode: 'grapple' | 'cheat_strike' | 'cheat_pin' | 'weapon_legal' | 'weapon_illegal' = 'grapple';
  private recentMoves = new Map<string, string[]>();
  private strikeCount = new Map<string, number>();
  private timingPos = 0;
  private timingDir = 1;
  private timingSpeed = 1.45;
  private timingMove: MoveDef | null = null;
  private timingWeaponUid: string | null = null;
  private timingAttacker: CombatUnit | null = null;
  private timingPartner: CombatUnit | null = null;
  private timingTarget: CombatUnit | null = null;
  private curGoodStart = 0.28;
  private curGoodEnd = 0.72;
  private curPerfStart = 0.43;
  private curPerfEnd = 0.57;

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
    this.roundNumber = 1;
    this.groceryPropsLeft = 3;
    this.bankTurnsLeft = 6;
    this.bankAlarmTriggered = false;
    this.turnsInCurrentRound = 0;
    this.recentMoves.clear();
    this.totalTurns = 0;
    this.totalOffensiveMoves = 0;
    this.crowdHype = gameState.data.activeManagerId === 'glamour_gus' ? 35 : 20;
    this.ambushTriggered = false;
    this.cheatedInMatch = false;
    this.fallWonBy = null;
    this.wonByDisqualification = false;
    this.finishText = '';
    this.gauntletEliminations = 0;
    this.pinSavedIds.clear();
    this.timingActive = false;
    this.timingMode = 'grapple';
    this.timingMove = null;
    this.timingWeaponUid = null;
    this.timingAttacker = null;
    this.timingPartner = null;
    this.timingTarget = null;
    this.pyroTimer = 0;
    this.areaBackdropGraphics = null;
    this.cageGraphics = null;
    gameState.activeMatchId = this.match.id;
    gameState.screen = 'battle';
  }

  create(): void {
    if (!this.hasValidMatch || !this.match) {
      return;
    }
    this.cameras.main.setBackgroundColor('#090b16');

    // Arena Background
    this.bgImage = this.add.image(0, 0, this.match.bgKey).setOrigin(0.5, 0.5).setDepth(0);

    // Build Player Stable units strictly matching the booked match format (no apron/tag bench)
    const roster = gameState.getActiveRoster();
    const playerMaxSlots = Math.max(1, this.match.playerSlots ?? this.match.activeSlots);
    const rivalMaxSlots = Math.max(1, this.match.rivalSlots ?? this.match.activeSlots);
    const matchPlayers = roster.slice(0, playerMaxSlots);
    const teamTint = gameState.getTeamTint();
    const teamOverrideHex =
      teamTint !== null ? `#${teamTint.toString(16).padStart(6, '0')}` : undefined;
    const coachKowalPenalty = gameState.data.activeManagerId === 'coach_kowal' ? 0.8 : 1.0;

    matchPlayers.forEach((w, idx) => {
      const tpl = WRESTLER_TEMPLATES[w.id] ?? WRESTLER_TEMPLATES.rocco;
      const hasBelt = gameState.isWrestlerChampion(w.id);
      ensureWrestlerTexture(this, tpl.spriteKey, tpl.appearance, teamOverrideHex, true, hasBelt);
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
        climbing: false,
        neckInjury: w.neckInjury,
        loyalty: w.loyalty,
        injury: null,
        activeSlot: idx,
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
      const app = r.appearance ?? tpl?.appearance ?? WRESTLER_TEMPLATES.rocco.appearance;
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
        climbing: false,
        neckInjury: false,
        loyalty: 100,
        injury: null,
        activeSlot: idx < rivalMaxSlots ? idx : -1,
        moves: tpl?.moves ?? [],
        signatureName: r.signatureName,
        signatureIsHold: r.signatureIsHold,
        homeX: 0,
        homeY: 0,
      });
    });

    this.spawnAllUnitSprites();
    this.layoutArena();

    this.resizeHandler = () => this.layoutArena();
    this.layoutEventHandler = () => this.layoutArena();
    this.scale.on('resize', this.resizeHandler);
    this.game.events.on('battle-ui-layout', this.layoutEventHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
      if (this.layoutEventHandler) {
        this.game.events.off('battle-ui-layout', this.layoutEventHandler);
      }
    });

    sound.playBgm(this.match.bgmKey as 'bgm_battle' | 'bgm_boss');
    sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
    if (gameState.data.purchasedClosetUpgrades.includes('pyro_walkout')) {
      this.spawnPyroBurst();
    }

    this.logText = this.match.isGauntlet
      ? `DING! DING! 20-MAN GAUNTLET! THROW THEM OVER THE TOP ROPE!`
      : this.match.isJailbreakRiot
      ? `SIRENS BLARING!! JAILBREAK RIOT! SMASH THE GUARDS TO BUST THE CELL OPEN!`
      : `DING! DING! ${this.match.name.toUpperCase()} — ROUND 1!`;
    this.emitSnapshot();

    // Long enough to read how the match is won; tapping the card starts it sooner
    this.time.delayedCall(3200, () => this.ringBell());
  }

  ringBell(): void {
    if (this.phase !== 'intro') return;
    this.phase = 'animating';
    sound.playSfx('sfx_bell');
    this.emitSnapshot();
    this.time.delayedCall(350, () => this.startRoundTurns());
  }

  private spawnAllUnitSprites(): void {
    const createFor = (u: CombatUnit) => {
      u.shadow = this.add.ellipse(0, 0, 74, 20, 0x000000, 0.48).setDepth(5);
      u.sprite = this.add.sprite(0, 0, u.spriteKey, 0).setOrigin(0.5, 1).setDepth(25);
      this.applyUnitFacing(u);
    };
    this.players.forEach(createFor);
    this.rivals.forEach(createFor);
  }

  private applyUnitFacing(u: CombatUnit): void {
    if (!u.sprite) return;
    // All modular wrestler sprites natively face RIGHT; rivals flipX to face LEFT!
    u.sprite.setFlipX(u.team === 'rival');
  }

  /** How high a climber hangs. Short screens have less room before his head leaves the top. */
  private climbRise(u: CombatUnit): number {
    const room = u.homeY - u.visibleHeight * 1.12 - this.lastTopHudSafeY;
    return Phaser.Math.Clamp(room, u.visibleHeight * 0.16, u.visibleHeight * CLIMB_HEIGHT);
  }

  /** Where he waits between turns: his own spot, flat inside the screen edges, or up the cage. */
  private restingSpot(u: CombatUnit): { x: number; y: number } {
    if (u.climbing) return { x: u.homeX, y: u.homeY - this.climbRise(u) };
    if (!u.down) return { x: u.homeX, y: u.homeY };
    const reach = Math.ceil(u.visibleHeight * 0.62) + 4;
    return {
      x: Phaser.Math.Clamp(u.homeX, reach, Math.max(reach, this.scale.width - reach)),
      y: u.homeY,
    };
  }

  private setIdleExpression(u: CombatUnit): void {
    if (!u.sprite || u.ko) return;
    if (u.down) {
      u.sprite.setAngle(0).setFrame(POSE.FLAT);
      return;
    }
    if (u.climbing) {
      u.sprite.setAngle(0).setFrame(POSE.OVERHEAD);
      return;
    }
    // Frame 6 = exhausted (panting/sweating) when low stamina; Frame 0 = normal determined idle
    u.sprite.setFrame(u.sta / Math.max(1, u.maxSta) <= 0.28 ? 6 : 0);
  }

  private drawSpecialAreaBackdrop(w: number, h: number, visibleH: number): void {
    if (!this.match.areaMatchType) {
      this.areaBackdropGraphics?.clear();
      this.bgImage?.setVisible(true);
      return;
    }
    this.bgImage?.setVisible(false);
    if (!this.areaBackdropGraphics) {
      this.areaBackdropGraphics = this.add.graphics().setDepth(1);
    }
    const g = this.areaBackdropGraphics;
    g.clear();

    if (this.match.areaMatchType === 'street_fight') {
      // Night city street, brick buildings, neon lights, asphalt road
      g.fillStyle(0x10172a, 1);
      g.fillRect(0, 0, w, visibleH * 0.45);
      g.fillStyle(0x3b2421, 1);
      g.fillRect(0, visibleH * 0.14, w * 0.28, visibleH * 0.36);
      g.fillStyle(0x1e293b, 1);
      g.fillRect(w * 0.3, visibleH * 0.08, w * 0.38, visibleH * 0.42);
      g.fillStyle(0x2d2238, 1);
      g.fillRect(w * 0.7, visibleH * 0.15, w * 0.3, visibleH * 0.35);
      // Glowing windows
      g.fillStyle(0xffd447, 0.75);
      for (let bx = 30; bx < w - 30; bx += 56) {
        g.fillRect(bx, visibleH * 0.22, 18, 22);
        g.fillRect(bx, visibleH * 0.32, 18, 22);
      }
      // Sidewalk & Asphalt Street
      g.fillStyle(0x64748b, 1);
      g.fillRect(0, visibleH * 0.48, w, visibleH * 0.12);
      g.fillStyle(0x1f2430, 1);
      g.fillRect(0, visibleH * 0.6, w, h - visibleH * 0.6);
      g.fillStyle(0xffd447, 0.85);
      for (let x = 20; x < w; x += 70) {
        g.fillRect(x, visibleH * 0.76, 40, 7);
      }
    } else if (this.match.areaMatchType === 'cellblock_brawl') {
      // County Jail cellblock walls & iron bars
      g.fillStyle(0x1e2430, 1);
      g.fillRect(0, 0, w, h);
      if (this.match.isJailbreakRiot) {
        // Emergency Jailbreak Riot red/blue siren lighting!
        g.fillStyle(0xff2e44, 0.22);
        g.fillRect(0, 0, w * 0.5, visibleH * 0.56);
        g.fillStyle(0x2563eb, 0.22);
        g.fillRect(w * 0.5, 0, w * 0.5, visibleH * 0.56);
      }
      g.fillStyle(0x2d3545, 1);
      g.fillRect(0, visibleH * 0.56, w, h - visibleH * 0.56);
      g.lineStyle(6, 0x64748b, 0.9);
      for (let x = 28; x < w; x += 40) {
        g.lineBetween(x, 0, x, visibleH * 0.56);
      }
      g.lineStyle(8, 0x475569, 1);
      g.lineBetween(0, visibleH * 0.28, w, visibleH * 0.28);
      g.lineBetween(0, visibleH * 0.56, w, visibleH * 0.56);
    } else if (this.match.areaMatchType === 'vault_heist') {
      // Metro Bank marble hall & giant steel/gold vault door
      g.fillStyle(0x172540, 1);
      g.fillRect(0, 0, w, visibleH * 0.54);
      // Giant round vault door center
      g.fillStyle(0x475569, 1);
      g.fillCircle(w / 2, visibleH * 0.32, Math.min(w, visibleH) * 0.24);
      g.lineStyle(8, 0xffd447, 1);
      g.strokeCircle(w / 2, visibleH * 0.32, Math.min(w, visibleH) * 0.24);
      g.lineStyle(5, 0xfbbf24, 1);
      g.strokeCircle(w / 2, visibleH * 0.32, Math.min(w, visibleH) * 0.14);
      // Marble floor + red carpet
      g.fillStyle(0xcbd5e1, 1);
      g.fillRect(0, visibleH * 0.54, w, h - visibleH * 0.54);
      g.fillStyle(0x991b1b, 0.85);
      g.fillRect(w * 0.22, visibleH * 0.54, w * 0.56, h - visibleH * 0.54);
    } else if (this.match.areaMatchType === 'supermarket_brawl') {
      // Supermarket shelves & bright tiled aisle
      g.fillStyle(0x14532d, 1);
      g.fillRect(0, 0, w, visibleH * 0.54);
      const colors = [0xea580c, 0x2563eb, 0xeab308, 0xdc2626, 0x16a34a];
      for (let sx = 24; sx < w - 24; sx += 44) {
        g.fillStyle(colors[(sx / 44) % colors.length | 0], 1);
        g.fillRect(sx, visibleH * 0.16, 30, 26);
        g.fillRect(sx, visibleH * 0.28, 30, 26);
        g.fillRect(sx, visibleH * 0.4, 30, 26);
      }
      g.fillStyle(0xe2e8f0, 1);
      g.fillRect(0, visibleH * 0.54, w, h - visibleH * 0.54);
      g.lineStyle(2, 0xcbd5e1, 0.8);
      for (let x = 0; x < w; x += 64) {
        g.lineBetween(x, visibleH * 0.54, x, h);
      }
    }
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
    this.lastVisibleH = visibleH;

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

    this.drawSpecialAreaBackdrop(w, h, visibleH);

    const bounds = ARENA_RING_BOUNDS[this.match.bgKey] ?? ARENA_RING_BOUNDS.arena_indie;
    let bgLeft = 0;
    let bgTop = 0;
    let bgW = w;
    let bgH = h;

    if (this.bgImage && !this.match.areaMatchType) {
      // Fill only the space above the command panel, so the painted mat is never hidden behind it
      const artBottom = measuredBottomReserve > 0 ? h - measuredBottomReserve + 24 : visibleH;
      const s = Math.max(w / this.bgImage.width, artBottom / this.bgImage.height);
      bgW = this.bgImage.width * s;
      bgH = this.bgImage.height * s;
      const centerY = artBottom - bgH / 2;
      this.bgImage.setScale(s).setPosition(w / 2, centerY);
      bgLeft = w / 2 - bgW / 2;
      bgTop = centerY - bgH / 2;
    }

    const rawMatLeftX = this.match.areaMatchType ? w * 0.14 : bgLeft + bgW * bounds.matLeft;
    const rawMatRightX = this.match.areaMatchType ? w * 0.86 : bgLeft + bgW * bounds.matRight;
    const minLeftX = w * 0.06;
    const maxRightX = w * 0.94;
    const clampedSpan = Math.max(1, maxRightX - minLeftX);
    const matLeftX = Phaser.Math.Clamp(rawMatLeftX, minLeftX, maxRightX);
    const matRightX = Phaser.Math.Clamp(rawMatRightX, matLeftX, maxRightX);
    const matW = Math.min(clampedSpan, Math.max(Math.min(220, clampedSpan), matRightX - matLeftX));

    // Reserve extra bottom margin above the command panel so feet AND pinned horizontal bodies stay uncovered
    const pinBottomMargin = isPortraitPhone ? 28 : 20;
    const maxMatBottomY = Math.max(topHudSafeY + 92, visibleH - pinBottomMargin);
    const rawMatBottomY = this.match.areaMatchType
      ? visibleH * 0.90
      : Math.min(maxMatBottomY, bgTop + bgH * bounds.matBottom);
    const matBottomY = Math.min(maxMatBottomY, Math.max(topHudSafeY + 92, rawMatBottomY));

    const minMatH = isPortraitPhone ? 44 : 56;
    const rawMatTopY = this.match.areaMatchType ? visibleH * 0.62 : bgTop + bgH * bounds.matTop;
    const minMatTopY = Math.min(matBottomY - minMatH, topHudSafeY + (isPortraitPhone ? 62 : 70));
    const matTopY = Math.min(matBottomY - minMatH, Math.max(minMatTopY, rawMatTopY));

    const topRopeScreenY = this.match.areaMatchType
      ? visibleH * 0.42
      : Math.max(topHudSafeY + 6, Math.min(matTopY - 30, bgTop + bgH * bounds.topRopeY));
    const matH = Math.max(minMatH, matBottomY - matTopY);
    const matMidY = (matTopY + matBottomY) * 0.5;

    // Steel Cage surround when in a Steel Cage stipulation match (from clamped values)
    if (this.match.isSteelCage) {
      if (!this.cageGraphics) {
        this.cageGraphics = this.add.graphics().setDepth(19);
      }
      const cg = this.cageGraphics;
      cg.clear();
      const cageTop = Math.max(54, topRopeScreenY - visibleH * 0.25);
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

    this.ring = {
      left: matLeftX,
      right: matRightX,
      // On a narrow screen the painted corner is out of view, so he climbs the ropes at the edge instead
      postLeft: Math.max(minLeftX + 14, bgLeft + bgW * bounds.postX),
      postRight: Math.min(maxRightX - 14, bgLeft + bgW * (1 - bounds.postX)),
      postY: bgTop + bgH * bounds.postTopY,
    };

    const placeTeam = (units: CombatUnit[], isPlayer: boolean) => {
      const activeUnits = units.filter((u) => u.activeSlot >= 0 && !u.ko);
      const benchUnits = units.filter((u) => u.activeSlot < 0 && !u.ko);
      const count = Math.max(1, activeUnits.length);

      activeUnits.forEach((u, activeIdx) => {
        const slot = activeIdx;
        // Short landscape phones: stand wider apart so the turn banner fits between the heads
        const inset = matW * (h < 500 ? 0.2 : 0.28);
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

        // Clamp vertical feet inside [matTopY, matBottomY]
        yPos = Phaser.Math.Clamp(yPos, matTopY, matBottomY);

        const maxHeadroom = Math.max(60, yPos - topHudSafeY);
        const widthBudget = (matW / (count >= 3 ? 340 : count === 2 ? 290 : 245)) * OPAQUE_WRESTLER_PX;
        const desiredVisibleH = Math.min(
          maxHeadroom,
          Math.min(visibleH * (h < 500 ? 0.6 : 0.44), widthBudget) * (u.heightScale ?? 1.0)
        );
        const unitScale = Phaser.Math.Clamp(desiredVisibleH / OPAQUE_WRESTLER_PX, 0.56, 2.6);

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
          u.sprite.setVisible(true).setAlpha(1).setAngle(0).setScale(unitScale * WRESTLER_SPRITE_UNIT);
          if (this.phase !== 'animating') {
            this.setIdleExpression(u);
            const rest = this.restingSpot(u);
            u.sprite.setPosition(rest.x, rest.y);
            u.shadow.setPosition(u.homeX, u.homeY - 6);
          }
          u.shadow.setVisible(true).setScale(unitScale * 0.55);
          u.sprite.setDepth(25 + Math.round(u.homeY));
          u.shadow.setDepth(20 + Math.round(u.homeY));
        }
      });

      // Hide any queued/inactive units (e.g., waiting Gauntlet entrants); no apron/tag bench
      benchUnits.forEach((u) => {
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
  }

  private getUnit(uid: string | null): CombatUnit | undefined {
    if (!uid) return undefined;
    return this.players.find((u) => u.uid === uid) ?? this.rivals.find((u) => u.uid === uid);
  }

  private startRoundTurns(): void {
    if (this.checkBattleEnd()) return;

    // Random competing stable ambush on Round 2+ (much higher rate when Champion!)
    const ambushChance = gameState.data.champion ? 0.62 : 0.28;
    if (
      !this.match.isGauntlet &&
      !this.match.isDoubleCross &&
      !this.ambushTriggered &&
      this.roundNumber >= 2 &&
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
          this.time.delayedCall(1100, () => this.startRoundTurns());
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
    this.turnQueue = active.map((u) => u.uid);
    this.advanceTurn();
  }

  private triggerCompetingStableAmbush(candidate: AmbushCandidate): void {
    this.phase = 'animating';
    const ambusherTpl = WRESTLER_TEMPLATES[candidate.wrestlerId];
    const activePlayers = this.players.filter((p) => !p.ko && !p.down && p.activeSlot >= 0);
    const victim = activePlayers[Math.floor(Math.random() * activePlayers.length)];

    if (!victim || !ambusherTpl) {
      this.startRoundTurns();
      return;
    }

    sound.playSfx('sfx_bell');
    sound.playSfx('sfx_crowd_pop', { volume: 0.8 });
    this.logText = `AMBUSH!! ${candidate.stableName} RUNS IN! ${ambusherTpl.name} blindsides ${victim.name}!`;
    this.addCrowdHype(16);
    this.emitSnapshot();

    ensureWrestlerTexture(this, ambusherTpl.spriteKey, ambusherTpl.appearance);
    const spr = this.add
      .sprite(this.scale.width + 60, victim.homeY, ambusherTpl.spriteKey, 3)
      .setOrigin(0.5, 1)
      .setScale(victim.sprite?.scaleX ?? 1.45 * WRESTLER_SPRITE_UNIT)
      .setFlipX(true)
      .setDepth(550);

    this.tweens.add({
      targets: spr,
      x: victim.homeX + 54,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => {
        const dmg = Math.max(10, Math.round(victim.maxHp * 0.12));
        victim.hp = Math.max(1, victim.hp - dmg);
        victim.climbing = false; // a hit from behind knocks him off the cage
        victim.sprite?.setPosition(victim.homeX, victim.homeY);
        sound.playSfx('sfx_slam');
        this.cameras.main.shake(200, 0.014);
        this.spawnImpactBurst(victim.homeX, victim.homeY - 55, 0xff4757, 18);
        if (victim.sprite) {
          victim.sprite.setFrame(5);
          this.flashDamage(victim.sprite);
        }
        this.showFloatingText(victim.homeX, victim.homeY - 120, `AMBUSH -${dmg}`, '#ff4757');
        this.emitSnapshot();

        this.tweens.add({
          targets: spr,
          x: this.scale.width + 90,
          duration: 340,
          delay: 260,
          onComplete: () => {
            spr.destroy();
            this.setIdleExpression(victim);
            this.startRoundTurns();
          },
        });
      },
    });
  }

  private endCurrentRound(): void {
    if (this.checkBattleEnd()) return;

    this.roundNumber += 1;
    this.turnsInCurrentRound = 0;

    // Give exhausted active wrestlers a second-wind breather between rounds
    let recoveredAny = false;
    for (const u of [...this.players, ...this.rivals]) {
      if (!u.ko && u.activeSlot >= 0 && u.sta <= 12) {
        u.sta = Math.min(u.maxSta, u.sta + 26);
        this.setIdleExpression(u);
        recoveredAny = true;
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
        this.logText = `ROUND ${this.roundNumber} — VAULT ALARM IN ${this.bankTurnsLeft} ROUNDS! Finish fast for Speed Bonus!`;
      }
    } else {
      this.logText = recoveredAny
        ? `ROUND ${this.roundNumber} BEGINS! Exhausted fighters catch a second wind!`
        : `ROUND ${this.roundNumber} BEGINS!`;
    }
    this.emitSnapshot();
    this.time.delayedCall(520, () => this.startRoundTurns());
  }

  private advanceTurn(): void {
    if (this.checkBattleEnd()) return;

    while (this.turnQueue.length > 0) {
      const nextUid = this.turnQueue.shift()!;
      const u = this.getUnit(nextUid);
      if (!u || u.ko || u.activeSlot < 0) continue;

      u.guarding = false;
      this.activeUnitUid = u.uid;
      this.turnsInCurrentRound += 1;

      if (u.down) {
        this.phase = 'animating';
        if (u.downChances >= DOWN_CHANCES) {
          this.getBackUp(u);
          this.logText = `${u.name.toUpperCase()} GETS BACK TO HIS FEET!`;
          sound.playSfx('sfx_crowd_pop', { volume: 0.6 });
        } else {
          this.logText = `${u.name} is still down!`;
        }
        this.emitSnapshot();
        this.time.delayedCall(700, () => this.advanceTurn());
        return;
      }
      for (const foe of u.team === 'player' ? this.rivals : this.players) {
        if (foe.down) foe.downChances += 1;
      }

      if (u.team === 'player') {
        this.totalTurns += 1;
        this.phase = 'player_menu';
        this.logText = `ROUND ${this.roundNumber} — ${u.name.toUpperCase()}'S TURN!`;
        this.emitSnapshot();
        return;
      } else {
        this.phase = 'animating';
        this.emitSnapshot();
        this.executeRivalTurn(u);
        return;
      }
    }

    // Everyone active has acted once -> advance cleanly to the next round!
    this.endCurrentRound();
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
    const alreadyDown = target.down;
    target.down = true;
    if (!alreadyDown) target.downChances = 0;
    this.setIdleExpression(target);
    sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
    this.showFloatingText(target.homeX, target.homeY - 105, 'DOWN!', '#ffd447');
    const next = this.match.isGauntlet ? 'THROW HIM OUT!' : 'COVER HIM!';
    this.logText = `${target.name.toUpperCase()} IS DOWN!${target.team === 'rival' ? ` ${next}` : ''}`;
  }

  private getBackUp(u: CombatUnit): void {
    u.down = false;
    u.downChances = 0;
    u.hp = Math.max(1, Math.round(u.maxHp * GET_UP_HP_RATIO));
    u.sta = Math.min(u.maxSta, u.sta + 15);
    this.setIdleExpression(u);
    if (u.sprite) {
      this.tweens.add({ targets: u.sprite, x: u.homeX, y: u.homeY, duration: 220, ease: 'Quad.easeOut' });
    }
  }

  private recordFall(winner: Side, loser: CombatUnit, finishText: string, byDisqualification = false): void {
    loser.hp = 0;
    loser.down = false;
    loser.climbing = false;
    loser.ko = true;
    loser.activeSlot = -1;
    this.finishText = finishText;
    if (this.finishRule() === 'one_fall') {
      this.fallWonBy = winner;
      this.wonByDisqualification = byDisqualification;
    }
  }

  private finishRule(): FinishRule {
    return getFinishRule(this.match);
  }

  private breakAtTheRopes(target: CombatUnit): void {
    sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
    this.showFloatingText(target.homeX, target.homeY - 120, 'ROPE BREAK!', '#38d9ff');
    this.logText = `ROPE BREAK! ${target.name} gets a hand on the ropes and the ref forces the break!`;
  }

  private rollSubmission(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss',
    dmg: number
  ): HoldOutcome {
    if (!move.submission || this.match.isGauntlet || quality === 'miss') return 'none';
    const hp = Math.max(0, target.hp - dmg);
    const after: Condition = { ...this.conditionOf(target), hpRatio: hp / target.maxHp, down: hp <= 0 };
    if (Math.random() < ropeBreakChance(this.match, after)) return 'rope_break';
    const odds = tapOutChance(after, {
      perfect: quality === 'perfect',
      specialist: attacker.styles.includes('Submission'),
    });
    return Math.random() < odds ? 'tap' : 'none';
  }

  // --- Steel cage: climbing out ---

  handlePlayerClimb(): void {
    if (this.phase !== 'player_menu' || !this.match.isSteelCage) return;
    const u = this.getUnit(this.activeUnitUid);
    if (!u || u.sta < CLIMB_STAMINA) return;
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    this.executeClimb(u);
  }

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
        this.returnAttackerAndAdvance(u);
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
        this.returnAttackerAndAdvance(attacker);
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
        target.sprite?.setFrame(POSE.FLAT);
        this.emitSnapshot();
        this.time.delayedCall(320, () => {
          this.setIdleExpression(target);
          this.returnAttackerAndAdvance(attacker);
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

  // --- Player Commands (invoked by UIManager) ---

  handlePlayerStrike(targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko || attacker.injury === 'sprained_wrist') return;
    const strikeMove = this.nextStrike(attacker, attacker.moves.find((m) => m.kind === 'strike') ?? attacker.moves[0]);
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    this.performAttack(attacker, target, strikeMove, 'good');
  }

  /** The same free strike underneath, shown as a different one each time. */
  private nextStrike(u: CombatUnit, base: MoveDef): MoveDef {
    const names = FREE_STRIKES[WRESTLER_TEMPLATES[u.templateId]?.archetype ?? 'All-Rounder'];
    const n = this.strikeCount.get(u.uid) ?? Math.floor(Math.random() * names.length);
    this.strikeCount.set(u.uid, n + 1);
    return { ...base, name: names[n % names.length] };
  }

  /** How often this wrestler has used the same thing in his last few moves. */
  repeatsOf(uid: string, move: MoveDef): number {
    const key = this.moveKey(move);
    return (this.recentMoves.get(uid) ?? []).filter((k) => k === key).length;
  }

  private moveKey(move: MoveDef): string {
    return move.launch ?? (move.kind === 'strike' ? 'strike' : move.id);
  }

  hasRopes(): boolean {
    return !this.match.areaMatchType;
  }

  handlePlayerGrapple(moveId: string, targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;
    const moveIdx = attacker.moves.findIndex((m) => m.id === moveId);
    const move = attacker.moves[moveIdx];
    if (!move || attacker.sta < move.staminaCost) return;
    if (move.launch && !this.hasRopes()) return;
    if (moveIdx === 1 && attacker.injury === 'tweaked_back') return;
    if (moveIdx === 2 && attacker.injury === 'sore_shoulder') return;

    attacker.sta = Math.max(0, attacker.sta - move.staminaCost);
    this.totalOffensiveMoves += 1;

    if (move.needsTiming) {
      this.startTimingPrompt(attacker, target, move);
    } else {
      this.phase = 'animating';
      this.performAttack(attacker, target, move, 'good');
    }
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

  handlePlayerTeamMove(targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    const unlocked = this.getBestUnlockedTeamMoveForUnit(attacker);
    if (!unlocked || attacker.sta < unlocked.move.staminaCost) return;
    const partner = this.getUnit(unlocked.partnerUid);
    if (!partner || partner.ko || partner.activeSlot < 0) return;

    attacker.sta = Math.max(0, attacker.sta - unlocked.move.staminaCost);
    this.totalOffensiveMoves += 1;

    if (unlocked.move.kind === 'assist') {
      attacker.guarding = true;
      partner.guarding = true;
    }

    const comboMove: MoveDef = {
      id: unlocked.move.id,
      name: unlocked.move.name,
      kind: 'grapple',
      staminaCost: unlocked.move.staminaCost,
      power: unlocked.move.power,
      description: `${unlocked.move.styleTag} — ${unlocked.move.description}`,
      needsTiming: true,
      suplexArc: true,
      crowdBonus: unlocked.move.crowdBonus,
    };
    this.startTimingPrompt(attacker, target, comboMove, partner);
  }

  handlePlayerCageMove(kind: 'cage_slam' | 'cage_dive', targetUid: string): void {
    if (this.phase !== 'player_menu' || !this.match.isSteelCage) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    const staCost = kind === 'cage_dive' ? 34 : 24;
    if (attacker.sta < staCost) return;
    if (target.climbing) {
      this.phase = 'animating';
      this.pullDownClimber(attacker, target);
      return;
    }
    attacker.sta = Math.max(0, attacker.sta - staCost);
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';

    const power = kind === 'cage_dive' ? 2.85 : 2.2;
    const moveName = kind === 'cage_dive' ? 'CAGE TOP DIVE' : 'STEEL CAGE SLAM';
    const baseStat = attacker.grapple;
    const dmg = softenHit(
      Math.max(18, Math.round((baseStat * power - target.def * 0.35) * (target.guarding ? 0.55 : 1))),
      target.maxHp
    );
    const recoilDmg = Math.max(6, Math.round(attacker.maxHp * (kind === 'cage_dive' ? 0.12 : 0.06)));

    this.logText = `${attacker.name} unleashes ${moveName}!! CRASHING INTO THE STEEL MESH!`;
    this.emitSnapshot();

    const atkSpr = attacker.sprite;
    const tgtSpr = target.sprite;
    const finishCageHit = () => {
      sound.playSfx('sfx_slam');
      sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
      this.cameras.main.shake(300, 0.02);
      // Crimson blood/grit burst + steel sparks!
      this.spawnImpactBurst(target.homeX, target.homeY - 48, 0xd61c2c, 26);
      this.spawnImpactBurst(target.homeX, target.homeY - 48, 0xcbd5e8, 12);
      if (tgtSpr) this.flashDamage(tgtSpr);

      target.hp = Math.max(0, target.hp - dmg);
      target.sta = Math.max(0, target.sta - 18);
      attacker.hp = Math.max(1, attacker.hp - recoilDmg);
      this.addCrowdHype(kind === 'cage_dive' ? 35 : 24);
      this.showFloatingText(target.homeX, target.homeY - 125, `-${dmg} CAGE!`, '#ff4757');
      this.showFloatingText(attacker.homeX, attacker.homeY - 100, `-${recoilDmg} RECOIL`, '#ffa94d');

      const injuries: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];
      if (target.hp > 0 && !target.injury && Math.random() < (kind === 'cage_dive' ? 0.45 : 0.35)) {
        target.injury = injuries[Math.floor(Math.random() * injuries.length)];
        this.logText += ` ${target.name} BUSTED OPEN (${getInjuryLabel(target.injury)})!`;
      }
      if (!attacker.injury && Math.random() < (kind === 'cage_dive' ? 0.30 : 0.18)) {
        attacker.injury = injuries[Math.floor(Math.random() * injuries.length)];
        this.logText += ` ${attacker.name} SELF-INJURED (${getInjuryLabel(attacker.injury)})!`;
      }

      if (target.hp <= 0) {
        this.knockDown(target);
      }
      this.emitSnapshot();
      this.returnAttackerAndAdvance(attacker);
    };

    if (atkSpr) {
      if (kind === 'cage_dive') {
        // Climb high to the top of the cage, then dive onto target!
        this.tweens.add({
          targets: atkSpr,
          x: attacker.homeX,
          y: attacker.homeY - 160,
          duration: 280,
          ease: 'Quad.easeOut',
          onComplete: () => {
            atkSpr.setFrame(2);
            this.tweens.add({
              targets: atkSpr,
              x: target.homeX - 24,
              y: target.homeY,
              duration: 210,
              ease: 'Cubic.easeIn',
              onComplete: finishCageHit,
            });
          },
        });
      } else {
        this.tweens.add({
          targets: atkSpr,
          x: target.homeX - 38,
          y: target.homeY,
          duration: 210,
          onComplete: finishCageHit,
        });
      }
    } else {
      finishCageHit();
    }
  }

  handlePlayerPin(targetUid: string): void {
    if (this.phase !== 'player_menu' || this.match.isGauntlet) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    if (this.pullDownClimber(attacker, target)) return;
    attacker.sta = Math.max(0, attacker.sta - 10);

    // Compute pin success rate: dramatically higher when wrestlers are in low stamina!
    const activeAll = [
      ...this.players.filter((u) => !u.ko && u.activeSlot >= 0),
      ...this.rivals.filter((u) => !u.ko && u.activeSlot >= 0),
    ];
    const everyoneTired = activeAll.every((u) => u.sta / u.maxSta <= 0.35);
    const pinOdds = pinChance(this.conditionOf(target), { everyoneTired });
    const ropeOdds = ropeBreakChance(this.match, this.conditionOf(target));

    // Check opposing team stamina for Interference!
    const otherRivals = this.rivals.filter((r) => !r.ko && !r.down && r.uid !== target.uid);
    const rivalTeamStaRatio =
      otherRivals.length > 0
        ? otherRivals.reduce((s, r) => s + r.sta / r.maxSta, 0) / otherRivals.length
        : 0;
    const interferenceChance = otherRivals.length > 0 && rivalTeamStaRatio > 0.45 ? rivalTeamStaRatio * 0.52 : 0;

    this.logText = `${attacker.name} hooks the leg for a PIN on ${target.name}! 1... 2...`;
    sound.playSfx('sfx_slam', { volume: 0.65 });
    this.emitSnapshot();

    const atkSpr = attacker.sprite;
    const tgtSpr = target.sprite;
    const baseDepth = Math.max(atkSpr?.depth ?? 25, tgtSpr?.depth ?? 25) + 10;

    if (atkSpr && tgtSpr) {
      const { x: pinX, y: pinY } = this.poseForPin(attacker, target, baseDepth);
      this.time.delayedCall(280, () => {
        this.showFloatingText(pinX, Math.max(this.lastTopHudSafeY + 20, pinY - 70), '1!', '#ffd447');
      });
      this.time.delayedCall(600, () => {
        this.showFloatingText(pinX, Math.max(this.lastTopHudSafeY + 20, pinY - 88), '2!', '#ffd447');
      });
    }

    const resetPinPoses = () => {
      atkSpr?.setAngle(0).setFrame(POSE.WALK_1);
      if (tgtSpr && !target.ko) {
        tgtSpr.setPosition(target.homeX, target.homeY).setAngle(0);
        this.setIdleExpression(target);
      }
    };

    this.time.delayedCall(920, () => {
      if (Math.random() < interferenceChance) {
        resetPinPoses();
        const helper = otherRivals[0];
        applyPinSave(gameState.data, helper, target);
        sound.playSfx('sfx_hit');
        this.cameras.main.shake(150, 0.01);
        this.showFloatingText(target.homeX, target.homeY - 120, 'PIN SAVE!', '#ff4757');
        this.logText = `PIN SAVE! ${helper.name} storms in and breaks up the pin on ${target.name}!`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
        return;
      }

      if (Math.random() < ropeOdds) {
        resetPinPoses();
        this.breakAtTheRopes(target);
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
        return;
      }

      if (Math.random() < pinOdds) {
        // CLEAN 3-COUNT PINFALL!
        atkSpr?.setAngle(0).setFrame(POSE.TAUNT);
        if (tgtSpr) {
          this.tweens.add({
            targets: tgtSpr,
            alpha: 0,
            duration: 220,
            onComplete: () => {
              tgtSpr.setVisible(false).setAngle(0).setAlpha(1);
            },
          });
        }
        target.shadow?.setVisible(false);
        this.recordFall('player', target, `${attacker.name} pinned ${target.name}`);
        sound.playSfx('sfx_bell');
        sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
        this.addCrowdHype(25);
        this.showFloatingText(target.homeX, target.homeY - 125, '3!! PINNED!', '#ffd447');
        this.logText = `1... 2... 3!! ${attacker.name} PINS ${target.name.toUpperCase()}!!`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
      } else {
        // EXPLOSIVE KICKOUT AT 2!
        if (target.down) this.getBackUp(target);
        resetPinPoses();
        if (tgtSpr) {
          this.tweens.add({
            targets: tgtSpr,
            y: target.homeY - 18,
            duration: 100,
            yoyo: true,
          });
        }
        target.sta = Math.min(target.maxSta, target.sta + 8);
        sound.playSfx('sfx_crowd_pop', { volume: 0.65 });
        this.addCrowdHype(10);
        this.showFloatingText(target.homeX, target.homeY - 120, 'KICKOUT AT 2!', '#38d9ff');
        this.logText = `${target.name} KICKS OUT AT 2!! The crowd erupts!`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
      }
    });
  }

  handlePlayerThrowOut(targetUid: string): void {
    if (this.phase !== 'player_menu' || !this.match.isGauntlet) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    this.executeThrowOut(attacker, target);
  }

  /** The only way out of a gauntlet, for either side. */
  private executeThrowOut(attacker: CombatUnit, target: CombatUnit): void {
    const dir = attacker.team === 'player' ? 1 : -1;
    const thrown = Math.random() < throwOutChance(this.conditionOf(target));
    attacker.sta = Math.max(0, attacker.sta - 12);
    this.logText = `${attacker.name} hoists ${target.name} toward the top rope!`;
    this.emitSnapshot();

    const eliminate = () => {
      const freedSlot = target.activeSlot;
      this.recordFall(attacker.team, target, `${attacker.name} threw ${target.name} over the top rope`);
      if (target.team === 'rival') {
        this.gauntletEliminations += 1;
        this.addCrowdHype(14);
        // Adrenaline refill for surviving another entrant
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + 18);
        attacker.sta = Math.min(attacker.maxSta, attacker.sta + 22);
        const nextEntrant = this.rivals.find((u) => !u.ko && u.activeSlot < 0);
        if (nextEntrant && freedSlot >= 0) this.bringIn(nextEntrant, freedSlot);
        this.logText = `ELIMINATED (${this.gauntletEliminations}/${this.rivals.length})! ${
          nextEntrant ? `${nextEntrant.name} storms into the ring!` : 'LAST WRESTLER STANDING!!'
        }`;
      } else {
        this.logText = `${target.name.toUpperCase()} GOES OVER THE TOP ROPE! ELIMINATED!`;
      }
      this.showFloatingText(target.homeX, target.homeY - 120, 'OVER THE TOP!', '#ffd447');
      this.emitSnapshot();
      this.returnAttackerAndAdvance(attacker);
    };

    const resolve = () => {
      attacker.sprite?.setFrame(POSE.OVERHEAD);
      if (!thrown) {
        sound.playSfx('sfx_timing_miss');
        this.showFloatingText(target.homeX, target.homeY - 115, 'HELD THE ROPES!', '#ff7675');
        this.logText = `${target.name} skins the cat and hangs onto the top rope!`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
        return;
      }
      sound.playSfx('sfx_slam');
      sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
      this.cameras.main.shake(220, 0.015);
      const spr = target.sprite;
      if (!spr) {
        eliminate();
        return;
      }
      this.tweens.add({
        targets: spr,
        x: dir > 0 ? this.scale.width + 80 : -80,
        y: target.homeY - 140,
        angle: dir * 220,
        duration: 420,
        ease: 'Quad.easeOut',
        onComplete: () => {
          spr.setAngle(0).setVisible(false);
          eliminate();
        },
      });
    };

    if (attacker.sprite) {
      this.tweens.add({
        targets: attacker.sprite,
        x: target.homeX - dir * 42,
        y: target.homeY,
        duration: 220,
        onComplete: resolve,
      });
    } else {
      resolve();
    }
  }

  /** Puts a waiting wrestler in the ring and has him run in from his side. */
  private bringIn(u: CombatUnit, slot: number): void {
    u.activeSlot = slot;
    this.layoutArena();
    const spr = u.sprite;
    if (!spr) return;
    const fromX = u.team === 'rival' ? this.scale.width + u.visibleHeight * 0.4 : -u.visibleHeight * 0.4;
    spr.setPosition(fromX, u.homeY).setFrame(POSE.WALK_2);
    this.tweens.add({
      targets: spr,
      x: u.homeX,
      duration: 420,
      ease: 'Quad.easeOut',
      onComplete: () => this.setIdleExpression(u),
    });
  }

  private returnAttackerAndAdvance(attacker: CombatUnit): void {
    attacker.climbing = false;
    const atkSpr = attacker.sprite;
    if (atkSpr) {
      this.tweens.add({
        targets: atkSpr,
        x: attacker.homeX,
        y: attacker.homeY,
        duration: 240,
        delay: 140,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          this.applyUnitFacing(attacker);
          this.setIdleExpression(attacker);
          this.layoutArena();
          this.time.delayedCall(220, () => this.advanceTurn());
        },
      });
    } else {
      this.layoutArena();
      this.time.delayedCall(280, () => this.advanceTurn());
    }
  }

  handlePlayerGuard(): void {
    if (this.phase !== 'player_menu') return;
    const u = this.getUnit(this.activeUnitUid);
    if (!u) return;
    this.phase = 'animating';
    u.guarding = true;
    const gain = Math.min(u.maxSta - u.sta, 35);
    u.sta += gain;
    this.setIdleExpression(u);
    sound.playSfx('sfx_menu_confirm');
    this.logText = `${u.name} guards up! Halves damage & recovers +${gain} STA!`;
    this.showFloatingText(u.homeX, u.homeY - 115, `+${gain} STA`, '#ffd447');
    this.emitSnapshot();
    this.time.delayedCall(720, () => this.advanceTurn());
  }

  handlePlayerTaunt(): void {
    if (this.phase !== 'player_menu') return;
    const u = this.getUnit(this.activeUnitUid);
    if (!u || u.injury === 'bruised_ribs') return;
    this.phase = 'animating';
    u.tauntBuff = true;
    const staGain = Math.min(u.maxSta - u.sta, 25);
    u.sta += staGain;
    this.addCrowdHype(18);
    u.sprite?.setFrame(7);
    sound.playSfx('sfx_crowd_pop');
    this.logText = `${u.name} fires up the crowd! +${staGain} STA & Next Move +25%!`;
    this.showFloatingText(u.homeX, u.homeY - 120, 'CROWD POP!', '#ffd447');
    this.emitSnapshot();
    this.time.delayedCall(860, () => {
      this.setIdleExpression(u);
      this.advanceTurn();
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

  handlePlayerFlee(): void {
    if (this.phase !== 'player_menu' || !this.canFleeMatch()) return;
    const u = this.getUnit(this.activeUnitUid);
    if (!u) return;
    this.phase = 'animating';
    sound.playSfx('sfx_menu_move');
    this.logText = `${u.name} slips under the bottom rope and flees safely!`;
    this.showFloatingText(u.homeX, u.homeY - 115, 'ESCAPED!', '#38d9ff');
    this.emitSnapshot();
    this.time.delayedCall(620, () => {
      this.returnToDojo();
    });
  }

  // --- Active Partner Double Team (2v2 / 2v3 / 3v3 only; no tagging) ---

  handlePlayerDoubleTeam(partnerUid: string, targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const partner = this.getUnit(partnerUid);
    const target = this.getUnit(targetUid);
    if (
      !attacker ||
      !partner ||
      !target ||
      partner.uid === attacker.uid ||
      partner.ko ||
      partner.down ||
      partner.activeSlot < 0 ||
      target.ko ||
      attacker.sta < 26
    ) {
      return;
    }

    attacker.sta = Math.max(0, attacker.sta - 26);
    partner.sta = Math.max(0, partner.sta - 10);
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    this.executeTandemAttack(attacker, partner, target);
  }

  private executeTandemAttack(
    attacker: CombatUnit,
    partner: CombatUnit,
    target: CombatUnit
  ): void {
    const atkSpr = attacker.sprite;
    const partSpr = partner.sprite;
    const tgtSpr = target.sprite;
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

    const moveLabel = `${attacker.name.split(' ')[0]} & ${partner.name.split(' ')[0]} DOUBLE TEAM SLAM`;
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
        x: target.homeX - 58,
        y: target.homeY,
        duration: 210,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: partSpr,
        x: target.homeX + 58,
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
              const syntheticMove: MoveDef = {
                id: 'double_team',
                name: moveLabel,
                kind: 'grapple',
                staminaCost: 26,
                power: 2.2,
                description: '',
                needsTiming: false,
                crowdBonus: 26,
              };
              this.applyDamageAndFinish(attacker, target, syntheticMove, 'perfect', dmg);
            },
          });
        },
      });
    } else {
      const syntheticMove: MoveDef = {
        id: 'double_team',
        name: moveLabel,
        kind: 'grapple',
        staminaCost: 26,
        power: 2.2,
        description: '',
        needsTiming: false,
        crowdBonus: 26,
      };
      this.applyDamageAndFinish(attacker, target, syntheticMove, 'perfect', dmg);
    }
  }

  // --- Special Area Match Signature Move (Unique Per-Location Mechanics!) ---

  handlePlayerAreaMove(targetUid: string): void {
    if (this.phase !== 'player_menu' || !this.match.areaMatchType) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko || attacker.sta < 22) return;

    attacker.sta = Math.max(0, attacker.sta - 22);
    this.totalOffensiveMoves += 1;

    let moveName = 'Area Smash';
    let power = 2.15;
    let crowdBonus = 26;
    let desc = 'Special Area Match move!';

    if (this.match.areaMatchType === 'supermarket_brawl') {
      if (this.groceryPropsLeft > 0) {
        const propNames = ['Checkout Belt Slam', 'Canned Food Pyramid Crash', 'Shopping Cart Smash'];
        moveName = propNames[this.groceryPropsLeft - 1] ?? 'Shopping Cart Smash';
        this.groceryPropsLeft -= 1;
        power = 2.35;
        crowdBonus = 30;
        // Smashing grocery merchandise drops a free temporary weapon into player's arsenal!
        const tempWpnId = this.groceryPropsLeft === 2 ? 'trash_lid' : this.groceryPropsLeft === 1 ? 'wooden_plank' : 'folding_chair';
        gameState.pickupGroundWeapon(tempWpnId);
        this.showFloatingText(attacker.homeX, attacker.homeY - 125, 'FOUND TEMP WEAPON!', '#ffd447');
        desc = `Smashed breakable aisle prop (${this.groceryPropsLeft} left) & scavenged a temporary weapon!`;
      } else {
        moveName = 'Aisle Floor Suplex';
        power = 2.05;
        desc = 'All breakable aisle props smashed — slamming rival into the tiled floor!';
      }
    } else if (this.match.areaMatchType === 'vault_heist') {
      moveName = this.bankTurnsLeft > 0 ? 'Gold Bullion Vault Smash' : 'Lockdown Laser-Gate Slam';
      power = this.bankTurnsLeft > 0 ? 2.45 : 2.15;
      crowdBonus = 32;
      if (this.bankTurnsLeft > 0) {
        gameState.data.cash += 25;
        this.showFloatingText(attacker.homeX, attacker.homeY - 125, '+$25 VAULT LOOT!', '#ffd447');
      }
      desc = 'High-stakes Bank Vault maneuver with instant loot bonus!';
    } else if (this.match.areaMatchType === 'street_fight') {
      moveName = 'Curb & Trash Can Smash';
      power = 2.2;
      crowdBonus = 28;
      attacker.sta = Math.min(attacker.maxSta, attacker.sta + 10);
      desc = 'No-DQ Downtown Street strike with street adrenaline (+10 STA)!';
    } else if (this.match.areaMatchType === 'cellblock_brawl') {
      moveName = 'Iron Cell Bar Slam';
      power = 2.3;
      crowdBonus = 28;
      // Armor-piercing prison slam lowers target defense slightly
      target.def = Math.max(4, target.def - 2);
      desc = 'Brutal Cellblock Bar Slam that cracks rival defense (-2 DEF)!';
    }

    const mv: MoveDef = {
      id: `area_${this.match.areaMatchType}`,
      name: moveName,
      kind: 'grapple',
      staminaCost: 22,
      power,
      description: desc,
      needsTiming: true,
      suplexArc: true,
      crowdBonus,
    };
    this.startTimingPrompt(attacker, target, mv);
  }

  handlePlayerItem(itemId: keyof InventoryState, targetUid?: string): void {
    if (this.phase !== 'player_menu') return;
    const u = this.getUnit(this.activeUnitUid);
    if (!u || gameState.data.inventory[itemId] <= 0) return;

    const target = targetUid ? this.getUnit(targetUid) : u;
    if (!target) return;

    if (itemId === 'smelling_salts') {
      const downAlly = this.players.find((p) => p.down && !p.ko);
      if (!downAlly) return;
      gameState.data.inventory.smelling_salts -= 1;
      this.getBackUp(downAlly);
      downAlly.hp = Math.round(downAlly.maxHp * 0.55);
      downAlly.sta = Math.max(downAlly.sta, Math.min(downAlly.maxSta, 40));
      this.phase = 'animating';
      sound.playSfx('sfx_timing_perfect');
      this.logText = `${u.name} uses Smelling Salts! ${downAlly.name} is back in the fight!`;
      this.layoutArena();
      this.showFloatingText(downAlly.homeX, downAlly.homeY - 110, 'REVIVED!', '#2ed573');
      this.emitSnapshot();
      this.time.delayedCall(820, () => this.advanceTurn());
      return;
    }

    if (itemId === 'neck_brace') {
      if (!target.injury && !target.neckInjury) return;
      gameState.data.inventory.neck_brace -= 1;
      target.injury = null;
      if (target.neckInjury) {
        target.neckInjury = false;
        const savedW = gameState.getWrestler(target.templateId);
        if (savedW) {
          savedW.neckInjury = false;
          target.strike = savedW.strike;
          target.grapple = savedW.grapple;
          target.maxSta = savedW.maxSta;
        }
      }
      this.phase = 'animating';
      sound.playSfx('sfx_timing_perfect');
      this.logText = `${u.name} applies Physio Kit! All injuries & move locks cleared!`;
      this.showFloatingText(target.homeX, target.homeY - 115, 'INJURY CLEARED!', '#2ed573');
      this.emitSnapshot();
      this.time.delayedCall(800, () => this.advanceTurn());
      return;
    }

    gameState.data.inventory[itemId] -= 1;
    this.phase = 'animating';
    sound.playSfx('sfx_train');

    if (itemId === 'protein_shake') {
      const heal = Math.min(target.maxHp - target.hp, 85);
      target.hp += heal;
      this.logText = `${u.name} drinks a Protein Shake! +${heal} HP!`;
      this.showFloatingText(target.homeX, target.homeY - 115, `+${heal} HP`, '#2ed573');
    } else if (itemId === 'electrolyte') {
      const sta = Math.min(target.maxSta - target.sta, 55);
      target.sta += sta;
      this.setIdleExpression(target);
      this.logText = `${u.name} chugs Electro-Bolt! +${sta} STA!`;
      this.showFloatingText(target.homeX, target.homeY - 115, `+${sta} STA`, '#ffd447');
    }

    this.emitSnapshot();
    this.time.delayedCall(780, () => this.advanceTurn());
  }

  // --- Weapons in Matches (Legal in Hardcore/Area/Cage; DQ Risk in Standard Matches) ---

  isWeaponLegalInMatch(): boolean {
    return isNoDqMatch(this.match);
  }

  handlePlayerWeapon(weaponUid: string, targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    const owned = gameState.data.weapons.find((w) => w.uid === weaponUid && w.durability > 0);
    if (!attacker || !target || target.ko || !owned) return;
    const def = WEAPON_CATALOG[owned.weaponId];
    if (!def) return;

    const staCost = 14;
    if (attacker.sta < staCost) return;
    attacker.sta = Math.max(0, attacker.sta - staCost);
    this.totalOffensiveMoves += 1;

    const isLegal = this.isWeaponLegalInMatch();
    const rbLv = gameState.data.ruleBreakerLevel;
    const mgr = gameState.data.activeManagerId;
    const mgrBonus = mgr === 'viper_vance' ? 0.06 : mgr === 'eddie_vane' ? 0.03 : 0;

    if (isLegal) {
      this.curGoodStart = 0.25;
      this.curGoodEnd = 0.75;
      this.curPerfStart = 0.42;
      this.curPerfEnd = 0.58;
      this.timingMode = 'weapon_legal';
      this.timingSpeed = 1.48;
      this.logText = `NO-DQ WEAPON STRIKE: ${def.name.toUpperCase()} (BRU ${def.brutality} • SHK ${def.shockValue})!`;
    } else {
      const halfGood = Phaser.Math.Clamp(0.13 + rbLv * 0.026 + mgrBonus, 0.13, 0.32);
      const halfPerf = Phaser.Math.Clamp(0.05 + rbLv * 0.01, 0.05, 0.12);
      this.curGoodStart = 0.5 - halfGood;
      this.curGoodEnd = 0.5 + halfGood;
      this.curPerfStart = 0.5 - halfPerf;
      this.curPerfEnd = 0.5 + halfPerf;
      this.timingMode = 'weapon_illegal';
      this.timingSpeed = Math.max(1.35, 1.82 - rbLv * 0.08);
      this.logText = `ILLEGAL WEAPON (${def.name.toUpperCase()})! Sneak it past the Ref or face IMMEDIATE DQ!`;
    }

    this.phase = 'timing';
    this.timingActive = true;
    this.timingPos = 0.05;
    this.timingDir = 1;
    this.timingWeaponUid = weaponUid;
    this.timingAttacker = attacker;
    this.timingTarget = target;
    this.timingMove = {
      id: `wpn_${def.id}`,
      name: `${def.name} Smash`,
      kind: 'strike',
      staminaCost: staCost,
      power: 1.45 + def.brutality * 0.16,
      description: def.description,
      needsTiming: true,
      crowdBonus: 10 + def.shockValue * 3,
    };
    this.emitSnapshot();
  }

  // --- Cheating & Rule Breaker System ---

  handlePlayerCheat(kind: 'cheat_strike' | 'cheat_pin', targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    if (kind === 'cheat_pin' && this.match.isGauntlet) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;
    const staCost = kind === 'cheat_pin' ? 8 : 0;
    if (attacker.sta < staCost) return;

    if (target.climbing) {
      this.phase = 'animating';
      this.pullDownClimber(attacker, target);
      return;
    }
    attacker.sta = Math.max(0, attacker.sta - staCost);
    this.totalOffensiveMoves += 1;

    const rbLv = gameState.data.ruleBreakerLevel;
    const mgr = gameState.data.activeManagerId;
    const mgrBonus = mgr === 'viper_vance' ? 0.06 : mgr === 'eddie_vane' ? 0.03 : 0;
    const halfGood = Phaser.Math.Clamp(0.11 + rbLv * 0.026 + mgrBonus, 0.11, 0.30);
    const halfPerf = Phaser.Math.Clamp(0.045 + rbLv * 0.01 + mgrBonus * 0.4, 0.045, 0.12);

    this.curGoodStart = 0.5 - halfGood;
    this.curGoodEnd = 0.5 + halfGood;
    this.curPerfStart = 0.5 - halfPerf;
    this.curPerfEnd = 0.5 + halfPerf;

    this.timingMode = kind;
    this.phase = 'timing';
    this.timingActive = true;
    this.timingPos = 0.05;
    this.timingDir = 1;
    this.timingSpeed = Math.max(1.35, 1.85 - rbLv * 0.08);
    this.timingAttacker = attacker;
    this.timingTarget = target;
    this.timingMove = {
      id: kind,
      name: kind === 'cheat_pin' ? 'FEET ON THE ROPES (CHEAT)' : 'LOW BLOW / FOREIGN OBJECT',
      kind: 'strike',
      staminaCost: staCost,
      power: mgr === 'viper_vance' ? 2.75 : 2.1,
      description: 'Dirty tactic!',
      needsTiming: true,
      crowdBonus: 0,
    };
    this.logText = isNoDqMatch(this.match)
      ? `NO DISQUALIFICATIONS! Nail the safe zone or he sees it coming! (Rule Breaker LV ${rbLv})`
      : `REF WATCHING!! Nail the safe zone or face IMMEDIATE DQ! (Rule Breaker LV ${rbLv})`;
    this.emitSnapshot();
  }

  private triggerDisqualification(attacker: CombatUnit): void {
    gameState.recordCheatCaughtDQ();
    // In an elimination match only the cheater goes, as long as he has teammates left
    if (this.finishRule() === 'elimination' && this.players.some((p) => !p.ko && p.uid !== attacker.uid)) {
      this.phase = 'animating';
      this.disqualifyFromElimination('rival', attacker);
      return;
    }
    this.phase = 'defeat';
    sound.playSfx('sfx_bell');
    sound.playSfx('sfx_timing_miss');
    this.showFloatingText(attacker.homeX, attacker.homeY - Math.round(attacker.visibleHeight * 0.8), 'DISQUALIFIED!!', '#ff4757');
    const defeatStakes = gameState.applyMatchDefeat(this.match, { byDisqualification: true });
    this.logText = `RING THE BELL!! ${attacker.name.toUpperCase()} CAUGHT CHEATING! IMMEDIATE DQ! (-8 POP, -$${defeatStakes.cashLost})`;
    this.emitSnapshot({
      victory: false,
      isDQ: true,
      finishText: `${attacker.name} was disqualified for cheating`,
      cashEarned: 0,
      xpEarned: 0,
      levelUps: [],
      isChampionship: false,
      isGauntlet: Boolean(this.match.isGauntlet),
      eliminations: this.gauntletEliminations,
      defeatStakes,
    });
  }

  private disqualifyFromElimination(winner: Side, cheater: CombatUnit): void {
    sound.playSfx('sfx_bell');
    this.showFloatingText(cheater.homeX, cheater.homeY - 120, 'DISQUALIFIED!!', '#ff4757');
    this.recordFall(winner, cheater, `${cheater.name} was disqualified`, true);
    this.logText = `${cheater.name.toUpperCase()} IS DISQUALIFIED AND OUT OF THE MATCH!`;
    this.emitSnapshot();
    this.layoutArena();
    this.time.delayedCall(900, () => this.advanceTurn());
  }

  // --- Timing Bar System (Signature Holds, Weapons & Cheat Challenges) ---

  private startTimingPrompt(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    partner: CombatUnit | null = null
  ): void {
    this.timingMode = 'grapple';
    // The target lands somewhere new each time, and tightens a little as the player wins
    const tight = Math.min(1, gameState.data.wins / 20);
    const mid = 0.36 + Math.random() * 0.36;
    const halfPerf = 0.062 - tight * 0.017;
    const halfGood = 0.18 - tight * 0.04;
    this.curGoodStart = mid - halfGood;
    this.curGoodEnd = mid + halfGood;
    this.curPerfStart = mid - halfPerf;
    this.curPerfEnd = mid + halfPerf;
    this.phase = 'timing';
    this.timingActive = true;
    this.timingPos = 0.06;
    this.timingDir = 1;
    this.timingSpeed = move.staminaCost >= 34 ? 1.72 : 1.42;
    this.timingAttacker = attacker;
    this.timingPartner = partner;
    this.timingTarget = target;
    this.timingMove = move;
    this.logText = partner
      ? `TEAM MOVE (${attacker.name} + ${partner.name}): ${move.name.toUpperCase()} — Press SPACE / Z / TAP in the GOLD zone!`
      : `TIMING HOLD: ${move.name.toUpperCase()} — Press SPACE / Z / TAP in the GOLD zone!`;
    this.emitSnapshot();
  }

  confirmTimingPress(): void {
    if (!this.timingActive || !this.timingAttacker || !this.timingTarget || !this.timingMove) {
      return;
    }
    this.timingActive = false;
    const p = this.timingPos;
    const mode = this.timingMode;
    let quality: 'perfect' | 'good' | 'miss' = 'miss';
    if (p >= this.curPerfStart && p <= this.curPerfEnd) {
      quality = 'perfect';
      sound.playSfx('sfx_timing_perfect');
    } else if (p >= this.curGoodStart && p <= this.curGoodEnd) {
      quality = 'good';
      sound.playSfx('sfx_menu_confirm');
    } else {
      sound.playSfx('sfx_timing_miss');
    }

    const atk = this.timingAttacker;
    const partner = this.timingPartner;
    const tgt = this.timingTarget;
    const mv = this.timingMove;
    const wpnUid = this.timingWeaponUid;
    this.timingAttacker = null;
    this.timingPartner = null;
    this.timingTarget = null;
    this.timingMove = null;
    this.timingWeaponUid = null;
    this.timingMode = 'grapple';

    if (mode === 'weapon_illegal') {
      if (quality === 'miss') {
        this.triggerDisqualification(atk);
        return;
      }
      this.cheatedInMatch = true;
      gameState.recordCheatSuccess();
      gameState.adjustMorality(-8);
      if (wpnUid) {
        const used = gameState.consumeWeaponUse(wpnUid);
        if (used.broken && used.def) {
          this.showFloatingText(atk.homeX, atk.homeY - 135, `${used.def.name.toUpperCase()} SHATTERED!`, '#ff8a47');
        }
      }
      this.phase = 'animating';
      tgt.sta = Math.max(0, tgt.sta - 24);
      this.performAttack(atk, tgt, mv, quality);
      return;
    }

    if (mode === 'weapon_legal') {
      gameState.adjustMorality(-3);
      if (wpnUid) {
        const used = gameState.consumeWeaponUse(wpnUid);
        if (used.broken && used.def) {
          this.showFloatingText(atk.homeX, atk.homeY - 135, `${used.def.name.toUpperCase()} BROKE!`, '#ffd447');
        }
      }
      this.phase = 'animating';
      tgt.sta = Math.max(0, tgt.sta - 20);
      this.performAttack(atk, tgt, mv, quality);
      return;
    }

    if (mode === 'cheat_strike' || mode === 'cheat_pin') {
      const viperSlip =
        gameState.data.activeManagerId === 'viper_vance' && quality === 'good' && Math.random() < 0.28;
      if (quality === 'miss' || viperSlip) {
        if (isNoDqMatch(this.match)) {
          this.phase = 'animating';
          this.showFloatingText(tgt.homeX, tgt.homeY - 120, 'SAW IT COMING!', '#38d9ff');
          this.logText = `${tgt.name} sees the dirty trick coming and shoves ${atk.name} off!`;
          this.emitSnapshot();
          this.returnAttackerAndAdvance(atk);
          return;
        }
        this.triggerDisqualification(atk);
        return;
      }

      this.cheatedInMatch = true;
      const rb = gameState.recordCheatSuccess();
      this.phase = 'animating';
      const rbMsg = rb.leveledUp ? ` RULE BREAKER LV ${rb.newLevel}!` : '';
      this.showFloatingText(atk.homeX, atk.homeY - Math.round(atk.visibleHeight * 0.9), `CHEAT! -${rb.popLost} POP`, '#ff4757');

      if (mode === 'cheat_pin') {
        const dirtyChance = Math.min(
          0.98,
          pinChance(this.conditionOf(tgt), { feetOnRopes: true }) + (quality === 'perfect' ? 0.1 : 0)
        );
        this.logText = `${atk.name} puts FEET ON THE ROPES behind the ref's back!${rbMsg} 1... 2...`;
        this.emitSnapshot();
        this.poseForPin(atk, tgt, Math.max(atk.sprite?.depth ?? 25, tgt.sprite?.depth ?? 25) + 10);
        this.time.delayedCall(750, () => {
          atk.sprite?.setAngle(0).setFrame(POSE.WALK_1);
          if (Math.random() < dirtyChance) {
            this.recordFall('player', tgt, `${atk.name} pinned ${tgt.name} with his feet on the ropes`);
            sound.playSfx('sfx_bell');
            this.showFloatingText(tgt.homeX, tgt.homeY - 125, 'DIRTY 1-2-3!!', '#ff4757');
            this.logText = `1... 2... 3!! ${atk.name} STEALS THE PIN WITH FEET ON THE ROPES!! (Crowd Boos! -6 POP)`;
          } else {
            if (tgt.down) this.getBackUp(tgt);
            else tgt.sprite?.setPosition(tgt.homeX, tgt.homeY);
            this.setIdleExpression(tgt);
            this.showFloatingText(tgt.homeX, tgt.homeY - 120, 'KICKOUT!', '#38d9ff');
            this.logText = `${tgt.name} STILL KICKED OUT OF THE DIRTY PIN! (-6 POP)`;
          }
          this.emitSnapshot();
          this.returnAttackerAndAdvance(atk);
        });
        return;
      }

      tgt.sta = Math.max(0, tgt.sta - 28);
      this.performAttack(atk, tgt, mv, quality);
      return;
    }

    this.phase = 'animating';
    if (partner && !partner.ko && !partner.down) {
      this.executeTeamMoveAnimation(atk, partner, tgt, mv, quality);
      return;
    }
    this.performAttack(atk, tgt, mv, quality);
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
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss'
  ): void {
    const combinedBase = attacker.grapple * 0.72 + Math.max(partner.strike, partner.grapple) * 0.42;
    let dmg = Math.max(12, combinedBase * move.power - target.def * 0.42);
    if (quality === 'perfect') dmg *= 1.45;
    else if (quality === 'good') dmg *= 1.12;
    else dmg *= 0.75;

    if (attacker.tauntBuff) {
      dmg *= 1.25;
      attacker.tauntBuff = false;
    }
    if (this.crowdHype >= 100) dmg *= 1.2;
    if (target.guarding) dmg *= 0.5;

    const eff = getStyleEffectiveness([...attacker.styles, ...partner.styles], target.styles);
    const effectiveMult = eff.multiplier === 0 ? 0.35 : eff.multiplier;
    const finalDmg = softenHit(Math.max(8, Math.round(dmg * effectiveMult * (0.95 + Math.random() * 0.1))), target.maxHp);

    const qualityTag = quality === 'perfect' ? 'PERFECT!! ' : quality === 'good' ? 'GOOD! ' : 'SLOPPY... ';
    this.logText = `${attacker.name} & ${partner.name} hit ${move.name.toUpperCase()}!! ${qualityTag}${finalDmg} DMG!`;
    this.emitSnapshot();

    const atkSpr = attacker.sprite;
    const partSpr = partner.sprite;
    const tgtSpr = target.sprite;

    if (!atkSpr || !partSpr || !tgtSpr) {
      this.applyDamageAndFinish(attacker, target, move, quality, finalDmg);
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
      x: target.homeX + dir * 48,
      y: target.homeY,
      duration: 185,
      ease: 'Quad.easeOut',
      onStart: () => {
        partSpr.setFlipX(dir > 0);
      },
    });
    this.tweens.add({
      targets: atkSpr,
      x: target.homeX - dir * 46,
      y: isAerialLaunch ? target.homeY - 56 : target.homeY,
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
              x: target.homeX + dir * 24,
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
                this.cameras.main.shake(quality === 'perfect' ? 280 : 210, quality === 'perfect' ? 0.018 : 0.013);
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
                    this.applyDamageAndFinish(attacker, target, move, quality, finalDmg);
                  },
                });
              },
            });
          },
        });
      },
    });
  }

  // --- Real Pro-Wrestling Move Animations (Proper Z-Ordering + Expressions + Canvas Impact) ---

  private spawnShockwave(x: number, y: number, color: number): void {
    const ring = this.add.ellipse(x, y, 36, 12, color, 0).setStrokeStyle(4, color, 0.95).setDepth(580);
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

  /** He moves, and the attacker hits nothing but mat. */
  private crashAndMiss(attacker: CombatUnit, target: CombatUnit, move: MoveDef): void {
    const hurt = Math.min(attacker.hp - 1, Math.round(attacker.maxHp * CRASH_DAMAGE[move.launch ?? 'ropes']));
    this.logText = `${target.name} DODGES! ${attacker.name} misses the ${move.name}!`;
    this.emitSnapshot();
    const settle = () => {
      attacker.hp = Math.max(1, attacker.hp - hurt);
      this.showFloatingText(attacker.homeX, attacker.homeY - 115, `-${hurt} CRASHED!`, '#ff8a47');
      this.setIdleExpression(target);
      this.emitSnapshot();
      this.returnAttackerAndAdvance(attacker);
    };
    if (attacker.sprite && target.sprite) {
      void this.animateMove(attacker, target, attacker.sprite, target.sprite, move, 'good', false, 'none', true).then(settle);
    } else {
      settle();
    }
  }

  /** He saw it coming: the move is turned around on the man who tried it. */
  private reverseMove(attacker: CombatUnit, target: CombatUnit, move: MoveDef, predictable: boolean): void {
    const own = target.moves.find((m) => m.kind === 'grapple' && m.suplexArc);
    const counter: MoveDef =
      move.kind === 'strike' || !own
        ? { ...move, name: 'Spinning Backfist', kind: 'strike', suplexArc: false, submission: false }
        : own;
    const stat = counter.kind === 'strike' ? target.strike : target.grapple;
    const dmg = softenHit(Math.max(8, Math.round(stat * 1.25 - attacker.def * 0.45)), attacker.maxHp);
    this.showFloatingText(target.homeX, target.homeY - 150, 'REVERSED!', '#ffd447');
    this.logText = predictable
      ? `${target.name} KNEW IT WAS COMING! Reverses the ${move.name}! ${dmg} DMG!`
      : `${target.name} REVERSES the ${move.name}! ${dmg} DMG!`;
    this.emitSnapshot();
    const settle = () => {
      attacker.hp = Math.max(0, attacker.hp - dmg);
      this.showFloatingText(attacker.homeX, attacker.homeY - 115, `-${dmg}`, '#ff8a47');
      if (attacker.hp <= 0) this.knockDown(attacker);
      this.emitSnapshot();
      this.returnAttackerAndAdvance(target);
    };
    if (attacker.sprite && target.sprite) {
      void this.animateMove(target, attacker, target.sprite, attacker.sprite, counter, 'good', dmg >= attacker.hp, 'none').then(settle);
    } else {
      settle();
    }
  }

  private performAttack(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss'
  ): void {
    if (this.pullDownClimber(attacker, target)) return;
    if (move.launch && Math.random() < crashChance(move.launch, this.conditionOf(target), quality)) {
      this.crashAndMiss(attacker, target, move);
      return;
    }
    const special = /^(wpn_|area_|team_|cage_|cheat|rival_low)/.test(move.id);
    if (!special) {
      const repeats = this.repeatsOf(attacker.uid, move);
      this.recentMoves.set(attacker.uid, [...(this.recentMoves.get(attacker.uid) ?? []), this.moveKey(move)].slice(-3));
      const isStrike = move.kind === 'strike' && !move.launch;
      if (!move.launch && Math.random() < reversalChance(this.conditionOf(target), { repeats, quality, strike: isStrike })) {
        this.reverseMove(attacker, target, move, repeats > 0);
        return;
      }
    }
    const baseStat = move.kind === 'strike' ? attacker.strike : attacker.grapple;
    let dmg = baseStat * move.power - target.def * 0.45;
    dmg = Math.max(8, dmg);

    if (move.needsTiming) {
      if (quality === 'perfect') dmg *= 1.45;
      else if (quality === 'good') dmg *= 1.12;
      else dmg *= 0.72;
    }
    if (attacker.tauntBuff) {
      dmg *= 1.25;
      attacker.tauntBuff = false;
    }
    if (attacker.team === 'player' && this.crowdHype >= 100) {
      dmg *= 1.2;
    }
    if (target.guarding) {
      dmg *= 0.5;
    }

    // 12-Style Wrestling Type Matchup Effectiveness (4x, 2x, 1x, 0.5x, 0.25x, 0x immune!)
    const eff = getStyleEffectiveness(attacker.styles, target.styles);
    const isWeaponOrSpecial = move.id.startsWith('wpn_') || move.id.startsWith('area_') || move.id.startsWith('team_');
    let effectiveMult = eff.multiplier;
    if (effectiveMult === 0 && (move.needsTiming || isWeaponOrSpecial)) {
      // Timed grapples & weapons break through immunity at 0.25x chip so battles never softlock
      effectiveMult = 0.25;
    }

    // Early-game damage spike protection for rival attacks so Lv 1-2 matches & roving clashes feel fair
    const avgLv = gameState.getAverageLevel();
    if (attacker.team === 'rival') {
      dmg *= rivalEdge(gameState.data.wins).damage;
      if (avgLv <= 1) {
        effectiveMult = Math.min(effectiveMult, 1.45);
      } else if (avgLv === 2) {
        effectiveMult = Math.min(effectiveMult, 1.55);
      } else {
        effectiveMult = Math.min(effectiveMult, 2.0);
      }
    }
    dmg *= effectiveMult;

    let finalDmg = effectiveMult === 0 ? 0 : Math.max(4, softenHit(Math.round(dmg * (0.94 + Math.random() * 0.12)), target.maxHp, move.launch ? LAUNCH_HIT_CAP[move.launch] : undefined));

    // Cap single rival opener / early-game hit so a rival never chunks 50-70% HP before the player acts
    if (attacker.team === 'rival' && finalDmg > 0) {
      const learning = gameState.data.wins < 3;
      if (this.totalTurns === 0 || (learning && this.roundNumber === 1)) {
        finalDmg = Math.min(finalDmg, Math.max(12, Math.round(target.maxHp * 0.26)));
      } else if (learning) {
        finalDmg = Math.min(finalDmg, Math.max(16, Math.round(target.maxHp * 0.36)));
      }
    }

    if (move.kind === 'strike' && move.staminaCost === 0) {
      attacker.sta = Math.min(attacker.maxSta, attacker.sta + 8);
    }

    const qualityTag =
      move.needsTiming && quality === 'perfect'
        ? 'PERFECT!! '
        : move.needsTiming && quality === 'good'
        ? 'GOOD! '
        : move.needsTiming
        ? 'SLOPPY... '
        : '';

    const effTag = eff.label ? ` [${eff.label}]` : '';
    if (eff.label) {
      this.showFloatingText(target.homeX, target.homeY - 150, eff.label, eff.color);
    }

    this.logText =
      finalDmg === 0
        ? `${attacker.name}'s ${move.name.toUpperCase()} has NO EFFECT on ${target.name}!! (${eff.label})`
        : `${attacker.name} hits ${move.name.toUpperCase()}! ${qualityTag}${finalDmg} DMG!${effTag}`;
    this.emitSnapshot();

    const hold = this.rollSubmission(attacker, target, move, quality, finalDmg);
    const atkSpr = attacker.sprite;
    const tgtSpr = target.sprite;
    if (!atkSpr || !tgtSpr) {
      this.applyDamageAndFinish(attacker, target, move, quality, finalDmg, hold);
      return;
    }

    const staysDown = hold === 'tap' || finalDmg >= target.hp;
    void this.animateMove(attacker, target, atkSpr, tgtSpr, move, quality, staysDown, hold).then(
      () => this.applyDamageAndFinish(attacker, target, move, quality, finalDmg, hold)
    );
  }

  // --- Move choreography ---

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

  /** Carries a body along an arc by its middle, so lifts and falls turn about the hips, not the boots. */
  private carry(
    unit: CombatUnit,
    spr: Phaser.GameObjects.Sprite,
    path: { from: Phaser.Math.Vector2; to: Phaser.Math.Vector2; arc?: number },
    turn: { from: number; to: number },
    duration: number,
    ease: string
  ): Promise<void> {
    const half = unit.visibleHeight / 2;
    const place = (t: number) => {
      const angle = Phaser.Math.Linear(turn.from, turn.to, t);
      const rad = Phaser.Math.DegToRad(angle);
      const cx = Phaser.Math.Linear(path.from.x, path.to.x, t);
      const cy = Phaser.Math.Linear(path.from.y, path.to.y, t) - Math.sin(t * Math.PI) * (path.arc ?? 0);
      spr.setPosition(cx - Math.sin(rad) * half, cy + Math.cos(rad) * half).setAngle(angle);
    };
    place(0);
    return new Promise((resolve) => {
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        ease,
        onUpdate: (tw) => place(tw.getValue() ?? 1),
        onComplete: () => {
          place(1);
          resolve();
        },
      });
    });
  }

  /** Lays the target flat with the attacker across the chest. Returns where to show the count. */
  private poseForPin(attacker: CombatUnit, target: CombatUnit, depth: number): { x: number; y: number } {
    const dir = attacker.team === 'player' ? 1 : -1;
    const reach = Math.ceil(target.visibleHeight * 0.62) + 4;
    const w = this.scale.width;
    const x = Phaser.Math.Clamp(target.down ? target.sprite?.x ?? target.homeX : target.homeX, reach, Math.max(reach, w - reach));
    const y = target.homeY;
    target.sprite?.setDepth(depth).setAngle(0).setFrame(POSE.FLAT).setPosition(x, y);
    const atkSpr = attacker.sprite;
    if (atkSpr) {
      atkSpr.setDepth(depth + 4).setAngle(0).setFrame(POSE.COVER);
      this.tweens.add({
        targets: atkSpr,
        x: x + dir * target.visibleHeight * 0.02,
        y: y - target.visibleHeight * 0.1,
        duration: 200,
        ease: 'Quad.easeOut',
      });
    }
    return { x, y };
  }

  private async animateMove(
    attacker: CombatUnit,
    target: CombatUnit,
    atk: Phaser.GameObjects.Sprite,
    tgt: Phaser.GameObjects.Sprite,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss',
    finishes: boolean,
    hold: HoldOutcome,
    crashed = false
  ): Promise<void> {
    const V = Phaser.Math.Vector2;
    const dir = attacker.team === 'player' ? 1 : -1;
    const depth = Math.max(atk.depth, tgt.depth) + 10;
    const H = attacker.visibleHeight;
    const T = target.visibleHeight;
    const floorY = target.homeY;
    const name = move.name.toLowerCase();
    const has = (...keys: string[]) => keys.some((k) => name.includes(k));
    const edge = T * 0.6;
    const onScreen = (x: number) => Phaser.Math.Clamp(x, edge, Math.max(edge, this.scale.width - edge));

    const impact = (x: number, heavy: boolean) => {
      sound.playSfx('sfx_slam');
      const perfect = quality === 'perfect';
      const color = perfect ? 0xffd447 : 0xffffff;
      if (perfect) sound.playSfx('sfx_crowd_pop');
      this.cameras.main.shake(perfect ? 260 : heavy ? 185 : 140, perfect ? 0.017 : heavy ? 0.011 : 0.008);
      this.spawnImpactBurst(x, floorY - 18, color, perfect ? 26 : 18);
      this.spawnShockwave(x, floorY - 6, color);
      this.flashDamage(tgt);
    };
    const approach = async (gap: number) => {
      atk.setDepth(depth + 4).setFrame(POSE.WALK_2);
      tgt.setDepth(depth);
      await this.tween({
        targets: atk,
        x: target.homeX - dir * gap,
        y: floorY,
        duration: 190,
        ease: 'Quad.easeOut',
        onUpdate: () => (attacker.groundY = atk.y),
      });
      attacker.groundY = floorY;
    };
    /** Both bodies bounce once, the attacker rises first, then the target if he still can. */
    const recover = async () => {
      await this.tween({ targets: tgt, y: floorY - 9, duration: 80, yoyo: true, ease: 'Quad.easeOut' });
      await this.wait(170);
      atk.setAngle(0).setFrame(POSE.EXHAUSTED);
      await this.wait(170);
      // Step back off him, so nobody gets up through the man standing over him
      atk.setFrame(POSE.WALK_1);
      const clearX = target.homeX - dir * Math.max(H, T) * 0.62;
      await this.tween({ targets: atk, x: clearX, y: floorY, duration: 150, ease: 'Quad.easeOut' });
      atk.setFrame(POSE.IDLE);
      if (finishes) return;
      tgt.setFrame(POSE.EXHAUSTED);
      await this.wait(190);
      tgt.setFrame(POSE.WALK_1);
      await this.tween({ targets: tgt, x: target.homeX, y: target.homeY, duration: 170, ease: 'Quad.easeOut' });
      this.setIdleExpression(target);
    };

    const face = (spr: Phaser.GameObjects.Sprite, d: number) => spr.setFlipX(d < 0);
    /** Runs along the mat with a real stride. */
    const runTo = async (unit: CombatUnit, spr: Phaser.GameObjects.Sprite, x: number, ms: number) => {
      const start = this.time.now;
      await this.tween({
        targets: spr,
        x,
        y: floorY,
        duration: ms,
        ease: 'Linear',
        onUpdate: () => {
          unit.groundY = floorY;
          spr.setFrame(Math.floor((this.time.now - start) / 75) % 2 ? POSE.WALK_1 : POSE.WALK_2);
        },
      });
    };
    const bounceOffRope = async (spr: Phaser.GameObjects.Sprite, d: number) => {
      sound.playSfx('sfx_menu_move');
      spr.setFrame(POSE.HURT);
      await this.tween({ targets: spr, x: spr.x + d * 12, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
    };
    /** Knocks him off his feet, head away from the attacker. */
    const knockBack = async (heavy: boolean, distance = 0.45) => {
      const from = new V(tgt.x, floorY - T / 2);
      const to = new V(onScreen(tgt.x + dir * T * distance), floorY - T * 0.1);
      face(tgt, -dir);
      tgt.setFrame(POSE.HURT);
      await this.carry(target, tgt, { from, to, arc: T * 0.18 }, { from: 0, to: dir * 90 }, 230, 'Quad.easeIn');
      tgt.setFrame(POSE.FLAT).setAngle(0).setPosition(to.x, floorY);
      impact(to.x, heavy);
    };
    const smack = (height: number) => {
      sound.playSfx('sfx_hit');
      this.cameras.main.shake(110, 0.008);
      this.spawnImpactBurst(tgt.x - dir * T * 0.1, floorY - Math.round(T * height), 0xffffff, 16);
      this.flashDamage(tgt);
    };
    /** The dodge: he slips aside while the attacker eats the mat. */
    const crashLanding = async (x: number) => {
      atk.setAngle(0).setFrame(POSE.COVER).setPosition(onScreen(x), floorY);
      sound.playSfx('sfx_slam');
      this.cameras.main.shake(170, 0.011);
      this.spawnShockwave(atk.x, floorY - 6, 0xffffff);
      this.flashDamage(atk);
      await this.wait(430);
      face(atk, dir);
      atk.setFrame(POSE.EXHAUSTED);
      await this.wait(260);
      face(tgt, -dir);
      tgt.setFrame(POSE.WALK_1).setAngle(0);
      await this.tween({ targets: tgt, x: target.homeX, y: target.homeY, duration: 170, ease: 'Quad.easeOut' });
      this.setIdleExpression(target);
    };
    const nearRope = dir > 0 ? this.ring.left + H * 0.22 : this.ring.right - H * 0.22;
    const farRope = dir > 0 ? this.ring.right - T * 0.16 : this.ring.left + T * 0.16;
    const offRopes = move.launch === 'ropes' || has('lariat');
    const offTopRope = this.hasRopes() && (move.launch === 'top_rope' || has('splash', 'moonsault'));

    if (offTopRope) {
      const ontoStanding = !target.down && has('missile', 'crossbody');
      if (!target.down) {
        // Put him where the dive needs him: flat for a splash, dazed on his feet for a dropkick
        await approach(H * 0.5);
        atk.setFrame(POSE.STRIKE);
        smack(0.7);
        if (ontoStanding) tgt.setFrame(POSE.HURT);
        else await knockBack(false, 0.25);
      }
      face(atk, -dir);
      await runTo(attacker, atk, nearRope, 260);
      face(atk, dir);
      atk.setFrame(POSE.OVERHEAD).setDepth(depth + 8);
      const perch = Math.max(this.lastTopHudSafeY + H * 0.86, Math.min(this.ring.postY, floorY - H * 0.3));
      const postX = dir > 0 ? this.ring.postLeft : this.ring.postRight;
      await this.tween({ targets: atk, x: postX, y: perch, duration: 260, ease: 'Quad.easeOut' });
      atk.setFrame(POSE.TAUNT);
      sound.playSfx('sfx_crowd_pop', { volume: 0.6 });
      await this.wait(quality === 'perfect' ? 420 : 280);

      if (crashed) {
        tgt.setFrame(ontoStanding ? POSE.WALK_1 : POSE.COVER);
        this.tweens.add({ targets: tgt, x: onScreen(tgt.x + dir * T * 0.6), duration: 240, delay: 90, ease: 'Quad.easeOut' });
      }
      const landing = tgt.x;
      const missile = has('missile');
      atk.setFrame(missile ? POSE.KICK : has('elbow') ? POSE.AIRBORNE : POSE.COVER);
      const flip = has('moonsault') ? -dir * 360 : 0;
      await this.carry(
        attacker,
        atk,
        {
          from: new V(atk.x, perch - H / 2),
          to: new V(landing - dir * (ontoStanding ? T * 0.3 : 0), floorY - H / 2 - (ontoStanding ? T * 0.2 : T * 0.08)),
          arc: H * (has('moonsault', 'frog') ? 0.42 : 0.24),
        },
        missile ? { from: -dir * 20, to: -dir * 62 } : { from: 0, to: flip },
        has('moonsault') ? 470 : 380,
        'Sine.easeIn'
      );
      attacker.groundY = floorY;
      if (crashed) {
        await crashLanding(landing);
        return;
      }
      if (ontoStanding) {
        smack(0.65);
        const down = knockBack(true, 0.5);
        await this.tween({ targets: atk, y: floorY, angle: 0, duration: 190, ease: 'Quad.easeIn' });
        atk.setFrame(POSE.COVER);
        await down;
      } else {
        impact(landing, true);
        await this.tween({ targets: atk, y: atk.y - T * 0.12, duration: 90, yoyo: true, ease: 'Quad.easeOut' });
      }
      await this.wait(180);
      await recover();
      return;
    }

    if (offRopes && has('whip', 'lariat')) {
      // Irish whip: send him into the far ropes and meet him on the way back.
      await approach(H * 0.36);
      atk.setFrame(POSE.REACH);
      tgt.setFrame(POSE.HURT);
      await this.wait(130);
      atk.setFrame(POSE.STRIKE);
      face(tgt, dir);
      await runTo(target, tgt, farRope, 270);
      await bounceOffRope(tgt, dir);
      face(tgt, -dir);
      atk.setFrame(POSE.WALK_1);
      if (crashed) {
        await runTo(target, tgt, atk.x + dir * T * 0.35, 190);
        atk.setFrame(POSE.STRIKE);
        tgt.setFrame(POSE.EXHAUSTED);
        await this.tween({ targets: tgt, x: onScreen(atk.x - dir * T * 0.5), duration: 170, ease: 'Linear' });
        await crashLanding(atk.x + dir * H * 0.4);
        return;
      }
      await runTo(target, tgt, atk.x + dir * H * 0.42, 210);
      atk.setFrame(POSE.STRIKE);
      smack(0.75);
      await knockBack(true, 0.2);
      await recover();
      return;
    }

    if (offRopes) {
      // Bounce off his own ropes and hit at full speed.
      face(atk, -dir);
      await runTo(attacker, atk, nearRope, 200);
      await bounceOffRope(atk, -dir);
      face(atk, dir);
      atk.setDepth(depth + 4);
      const boot = has('boot');
      const airborne = has('dropkick', 'crossbody');
      const hitX = tgt.x - dir * H * (boot ? 0.5 : 0.62);
      await runTo(attacker, atk, hitX, 230);
      if (crashed) {
        tgt.setFrame(POSE.WALK_1);
        this.tweens.add({ targets: tgt, x: onScreen(tgt.x - dir * T * 0.55), y: floorY - T * 0.1, duration: 170 });
        atk.setFrame(boot ? POSE.KICK : POSE.COVER);
        await this.tween({ targets: atk, x: onScreen(hitX + dir * H * 0.9), duration: 200, ease: 'Quad.easeOut' });
        await crashLanding(atk.x);
        return;
      }
      if (boot) {
        atk.setFrame(POSE.KICK);
        smack(0.75);
        await knockBack(true, 0.5);
      } else {
        const kick = has('dropkick');
        atk.setFrame(kick ? POSE.KICK : has('shoulder') ? POSE.WAIST_LOCK : POSE.COVER);
        const lift = airborne ? T * 0.34 : has('shoulder') ? T * 0.12 : T * 0.2;
        const tilt = kick ? -dir * 58 : 0;
        await this.carry(
          attacker,
          atk,
          { from: new V(atk.x, floorY - H / 2), to: new V(tgt.x - dir * T * 0.28, floorY - H / 2 - lift), arc: H * 0.08 },
          { from: 0, to: tilt },
          150,
          'Quad.easeOut'
        );
        smack(airborne ? 0.7 : 0.45);
        const down = knockBack(true, 0.55);
        await this.tween({ targets: atk, x: atk.x + dir * T * 0.18, y: floorY, angle: 0, duration: 200, ease: 'Quad.easeIn' });
        atk.setFrame(POSE.COVER);
        await down;
      }
      await recover();
      return;
    }

    if (move.kind === 'strike' && target.down) {
      // Nobody throws a jab at a man on his back: drop an elbow on him.
      const x = tgt.x;
      await approach(H * 0.4);
      atk.setFrame(POSE.OVERHEAD);
      await this.wait(150);
      atk.setFrame(POSE.AIRBORNE);
      await this.carry(
        attacker,
        atk,
        { from: new V(atk.x, floorY - H / 2), to: new V(x, floorY - H / 2 - T * 0.06), arc: H * 0.3 },
        { from: 0, to: 0 },
        260,
        'Sine.easeIn'
      );
      impact(x, false);
      await this.wait(160);
      await recover();
      return;
    }

    if (move.kind === 'strike') {
      const jabs = has('jab', 'combo');
      const spin = has('backfist', 'enzuigiri');
      const flying = has('dropkick', 'enzuigiri');
      const kick = has('kick', 'boot', 'enzuigiri');
      const chop = has('chop');
      const boot = has('boot');
      await this.tween({ targets: atk, x: attacker.homeX - dir * 14, duration: 90, ease: 'Quad.easeOut' });
      await approach(H * (has('elbow', 'forearm') ? 0.42 : 0.56));
      if (chop) {
        atk.setFrame(POSE.OVERHEAD);
        await this.wait(190);
      }
      if (has('headbutt')) {
        // Grab him by the head, rear back, and drive forward
        await approach(H * 0.36);
        atk.setFrame(POSE.WAIST_LOCK);
        await this.tween({ targets: atk, angle: -dir * 16, duration: 190, ease: 'Quad.easeOut' });
        await this.tween({ targets: atk, angle: dir * 20, duration: 80, ease: 'Quad.easeIn' });
        tgt.setFrame(POSE.HURT);
        smack(0.9);
        await this.tween({ targets: tgt, x: target.homeX + dir * T * 0.14, angle: dir * 10, duration: 130 });
        await this.wait(140);
        await this.tween({ targets: [atk, tgt], angle: 0, duration: 120 });
        await this.tween({ targets: tgt, x: target.homeX, duration: 120 });
        if (finishes) await knockBack(false, 0.3);
        await recover();
        return;
      }
      if (has('uppercut')) {
        // Dip low, then come up through the chin and lift him off his feet
        atk.setFrame(POSE.WAIST_LOCK);
        await this.tween({ targets: atk, y: floorY + 6, angle: dir * 12, duration: 170, ease: 'Quad.easeOut' });
        atk.setFrame(POSE.OVERHEAD);
        await this.tween({ targets: atk, y: floorY - T * 0.1, angle: -dir * 8, duration: 90, ease: 'Quad.easeOut' });
        tgt.setFrame(POSE.HURT);
        smack(0.8);
        await this.tween({ targets: tgt, y: floorY - T * 0.13, angle: dir * 14, duration: 120, yoyo: true, hold: 40 });
        await this.tween({ targets: atk, y: floorY, angle: 0, duration: 120, ease: 'Quad.easeIn' });
        if (finishes) await knockBack(false, 0.3);
        await recover();
        return;
      }
      if (has('haymaker')) {
        // A long wind-up away from him, then a swing that carries the whole body
        atk.setFrame(POSE.TAUNT);
        await this.tween({ targets: atk, x: atk.x - dir * H * 0.3, angle: -dir * 14, duration: 260, ease: 'Quad.easeOut' });
        atk.setFrame(POSE.STRIKE);
        await this.tween({ targets: atk, x: tgt.x - dir * H * 0.45, angle: dir * 14, duration: 90, ease: 'Quad.easeIn' });
        tgt.setFrame(POSE.HURT);
        smack(0.68);
        await knockBack(false, 0.35);
        await this.tween({ targets: atk, angle: 0, duration: 120 });
        await recover();
        return;
      }
      if (spin) {
        for (let i = 0; i < 2; i++) {
          face(atk, -dir);
          await this.wait(65);
          face(atk, dir);
          await this.wait(65);
        }
      }
      if (jabs) {
        for (let i = 0; i < 2; i++) {
          atk.setFrame(POSE.STRIKE);
          tgt.setFrame(POSE.HURT);
          smack(0.72);
          await this.wait(110);
          atk.setFrame(POSE.IDLE);
          await this.wait(80);
        }
      }
      if (flying) {
        atk.setFrame(POSE.KICK);
        const tilt = -dir * (has('dropkick') ? 58 : 28);
        const x = tgt.x - dir * H * 0.34;
        await this.carry(
          attacker,
          atk,
          { from: new V(atk.x, floorY - H / 2), to: new V(x, floorY - H / 2 - T * 0.3), arc: H * 0.06 },
          { from: 0, to: tilt },
          160,
          'Quad.easeOut'
        );
      } else {
        atk.setFrame(kick ? POSE.KICK : has('elbow', 'forearm') ? POSE.REACH : POSE.STRIKE);
      }
      tgt.setFrame(POSE.HURT);
      smack(chop ? 0.6 : 0.72);
      const drops = finishes || boot || has('dropkick');
      if (drops) {
        const down = knockBack(false, 0.3);
        if (flying) {
          await this.tween({ targets: atk, y: floorY, angle: 0, duration: 180, ease: 'Quad.easeIn' });
          atk.setFrame(POSE.COVER);
        }
        await down;
        await recover();
        return;
      }
      if (flying) {
        await this.tween({ targets: atk, y: floorY, angle: 0, duration: 160, ease: 'Quad.easeIn' });
        atk.setFrame(POSE.IDLE);
      }
      await this.tween({
        targets: tgt,
        x: target.homeX + dir * T * 0.16,
        duration: 120,
        hold: 130,
        ease: 'Quad.easeOut',
        yoyo: true,
      });
      atk.setFrame(POSE.IDLE);
      this.setIdleExpression(target);
      return;
    }

    if (!move.suplexArc) {
      // Mat hold: take him down on his chest, kneel on the back and wrench.
      await approach(H * 0.32);
      atk.setFrame(POSE.WAIST_LOCK);
      tgt.setFrame(POSE.HURT);
      await this.wait(130);
      tgt.setFrame(POSE.COVER).setX(onScreen(target.homeX));
      impact(tgt.x, false);
      atk.setFrame(POSE.EXHAUSTED).setPosition(tgt.x + dir * T * 0.1, floorY - T * 0.09);
      for (let i = 0; i < 3; i++) {
        await this.tween({ targets: atk, angle: -dir * 13, duration: 130, yoyo: true, ease: 'Sine.easeInOut' });
        this.flashDamage(tgt);
        this.cameras.main.shake(80, 0.005);
      }
      if (hold === 'tap') {
        this.showFloatingText(tgt.x, floorY - T * 0.45, 'TAP! TAP! TAP!', '#ffd447');
        await this.wait(420);
      }
      atk.setAngle(0);
      await recover();
      return;
    }

    const gap = H * 0.27;
    const lockX = target.homeX - dir * gap;
    const standing = new V(target.homeX, floorY - T / 2);

    if (has('ddt', 'cutter', 'neckbreaker', 'piledriver', 'driver')) {
      // Front facelock, spike him on his head, topple onto his chest.
      await approach(gap);
      atk.setFrame(POSE.REACH);
      tgt.setFrame(POSE.REACH);
      await this.wait(170);
      const up = new V(lockX + dir * H * 0.16, floorY - T * 0.72);
      atk.setFrame(POSE.WAIST_LOCK);
      tgt.setFrame(POSE.HURT);
      await this.carry(target, tgt, { from: standing, to: up }, { from: 0, to: -dir * 180 }, 230, 'Quad.easeOut');
      tgt.setFrame(POSE.UPSIDE_DOWN).setAngle(0).setPosition(up.x, up.y + T / 2);
      await this.wait(quality === 'perfect' ? 220 : 120);
      atk.setFrame(POSE.EXHAUSTED);
      await this.tween({ targets: tgt, y: floorY, duration: 95, ease: 'Cubic.easeIn' });
      impact(tgt.x, true);
      await this.wait(110);
      tgt.setFrame(POSE.COVER).setPosition(onScreen(up.x + dir * T * 0.4), floorY);
      await recover();
      return;
    }

    if (has('whirl', 'tornado', 'sidewalk', 'cyclone')) {
      // Scoops him up sideways and swings him around before planting him.
      await approach(gap);
      atk.setFrame(POSE.WAIST_LOCK);
      tgt.setFrame(POSE.HURT);
      await this.wait(140);
      const chest = floorY - H * 0.42;
      tgt.setAngle(0).setFrame(POSE.FLAT);
      await new Promise<void>((resolve) => {
        this.tweens.addCounter({
          from: 0,
          to: quality === 'perfect' ? 2.5 : 1.5,
          duration: quality === 'perfect' ? 880 : 580,
          ease: 'Sine.easeIn',
          onUpdate: (tw) => {
            const side = Math.cos((tw.getValue() ?? 0) * Math.PI * 2);
            face(atk, side >= 0 ? dir : -dir);
            face(tgt, side >= 0 ? -dir : dir);
            tgt.setPosition(lockX + dir * side * H * 0.3, chest).setDepth(side > -0.2 ? depth + 6 : depth - 2);
          },
          onComplete: () => resolve(),
        });
      });
      face(atk, dir);
      face(tgt, -dir);
      atk.setFrame(POSE.REACH);
      const plantX = onScreen(lockX + dir * H * 0.6);
      await this.tween({ targets: tgt, x: plantX, y: floorY, duration: 140, ease: 'Cubic.easeIn' });
      impact(plantX, true);
      await recover();
      return;
    }

    if (has('gutwrench', 'exploder', 'belly', 'hurricanrana')) {
      // A throw: he leaves the attacker's hands and flies across the ring.
      const rana = has('hurricanrana');
      await approach(gap);
      atk.setFrame(rana ? POSE.OVERHEAD : POSE.WAIST_LOCK);
      tgt.setFrame(POSE.HURT).setDepth(depth + 6);
      await this.wait(170);
      const farX = onScreen(lockX - dir * H * 1.15);
      if (rana) {
        // Up onto his shoulders, then over backwards, taking him along
        atk.setFrame(POSE.UPSIDE_DOWN);
        await this.tween({ targets: atk, x: target.homeX, y: floorY - T * 0.62, duration: 210, ease: 'Quad.easeOut' });
        await this.wait(90);
        this.tweens.add({ targets: atk, x: lockX, y: floorY, duration: 230, ease: 'Quad.easeIn' });
      } else {
        atk.setFrame(POSE.OVERHEAD);
      }
      await this.carry(
        target,
        tgt,
        { from: standing, to: new V(farX, floorY - T * 0.1), arc: H * 0.75 },
        { from: 0, to: -dir * 450 },
        quality === 'perfect' ? 520 : 430,
        'Sine.easeIn'
      );
      face(tgt, dir);
      tgt.setFrame(POSE.FLAT).setAngle(0).setPosition(farX, floorY);
      atk.setAngle(0).setFrame(rana ? POSE.EXHAUSTED : POSE.TAUNT).setPosition(lockX, floorY);
      face(atk, -dir);
      impact(farX, true);
      await this.wait(220);
      face(atk, dir);
      await recover();
      face(tgt, -dir);
      return;
    }

    if (has('suplex', 'backdrop', 'northern lights', 'belly', 'dragon', 'exploder', 'hurricanrana')) {
      const bridges = has('german', 'dragon', 'northern lights', 'bridg', 'tiger');
      await approach(gap);
      atk.setFrame(bridges ? POSE.WAIST_LOCK : POSE.REACH);
      tgt.setFrame(POSE.HURT).setDepth(depth + 2);
      await this.wait(170);
      // Hoist: his boots swing up over the attacker until he hangs upside down.
      atk.setFrame(POSE.OVERHEAD);
      const peak = new V(lockX, floorY - H * 0.62 - T * 0.5);
      await this.carry(
        target,
        tgt,
        { from: standing, to: peak, arc: H * 0.08 },
        { from: 0, to: -dir * 180 },
        280,
        'Sine.easeInOut'
      );
      tgt.setFrame(POSE.UPSIDE_DOWN).setAngle(0).setPosition(peak.x, peak.y + T / 2).setDepth(depth + 6);
      await this.wait(quality === 'perfect' ? 360 : 190);
      // Both go over backwards; he lands flat behind the attacker.
      const landX = onScreen(lockX - dir * H * 0.95);
      const fallMs = 250;
      const fallen = this.carry(
        target,
        tgt,
        { from: peak, to: new V(landX, floorY - T * 0.1), arc: H * 0.06 },
        { from: 0, to: -dir * 90 },
        fallMs,
        'Quad.easeIn'
      );
      const arch = this.tween({
        targets: atk,
        angle: -dir * (bridges ? 26 : 62),
        duration: bridges ? fallMs * 0.45 : fallMs,
        ease: 'Quad.easeIn',
      }).then(() => {
        if (bridges) atk.setAngle(0).setFrame(POSE.BRIDGE).setX(lockX - dir * H * 0.22);
      });
      await Promise.all([fallen, arch]);
      tgt.setFrame(POSE.FLAT).setAngle(0).setPosition(landX, floorY);
      atk.setAngle(0);
      if (!bridges) atk.setFrame(POSE.FLAT).setPosition(lockX - dir * H * 0.3, floorY + 3);
      impact(landX, true);
      if (bridges) await this.wait(260);
      await recover();
      return;
    }

    // Slams and powerbombs: press him overhead, then drive him down in front.
    await approach(gap);
    atk.setFrame(POSE.WAIST_LOCK);
    tgt.setFrame(POSE.HURT).setDepth(depth + 6);
    await this.wait(150);
    atk.setFrame(POSE.OVERHEAD);
    const held = new V(lockX, floorY - H * 1.05);
    await this.carry(target, tgt, { from: standing, to: held }, { from: 0, to: dir * 90 }, 270, 'Sine.easeInOut');
    tgt.setFrame(POSE.FLAT).setAngle(0).setPosition(held.x, held.y + T * 0.08);
    await this.wait(quality === 'perfect' ? 380 : 220);
    atk.setFrame(POSE.REACH);
    const slamX = onScreen(lockX + dir * H * 0.62);
    await this.tween({ targets: tgt, x: slamX, y: floorY, duration: 150, ease: 'Cubic.easeIn' });
    impact(slamX, true);
    await recover();
  }

  private applyDamageAndFinish(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss',
    dmg: number,
    hold: HoldOutcome = 'none'
  ): void {
    target.hp = Math.max(0, target.hp - dmg);
    // Heavy hits also sap a little target stamina
    target.sta = Math.max(0, target.sta - Math.round(dmg * 0.18));

    const dmgColor = quality === 'perfect' ? '#ffd447' : '#ff6b6b';
    const label = quality === 'perfect' ? `${dmg}! PERFECT` : `-${dmg}`;
    this.showFloatingText(target.homeX, target.homeY - 115, label, dmgColor);

    if (attacker.team === 'player') {
      const hypeGain = move.crowdBonus + (quality === 'perfect' ? 14 : 0);
      this.addCrowdHype(hypeGain);
    }

    // Random Injury Check on heavy hits (never on Turn 1 / before player acts; gentler at Lv 1-2; Coach Kowal drawback adds +20% injury risk)
    const avgLvForInj = gameState.getAverageLevel();
    const baseInjuryChance =
      target.team === 'player' && avgLvForInj <= 2 ? 0.08 : 0.16;
    const injuryChance =
      baseInjuryChance +
      (target.team === 'player' && gameState.data.activeManagerId === 'coach_kowal' ? 0.2 : 0);
    const injuryDmgRatio = target.team === 'player' ? 0.30 : 0.22;
    const canInjureTarget = target.team !== 'player' || this.totalTurns >= 2;
    if (
      canInjureTarget &&
      target.hp > 0 &&
      !target.injury &&
      dmg >= target.maxHp * injuryDmgRatio &&
      Math.random() < injuryChance
    ) {
      const injuries: InjuryKind[] = ['sprained_wrist', 'tweaked_back', 'sore_shoulder', 'bruised_ribs'];
      target.injury = injuries[Math.floor(Math.random() * injuries.length)];
      this.showFloatingText(target.homeX, target.homeY - 145, 'INJURED!', '#ff4757');
      this.logText += ` INJURY: ${target.name} suffered ${getInjuryLabel(target.injury)}!`;
    }

    if (hold === 'tap') {
      this.recordFall(attacker.team, target, `${attacker.name} made ${target.name} tap out to the ${move.name}`);
      sound.playSfx('sfx_bell');
      sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
      this.logText = `${target.name.toUpperCase()} TAPS OUT TO THE ${move.name.toUpperCase()}!!`;
    } else if (target.hp <= 0) {
      this.knockDown(target);
      if (hold === 'rope_break') {
        this.breakAtTheRopes(target);
      }
    } else if (hold === 'rope_break') {
      this.breakAtTheRopes(target);
    } else if (move.submission && quality !== 'miss' && !this.match.isGauntlet) {
      this.logText += ` ${target.name} won't tap!`;
    }

    this.emitSnapshot();
    this.returnAttackerAndAdvance(attacker);
  }

  private executeRivalTurn(rival: CombatUnit): void {
    const activePlayers = this.players.filter((p) => !p.ko && p.activeSlot >= 0);
    if (activePlayers.length === 0) {
      this.checkBattleEnd();
      return;
    }

    const inGauntlet = Boolean(this.match.isGauntlet);
    const downed = activePlayers.find((p) => p.down);
    const climber = activePlayers.find((p) => p.climbing);
    if (rival.climbing) {
      this.executeClimb(rival);
      return;
    }
    if (climber && this.pullDownClimber(rival, climber)) return;
    if (downed && Math.random() < 0.9) {
      if (inGauntlet) this.executeThrowOut(rival, downed);
      else if (this.match.isSteelCage && Math.random() < 0.3) this.executeClimb(rival);
      else this.executeRivalPin(rival, downed);
      return;
    }

    if (rival.sta < 16 && Math.random() < 0.45) {
      rival.guarding = true;
      rival.sta = Math.min(rival.maxSta, rival.sta + 30);
      this.logText = `${rival.name} catches their breath and guards (+30 STA)!`;
      this.emitSnapshot();
      this.time.delayedCall(720, () => this.advanceTurn());
      return;
    }

    const worn = activePlayers.find((p) => !p.down && p.hp / p.maxHp <= 0.45);
    if (this.totalTurns >= 2 && Math.random() < rivalCheatChance(this.match, rival.styles)) {
      this.executeRivalCheat(rival, worn ?? activePlayers[Math.floor(Math.random() * activePlayers.length)]);
      return;
    }
    if (worn && inGauntlet && Math.random() < 0.18) {
      this.executeThrowOut(rival, worn);
      return;
    }
    if (worn && this.match.isSteelCage && rival.sta >= CLIMB_STAMINA && Math.random() < 0.22) {
      this.executeClimb(rival);
      return;
    }

    // If a player unit is low on HP/stamina in a non-Gauntlet match, rival may go for a pin
    // giving active teammates a chance to rush in for a PIN SAVE!
    const vulnerableTarget = activePlayers.find((p) => !p.down && p.hp / p.maxHp <= 0.35);
    if (!this.match.isGauntlet && vulnerableTarget && this.totalTurns >= 2 && rival.sta >= 10 && Math.random() < Math.min(0.45, 0.22 + gameState.data.wins * 0.02)) {
      this.executeRivalPin(rival, vulnerableTarget);
      return;
    }

    const standing = activePlayers.filter((p) => !p.down);
    const targets = standing.length > 0 ? standing : activePlayers;
    if (worn && !inGauntlet && rival.sta >= 18 && Math.random() < 0.18) {
      const holdMove: MoveDef = {
        id: 'rival_hold',
        name: rival.signatureIsHold ? rival.signatureName ?? 'Camel Clutch' : 'Camel Clutch',
        kind: 'grapple',
        staminaCost: 18,
        power: 0.9,
        description: '',
        needsTiming: false,
        suplexArc: false,
        submission: true,
        crowdBonus: 0,
      };
      rival.sta = Math.max(0, rival.sta - holdMove.staminaCost);
      this.time.delayedCall(360, () => this.performAttack(rival, worn, holdMove, 'good'));
      return;
    }

    const wins = gameState.data.wins;
    const edge = rivalEdge(wins);
    // The better the opposition, the more they gang up on whoever is hurting
    const weakest = [...targets].sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
    const target =
      Math.random() < Math.min(0.75, 0.2 + wins * 0.05) ? weakest : targets[Math.floor(Math.random() * targets.length)];
    const move = this.pickRivalMove(rival);
    rival.sta = Math.max(0, rival.sta - move.staminaCost);
    const roll = Math.random();
    const quality: Quality = roll < edge.perfect ? 'perfect' : roll > 1 - edge.miss ? 'miss' : 'good';
    this.time.delayedCall(360, () => this.performAttack(rival, target, move, quality));
  }

  /** Rivals wrestle with their own move list: strikes, throws, rope running, dives and a signature. */
  private pickRivalMove(rival: CombatUnit): MoveDef {
    const strike: MoveDef = this.nextStrike(rival, rival.moves.find((m) => m.kind === 'strike' && !m.launch) ?? {
      id: 'rival_strike',
      name: 'Heavy Forearm',
      kind: 'strike',
      staminaCost: 0,
      power: 1.0,
      description: '',
      needsTiming: false,
      crowdBonus: 0,
    });
    // Nothing heavy before the player has had a turn
    if (this.totalTurns === 0) return strike;
    const avgLv = gameState.getAverageLevel();
    const options: Array<[number, MoveDef]> = [[0.36, strike]];
    const add = (weight: number, m: MoveDef | undefined, power: number) => {
      if (!m || rival.sta < m.staminaCost) return;
      // He does not walk into the same reversal twice
      options.push([this.repeatsOf(rival.uid, m) > 0 ? weight * 0.12 : weight, { ...m, power }]);
    };
    if (this.hasRopes()) {
      add(0.22, rival.moves.find((m) => m.launch === 'ropes'), 1.2);
      add(rival.styles.includes('High Flyer') ? 0.26 : 0.12, rival.moves.find((m) => m.launch === 'top_rope'), 1.6);
    }
    add(0.24, rival.moves.find((m) => m.kind === 'grapple' && m.suplexArc), 1.25);
    add(
      avgLv <= 2 ? 0.14 : 0.24,
      {
        id: 'rival_sig',
        name: rival.signatureName ?? 'Heavy Slam',
        kind: 'grapple',
        staminaCost: 24,
        power: 1,
        description: '',
        needsTiming: true,
        suplexArc: !rival.signatureIsHold,
        submission: rival.signatureIsHold,
        crowdBonus: 0,
      },
      avgLv <= 2 ? 1.4 : 1.6
    );
    let pick = Math.random() * options.reduce((sum, [w]) => sum + w, 0);
    for (const [w, m] of options) {
      pick -= w;
      if (pick <= 0) return m;
    }
    return strike;
  }

  /** Heels bend the rules, and sometimes the referee sees it. */
  private executeRivalCheat(rival: CombatUnit, target: CombatUnit): void {
    const caught = Math.random() < RIVAL_CAUGHT_CHANCE;
    this.logText = `${rival.name} checks if the ref is looking...`;
    this.emitSnapshot();
    this.time.delayedCall(700, () => {
      if (caught) {
        this.showFloatingText(rival.homeX, rival.homeY - 125, 'CAUGHT CHEATING!', '#ff4757');
        if (this.finishRule() === 'elimination') {
          this.disqualifyFromElimination('player', rival);
          return;
        }
        this.recordFall('player', rival, `${rival.name} was disqualified for cheating`, true);
        this.logText = `RING THE BELL!! THE REF CAUGHT ${rival.name.toUpperCase()} CHEATING! DISQUALIFIED!`;
        this.emitSnapshot();
        this.time.delayedCall(1100, () => this.advanceTurn());
        return;
      }
      if (target.hp / target.maxHp <= 0.45) {
        this.executeRivalPin(rival, target, true);
        return;
      }
      target.sta = Math.max(0, target.sta - 20);
      this.performAttack(
        rival,
        target,
        {
          id: 'rival_low_blow',
          name: 'Low Blow',
          kind: 'strike',
          staminaCost: 0,
          power: 1.5,
          description: '',
          needsTiming: false,
          crowdBonus: 0,
        },
        'good'
      );
    });
  }

  private executeRivalPin(rival: CombatUnit, target: CombatUnit, feetOnRopes = false): void {
    rival.sta = Math.max(0, rival.sta - 10);
    const otherPlayers = this.players.filter((p) => !p.ko && !p.down && p.activeSlot >= 0 && p.uid !== target.uid);
    const playerTeamStaRatio =
      otherPlayers.length > 0
        ? otherPlayers.reduce((s, p) => s + p.sta / p.maxSta, 0) / otherPlayers.length
        : 0;
    const saveChance = otherPlayers.length > 0 && playerTeamStaRatio > 0.3 ? Math.min(0.85, 0.35 + playerTeamStaRatio * 0.5) : 0;
    const pinOdds = pinChance(this.conditionOf(target), { feetOnRopes });
    const ropeOdds = feetOnRopes ? 0 : ropeBreakChance(this.match, this.conditionOf(target));

    this.logText = feetOnRopes
      ? `${rival.name} pins ${target.name} with his FEET ON THE ROPES! 1... 2...`
      : `${rival.name} hooks ${target.name}'s leg for a PIN! 1... 2...`;
    sound.playSfx('sfx_slam', { volume: 0.65 });
    this.emitSnapshot();
    const pinDepth = Math.max(rival.sprite?.depth ?? 25, target.sprite?.depth ?? 25) + 10;
    this.poseForPin(rival, target, pinDepth);

    this.time.delayedCall(780, () => {
      rival.sprite?.setAngle(0).setFrame(POSE.WALK_1);
      if (!target.down) target.sprite?.setPosition(target.homeX, target.homeY).setAngle(0);
      this.setIdleExpression(target);
      if (otherPlayers.length > 0 && Math.random() < saveChance) {
        const saver = otherPlayers[0];
        applyPinSave(gameState.data, saver, target);
        this.pinSavedIds.add(target.templateId);
        sound.playSfx('sfx_hit');
        this.cameras.main.shake(150, 0.01);
        this.showFloatingText(target.homeX, target.homeY - 120, 'PIN SAVE! +9 CHEM', '#2ed573');
        this.logText = `PIN SAVE!! ${saver.name} dives in and breaks up ${rival.name}'s pin on ${target.name}! (+9 Chemistry)`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(rival);
        return;
      }

      if (Math.random() < ropeOdds) {
        this.breakAtTheRopes(target);
      } else if (Math.random() < pinOdds) {
        this.recordFall(
          'rival',
          target,
          `${rival.name} pinned ${target.name}${feetOnRopes ? ' with his feet on the ropes' : ''}`
        );
        sound.playSfx('sfx_bell');
        this.showFloatingText(target.homeX, target.homeY - 125, '3!! PINNED!', '#ff4757');
        this.logText = `1... 2... 3!! ${rival.name} PINS ${target.name.toUpperCase()}!!`;
      } else {
        if (target.down) this.getBackUp(target);
        target.sta = Math.min(target.maxSta, target.sta + 8);
        sound.playSfx('sfx_crowd_pop', { volume: 0.65 });
        this.showFloatingText(target.homeX, target.homeY - 120, 'KICKOUT AT 2!', '#38d9ff');
        this.logText = `${target.name} KICKS OUT AT 2!!`;
      }
      this.emitSnapshot();
      this.returnAttackerAndAdvance(rival);
    });
  }

  private checkBattleEnd(): boolean {
    if (this.phase === 'victory' || this.phase === 'defeat') return true;
    const winner = getMatchWinner({
      rule: this.finishRule(),
      fallWonBy: this.fallWonBy,
      playersLeft: this.players.filter((u) => !u.ko).length,
      rivalsLeft: this.rivals.filter((u) => !u.ko).length,
    });
    const byDisqualification = this.wonByDisqualification;

    if (winner === 'player') {
      this.phase = 'victory';
      sound.playSfx('sfx_bell');
      sound.playSfx('sfx_victory');
      this.players.forEach((p) => {
        if (!p.ko && !p.down) p.sprite?.setFrame(7);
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
      });

      const postMatchMoment = gameState.rollPostMatchMoment();

      // If player won a championship belt, immediately update their sprite to physically wear the Gold Belt!
      if (this.match.titleTier) {
        const teamTint = gameState.getTeamTint();
        const teamOverrideHex =
          teamTint !== null ? `#${teamTint.toString(16).padStart(6, '0')}` : undefined;
        this.players.forEach((p) => {
          const hasBelt = gameState.isWrestlerChampion(p.templateId);
          ensureWrestlerTexture(this, p.spriteKey, p.appearance, teamOverrideHex, true, hasBelt);
          p.sprite?.setTexture(p.spriteKey, p.down ? POSE.FLAT : POSE.TAUNT);
        });
      }

      // Play Post-Match Celebration (Face) or Humiliation (Heel) visual!
      const leadP = this.players.find((p) => !p.ko && !p.down) ?? this.players[0];
      if (postMatchMoment.kind === 'celebration') {
        this.spawnPyroBurst();
        if (leadP) {
          leadP.sprite?.setFrame(7);
          this.showFloatingText(leadP.homeX, leadP.homeY - 135, `★ ${postMatchMoment.title}`, '#ffd447');
        }
      } else {
        if (leadP) {
          leadP.sprite?.setFrame(3);
          this.spawnImpactBurst(leadP.homeX + 35, leadP.homeY - 45, 0xff4757, 22);
          this.showFloatingText(leadP.homeX, leadP.homeY - 135, `☠ ${postMatchMoment.title}`, '#ff4757');
        }
      }

      this.logText = this.match.isGauntlet
        ? `GAUNTLET WINNER!! ALL 20 RIVALS ELIMINATED!!`
        : byDisqualification
        ? `YOU WIN BY DISQUALIFICATION!${this.match.titleTier ? ' TITLES DO NOT CHANGE HANDS ON A DQ!' : ''}`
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
        isChampionship: Boolean(this.match.isChampionship) && !byDisqualification,
        isGauntlet: Boolean(this.match.isGauntlet),
        eliminations: this.gauntletEliminations,
        popSummary: reward.popSummary,
        postMatchMoment,
      });
      return true;
    }

    if (winner === 'rival') {
      this.phase = 'defeat';
      sound.playSfx('sfx_bell');
      const defeatStakes = gameState.applyMatchDefeat(this.match);
      this.logText = `DEFEATED! Lost $${defeatStakes.cashLost}${
        defeatStakes.departedWrestlerName ? ` & ${defeatStakes.departedWrestlerName} quit the stable!` : '!'
      }`;
      this.emitSnapshot({
        victory: false,
        finishText: this.finishText,
        cashEarned: 0,
        xpEarned: 0,
        levelUps: [],
        isChampionship: false,
        isGauntlet: Boolean(this.match.isGauntlet),
        eliminations: this.gauntletEliminations,
        defeatStakes,
      });
      return true;
    }

    return false;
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
    this.crowdHype = Phaser.Math.Clamp(this.crowdHype + delta, 0, 100);
    if (this.crowdHype >= 100) {
      this.spawnPyroBurst();
    }
  }

  private flashDamage(sprite: Phaser.GameObjects.Sprite): void {
    sprite.setTint(0xff8a8a);
    this.time.delayedCall(120, () => {
      if (sprite.active) sprite.clearTint();
    });
  }

  private spawnImpactBurst(x: number, y: number, color: number, count: number): void {
    const emitter = this.add.particles(x, y, 'px_spark', {
      speed: { min: 90, max: 260 },
      scale: { start: 1.5, end: 0 },
      tint: [color, 0xffffff],
      lifespan: 340,
      quantity: count,
      emitting: false,
    });
    emitter.setDepth(600);
    emitter.explode(count);
    this.time.delayedCall(400, () => emitter.destroy());
  }

  private spawnPyroBurst(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    [w * 0.16, w * 0.84].forEach((px) => {
      const emitter = this.add.particles(px, h * 0.42, 'px_spark', {
        speed: { min: 140, max: 320 },
        angle: { min: 245, max: 295 },
        scale: { start: 1.3, end: 0 },
        tint: [0xffd447, 0xff9f43, 0xffffff],
        lifespan: 600,
        quantity: 14,
        emitting: false,
      });
      emitter.setDepth(4);
      emitter.explode(14);
      this.time.delayedCall(700, () => emitter.destroy());
    });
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
      .setDepth(700);
    this.tweens.add({
      targets: txt,
      y: y - 42,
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
    if (this.match.areaMatchType === 'supermarket_brawl') {
      areaMechanicStatus = `GROCERY AISLE: ${this.groceryPropsLeft}/3 Breakable Props Left (Cart / Cans / Belt -> Scavenge Temp Weapons!)`;
    } else if (this.match.areaMatchType === 'vault_heist') {
      areaMechanicStatus =
        this.bankTurnsLeft > 0
          ? `BANK VAULT TIMER: ${this.bankTurnsLeft} ROUNDS until Security Lockdown! (+$25 loot per Vault Smash)`
          : `SECURITY LOCKDOWN ACTIVE! Rivals +20% ATK & Wanted Heat rising!`;
    } else if (this.match.areaMatchType === 'street_fight') {
      areaMechanicStatus = `STREET FIGHT (NO-DQ): Curb/Trash Smash restores +10 STA • Clean win boosts Street Respect!`;
    } else if (this.match.areaMatchType === 'cellblock_brawl') {
      areaMechanicStatus = `CELLBLOCK BRAWL: Cell Bar Slam shreds rival DEF (-2) • Prison yard survival rules!`;
    }

    const snap: BattleUISnapshot = {
      match: this.match,
      phase: this.phase,
      roundNumber: this.roundNumber,
      activeUnitUid: this.activeUnitUid,
      players: this.players,
      rivals: this.rivals,
      crowdHype: this.crowdHype,
      logText: this.logText,
      gauntletEliminations: this.gauntletEliminations,
      gauntletTotal: this.match.isGauntlet ? this.rivals.length : 0,
      areaMechanicStatus,
      groceryPropsLeft: this.match.areaMatchType === 'supermarket_brawl' ? this.groceryPropsLeft : undefined,
      bankTurnsLeft: this.match.areaMatchType === 'vault_heist' ? this.bankTurnsLeft : undefined,
      unlockedTeamMove,
      timing: this.timingActive
        ? {
            moveName: this.timingMove?.name ?? '',
            isCheat:
              !isNoDqMatch(this.match) &&
              (this.timingMode === 'cheat_strike' ||
                this.timingMode === 'cheat_pin' ||
                this.timingMode === 'weapon_illegal'),
            pos: this.timingPos,
            goodStart: this.curGoodStart,
            goodEnd: this.curGoodEnd,
            perfStart: this.curPerfStart,
            perfEnd: this.curPerfEnd,
          }
        : undefined,
      result,
    };
    this.game.events.emit('battle-ui-update', snap);
  }

  /** Keeps each shadow on the mat under the middle of the body, however far it is lifted or turned. */
  private trackShadows(): void {
    for (const u of [...this.players, ...this.rivals]) {
      if (!u.sprite?.visible || !u.shadow) continue;
      if (this.phase !== 'animating') u.groundY = undefined;
      const lean = Math.sin(u.sprite.rotation) * u.visibleHeight * 0.5;
      u.shadow.setPosition(u.sprite.x + lean, (u.groundY ?? u.homeY) - 6);
    }
  }

  /** Points at whoever you are controlling, so nobody has to read a label to find him. */
  private trackTurnArrow(): void {
    const u = this.phase === 'player_menu' ? this.getUnit(this.activeUnitUid) : undefined;
    if (!u?.sprite || u.team !== 'player') {
      this.turnArrow?.setVisible(false);
      return;
    }
    if (!this.turnArrow?.active) {
      this.turnArrow = this.add
        .triangle(0, 0, 0, 0, 20, 0, 10, 13, 0xffd447)
        .setStrokeStyle(2, 0x0b1024)
        .setDepth(900);
    }
    const bob = Math.sin(this.time.now / 170) * 3;
    this.turnArrow.setVisible(true).setPosition(u.sprite.x, u.sprite.y - u.visibleHeight * 1.05 - 8 + bob);
  }

  update(_time: number, delta: number): void {
    if (!this.hasValidMatch || !this.match) return;
    const dt = Math.min(delta, 50) / 1000;
    this.trackShadows();
    this.trackTurnArrow();

    if (this.match.venueId === 'stadium') {
      this.pyroTimer += dt;
      if (this.pyroTimer >= 3.2) {
        this.pyroTimer = 0;
        this.spawnPyroBurst();
      }
    }

    if (this.timingActive) {
      this.timingPos += this.timingDir * this.timingSpeed * dt;
      if (this.timingPos >= 0.96) {
        this.timingPos = 0.96;
        this.timingDir = -1;
      } else if (this.timingPos <= 0.04) {
        this.timingPos = 0.04;
        this.timingDir = 1;
      }
      this.game.events.emit('battle-timing-tick', this.timingPos);
    }
  }
}
