import Phaser from 'phaser';
import { WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../data/roster';
import { getStyleEffectiveness } from '../data/styles';
import { sound } from '../systems/audio';
import { ensureWrestlerTexture } from '../systems/characterRenderer';
import {
  gameState,
  type DefeatStakesSummary,
  type MatchPopularitySummary,
} from '../systems/gameState';
import { applyPinSave, getUnlockedTeamMoves } from '../systems/relationships';
import { pickCompetingAmbushCandidate, type AmbushCandidate } from '../systems/worldSimulation';
import type { InjuryKind, InventoryState, MatchDef, MoveDef, TeamMoveDef, WrestlerAppearance, WrestlingStyle } from '../types';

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
  ko: boolean;
  neckInjury: boolean;
  loyalty: number;
  injury: InjuryKind | null; // Random mid-match injury locking a move
  activeSlot: number; // 0..activeSlots-1 if in-ring, -1 if KO'd or waiting Battle Royal entrant
  moves: MoveDef[];
  signatureName?: string;
  sprite?: Phaser.GameObjects.Sprite;
  shadow?: Phaser.GameObjects.Ellipse;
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
  battleRoyalEliminations: number;
  battleRoyalTotal: number;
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
    cashEarned: number;
    xpEarned: number;
    levelUps: string[];
    isChampionship: boolean;
    isBattleRoyal: boolean;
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

// Normalized ring canvas & back top-rope bounds for each arena background PNG (2048x1024)
const ARENA_RING_BOUNDS: Record<
  string,
  { matLeft: number; matRight: number; matTop: number; matBottom: number; topRopeY: number }
> = {
  arena_indie: { matLeft: 0.19, matRight: 0.81, matTop: 0.72, matBottom: 0.88, topRopeY: 0.478 },
  arena_warehouse: { matLeft: 0.19, matRight: 0.81, matTop: 0.73, matBottom: 0.85, topRopeY: 0.57 },
  arena_stadium: { matLeft: 0.19, matRight: 0.81, matTop: 0.71, matBottom: 0.85, topRopeY: 0.575 },
};

// Modular 128x128 wrestler frame has ~118px of opaque height from feet to crown/tall hair
const OPAQUE_WRESTLER_PX = 118;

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
  private ropesGraphics: Phaser.GameObjects.Graphics | null = null;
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
  private battleRoyalEliminations = 0;
  private groceryPropsLeft = 3;
  private bankTurnsLeft = 6;
  private bankAlarmTriggered = false;
  private resizeHandler?: () => void;
  private pyroTimer = 0;
  private pinSavedIds = new Set<string>();

  // Timing bar state (shared by Signature Grapples, Hardcore Weapons & Cheat Challenges)
  private timingActive = false;
  private timingMode: 'grapple' | 'cheat_strike' | 'cheat_pin' | 'weapon_legal' | 'weapon_illegal' = 'grapple';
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
    this.totalTurns = 0;
    this.totalOffensiveMoves = 0;
    this.crowdHype = gameState.data.activeManagerId === 'glamour_gus' ? 35 : 20;
    this.ambushTriggered = false;
    this.cheatedInMatch = false;
    this.battleRoyalEliminations = 0;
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
    this.ropesGraphics = null;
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
        neckInjury: w.neckInjury,
        loyalty: w.loyalty,
        injury: null,
        activeSlot: idx,
        moves: tpl.moves,
        homeX: 0,
        homeY: 0,
      });
    });

    // Build Rival units (Battle Royal keeps all 20 entrants queued; all other formats spawn exact rivalMaxSlots)
    const matchRivals = this.match.isBattleRoyal
      ? this.match.rivals
      : this.match.rivals.slice(0, rivalMaxSlots);
    matchRivals.forEach((r, idx) => {
      const tpl = WRESTLER_TEMPLATES[r.id];
      const app = r.appearance ?? tpl?.appearance ?? WRESTLER_TEMPLATES.rocco.appearance;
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
        hp: r.maxHp,
        maxHp: r.maxHp,
        sta: r.maxSta,
        maxSta: r.maxSta,
        strike: r.strike,
        grapple: r.grapple,
        def: r.def,
        spd: r.spd,
        guarding: false,
        tauntBuff: false,
        ko: false,
        neckInjury: false,
        loyalty: 100,
        injury: null,
        activeSlot: idx < rivalMaxSlots ? idx : -1,
        moves: [],
        signatureName: r.signatureName,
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
    sound.playSfx('sfx_bell');
    sound.playSfx('sfx_crowd_pop', { volume: 0.55 });
    if (gameState.data.purchasedClosetUpgrades.includes('pyro_walkout')) {
      this.spawnPyroBurst();
    }

    this.logText = this.match.isBattleRoyal
      ? `DING! DING! 20-WRESTLER BATTLE ROYAL! THROW THEM OVER THE TOP ROPE!`
      : this.match.isJailbreakRiot
      ? `SIRENS BLARING!! JAILBREAK RIOT! SMASH THE GUARDS TO BUST THE CELL OPEN!`
      : `DING! DING! ${this.match.name.toUpperCase()} — ROUND 1!`;
    this.emitSnapshot();

    this.time.delayedCall(900, () => {
      this.startRoundTurns();
    });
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

  private setIdleExpression(u: CombatUnit): void {
    if (!u.sprite || u.ko) return;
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
      Math.max(fallbackBottomReserve, measuredBottomReserve > 0 ? measuredBottomReserve + 6 : 0)
    );
    const visibleH = Math.max(190, h - bottomReserve);
    this.lastVisibleH = visibleH;

    // Measure the real top HUD height (battle-top + battle-log) so heads never overlap the top HUD
    const fallbackTopHudSafeY = h < 500 ? 78 : isPortraitPhone ? 124 : 112;
    let measuredTopHudBottom = 0;
    if (typeof document !== 'undefined') {
      const topEl = document.querySelector<HTMLElement>('.battle-top');
      if (topEl) {
        const rect = topEl.getBoundingClientRect();
        if (rect.height > 10 && rect.bottom < visibleH - 60) {
          measuredTopHudBottom = Math.ceil(rect.bottom);
        }
      }
      const logEl = document.querySelector<HTMLElement>('.battle-log');
      if (logEl) {
        const rect = logEl.getBoundingClientRect();
        if (rect.height > 10 && rect.bottom < visibleH - 60) {
          measuredTopHudBottom = Math.max(measuredTopHudBottom, Math.ceil(rect.bottom));
        }
      }
    }
    const topHudSafeY = Math.min(
      visibleH - 96,
      Math.max(fallbackTopHudSafeY, measuredTopHudBottom > 0 ? measuredTopHudBottom + 6 : 0)
    );
    this.lastTopHudSafeY = topHudSafeY;

    this.drawSpecialAreaBackdrop(w, h, visibleH);

    const bounds = ARENA_RING_BOUNDS[this.match.bgKey] ?? ARENA_RING_BOUNDS.arena_indie;
    let bgLeft = 0;
    let bgTop = 0;
    let bgW = w;
    let bgH = h;

    if (this.bgImage && !this.match.areaMatchType) {
      const sx = w / this.bgImage.width;
      const sy = h / this.bgImage.height;
      const s = Math.max(sx, sy);
      bgW = this.bgImage.width * s;
      bgH = this.bgImage.height * s;
      const matMidNorm = (bounds.matTop + bounds.matBottom) * 0.5;
      const desiredMatCenterY = topHudSafeY + (visibleH - topHudSafeY) * 0.76;
      let centerY = desiredMatCenterY - (matMidNorm - 0.5) * bgH;
      const minCenterY = h - bgH / 2;
      const maxCenterY = bgH / 2;
      centerY = Phaser.Math.Clamp(centerY, minCenterY, maxCenterY);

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

    // Draw crisp Ring Ropes overlay at depth 18 from clamped matLeftX / matRightX
    if (!this.ropesGraphics) {
      this.ropesGraphics = this.add.graphics().setDepth(18);
    }
    this.ropesGraphics.clear();
    if (!this.match.areaMatchType) {
      const rg = this.ropesGraphics;
      const ropeYs = [
        topRopeScreenY,
        topRopeScreenY + (matTopY - topRopeScreenY) * 0.44,
        topRopeScreenY + (matTopY - topRopeScreenY) * 0.86,
      ];
      const ropeColors = [0xe63946, 0xf8fafc, 0x2563eb];
      const ropeLeft = Math.max(2, matLeftX - 4);
      const ropeRight = Math.min(w - 2, matRightX + 4);
      ropeYs.forEach((ry, i) => {
        rg.lineStyle(4, 0x090b16, 0.85);
        rg.lineBetween(ropeLeft, ry + 2, ropeRight, ry + 2);
        rg.lineStyle(3, ropeColors[i], 0.96);
        rg.lineBetween(ropeLeft, ry, ropeRight, ry);
      });
      // Left & right corner ring posts from clamped values
      const leftPostX = Math.max(2, matLeftX - 10);
      const rightPostX = Math.min(w - 14, matRightX - 2);
      const postH = Math.max(28, matTopY - topRopeScreenY + 26);
      rg.fillStyle(0x1e293b, 1);
      rg.fillRect(leftPostX, topRopeScreenY - 12, 12, postH);
      rg.fillRect(rightPostX, topRopeScreenY - 12, 12, postH);
      rg.fillStyle(0xffd447, 1);
      rg.fillRect(leftPostX, topRopeScreenY - 12, 12, 7);
      rg.fillRect(rightPostX, topRopeScreenY - 12, 12, 7);
    }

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

    const placeTeam = (units: CombatUnit[], isPlayer: boolean) => {
      const activeUnits = units.filter((u) => u.activeSlot >= 0 && !u.ko);
      const benchUnits = units.filter((u) => u.activeSlot < 0 && !u.ko);
      const count = Math.max(1, activeUnits.length);

      activeUnits.forEach((u, activeIdx) => {
        const slot = activeIdx;
        let xPos = isPlayer ? matLeftX + matW * 0.28 : matRightX - matW * 0.28;
        let yPos = matMidY + matH * 0.14;

        if (count === 2) {
          xPos = isPlayer
            ? matLeftX + matW * (0.16 + slot * 0.16)
            : matRightX - matW * (0.16 + slot * 0.16);
          yPos = matTopY + matH * (0.20 + slot * 0.68);
        } else if (count >= 3) {
          xPos = isPlayer
            ? matLeftX + matW * (0.12 + slot * 0.12)
            : matRightX - matW * (0.12 + slot * 0.12);
          yPos = matTopY + matH * (0.12 + slot * 0.40);
        }

        // Clamp vertical feet inside [matTopY, matBottomY]
        yPos = Phaser.Math.Clamp(yPos, matTopY, matBottomY);

        const ropeHeightPx = Math.max(54, yPos - topRopeScreenY);
        const maxHeadroom = Math.max(60, yPos - topHudSafeY);
        const horizBudgetScale = matW / (count >= 3 ? 275 : count === 2 ? 235 : 190);
        const desiredVisibleH = Math.min(maxHeadroom, ropeHeightPx * 1.18 * (u.heightScale ?? 1.0));
        const rawScale = Math.min(desiredVisibleH / OPAQUE_WRESTLER_PX, horizBudgetScale);
        const minScale = isPortraitPhone || h < 500 ? 0.56 : 0.78;
        const unitScale = Phaser.Math.Clamp(rawScale, minScale, 1.95);

        // Keep full sprite width strictly on-screen (opaque torso/arms span ~72px * scale)
        const halfSpriteW = Math.ceil(36 * unitScale) + 4;
        xPos = Phaser.Math.Clamp(xPos, halfSpriteW, Math.max(halfSpriteW, w - halfSpriteW));

        u.homeX = xPos;
        u.homeY = yPos;
        u.unitScale = unitScale;
        u.visibleHeight = unitScale * OPAQUE_WRESTLER_PX;

        if (u.sprite && u.shadow) {
          this.applyUnitFacing(u);
          u.sprite.setVisible(true).setAlpha(1).setAngle(0).setScale(unitScale);
          if (this.phase !== 'animating') {
            this.setIdleExpression(u);
            u.sprite.setPosition(u.homeX, u.homeY);
            u.shadow.setPosition(u.homeX, u.homeY - 6);
          }
          u.shadow.setVisible(true).setScale(unitScale * 0.55);
          u.sprite.setDepth(25 + Math.round(u.homeY));
          u.shadow.setDepth(20 + Math.round(u.homeY));
        }
      });

      // Hide any queued/inactive units (e.g., waiting Battle Royal entrants); no apron/tag bench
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
      !this.match.isBattleRoyal &&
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
    const activePlayers = this.players.filter((p) => !p.ko && p.activeSlot >= 0);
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
      .setScale(victim.sprite?.scaleX ?? 1.45)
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

  // --- Player Commands (invoked by UIManager) ---

  handlePlayerStrike(targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko || attacker.injury === 'sprained_wrist') return;
    const strikeMove = attacker.moves.find((m) => m.kind === 'strike') ?? attacker.moves[0];
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    this.performAttack(attacker, target, strikeMove, 'good');
  }

  handlePlayerGrapple(moveId: string, targetUid: string): void {
    if (this.phase !== 'player_menu') return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;
    const moveIdx = attacker.moves.findIndex((m) => m.id === moveId);
    const move = attacker.moves[moveIdx];
    if (!move || attacker.sta < move.staminaCost) return;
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
    const alivePartners = this.players.filter((p) => p.uid !== attacker.uid && !p.ko && p.activeSlot >= 0);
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
    attacker.sta = Math.max(0, attacker.sta - staCost);
    this.totalOffensiveMoves += 1;
    this.phase = 'animating';

    const power = kind === 'cage_dive' ? 2.85 : 2.2;
    const moveName = kind === 'cage_dive' ? 'CAGE TOP DIVE' : 'STEEL CAGE SLAM';
    const baseStat = attacker.grapple;
    const dmg = Math.max(18, Math.round((baseStat * power - target.def * 0.35) * (target.guarding ? 0.55 : 1)));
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
        target.ko = true;
        target.activeSlot = -1;
        this.logText = `${target.name.toUpperCase()} IS KNOCKED OUT COLD IN THE STEEL CAGE!!`;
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
    if (this.phase !== 'player_menu' || this.match.isBattleRoyal) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    attacker.sta = Math.max(0, attacker.sta - 10);

    // Compute pin success rate: dramatically higher when wrestlers are in low stamina!
    const hpRatio = target.hp / target.maxHp;
    const targetStaRatio = target.sta / target.maxSta;
    const activeAll = [
      ...this.players.filter((u) => !u.ko && u.activeSlot >= 0),
      ...this.rivals.filter((u) => !u.ko && u.activeSlot >= 0),
    ];
    const allLowSta = activeAll.every((u) => u.sta / u.maxSta <= 0.35);

    let pinChance = 0.12 + (1 - hpRatio) * 0.55 + (1 - targetStaRatio) * 0.32 + (allLowSta ? 0.22 : 0);
    pinChance = Phaser.Math.Clamp(pinChance, 0.08, 0.94);

    // Check opposing team stamina for Interference!
    const otherRivals = this.rivals.filter((r) => !r.ko && r.uid !== target.uid);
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
    const dir = attacker.team === 'player' ? 1 : -1;
    const baseDepth = Math.max(atkSpr?.depth ?? 25, tgtSpr?.depth ?? 25) + 10;

    if (atkSpr && tgtSpr) {
      const w = this.scale.width;
      const slotOffsetY = target.activeSlot === 0 ? -10 : 8;
      // When rotated +-88 deg, origin (0.5, 1) extends ~visibleHeight horizontally and ~26*scale vertically
      const bodyLen = Math.ceil(target.visibleHeight || 84);
      const minPinY = Math.max(this.lastTopHudSafeY + 34, 96);
      const maxPinY = Math.max(minPinY, this.lastVisibleH - Math.ceil(24 * (target.unitScale || 1)));
      const pinY = Phaser.Math.Clamp(target.homeY + slotOffsetY, minPinY, maxPinY);
      const rawPinX = target.homeX + dir * Math.min(32, Math.round(w * 0.06));
      // For dir=1 (angle +88), head extends right (+bodyLen); for dir=-1 (angle -88), head extends left (-bodyLen)
      const pinX =
        dir > 0
          ? Phaser.Math.Clamp(rawPinX, 24, Math.max(24, w - bodyLen - 8))
          : Phaser.Math.Clamp(rawPinX, bodyLen + 8, Math.max(bodyLen + 8, w - 24));
      const atkPinX = Phaser.Math.Clamp(pinX - dir * 24, 28, Math.max(28, w - 28));
      const atkPinY = Phaser.Math.Clamp(pinY - 10, minPinY, maxPinY);

      tgtSpr.setDepth(baseDepth).setFrame(5);
      atkSpr.setDepth(baseDepth + 4).setFrame(4);
      // Grounded mat cover pose: keep both pinned body and cover inside viewport & above command panel
      this.tweens.add({
        targets: tgtSpr,
        x: pinX,
        y: pinY,
        angle: dir * 88,
        duration: 180,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({
        targets: atkSpr,
        x: atkPinX,
        y: atkPinY,
        angle: dir * 22,
        duration: 210,
        ease: 'Quad.easeOut',
      });
      this.time.delayedCall(280, () => {
        this.showFloatingText(pinX, Math.max(this.lastTopHudSafeY + 20, pinY - 70), '1!', '#ffd447');
      });
      this.time.delayedCall(600, () => {
        this.showFloatingText(pinX, Math.max(this.lastTopHudSafeY + 20, pinY - 88), '2!', '#ffd447');
      });
    }

    const resetPinPoses = () => {
      if (atkSpr) atkSpr.setAngle(0);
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

      if (Math.random() < pinChance) {
        // CLEAN 3-COUNT PINFALL!
        if (atkSpr) atkSpr.setAngle(0);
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
        target.hp = 0;
        target.ko = true;
        target.activeSlot = -1;
        sound.playSfx('sfx_bell');
        sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
        this.addCrowdHype(25);
        this.showFloatingText(target.homeX, target.homeY - 125, '3!! PINNED!', '#ffd447');
        this.logText = `1... 2... 3!! ${attacker.name} PINS ${target.name.toUpperCase()}!!`;
        this.emitSnapshot();
        this.returnAttackerAndAdvance(attacker);
      } else {
        // EXPLOSIVE KICKOUT AT 2!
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
    if (this.phase !== 'player_menu' || !this.match.isBattleRoyal) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;

    this.totalOffensiveMoves += 1;
    this.phase = 'animating';
    attacker.sta = Math.max(0, attacker.sta - 12);

    const hpRatio = target.hp / target.maxHp;
    const staRatio = target.sta / target.maxSta;
    const tossChance = Phaser.Math.Clamp(0.24 + (1 - hpRatio) * 0.56 + (1 - staRatio) * 0.28, 0.18, 0.95);

    this.logText = `${attacker.name} hoists ${target.name} toward the top rope!`;
    this.emitSnapshot();

    const atkSpr = attacker.sprite;
    const tgtSpr = target.sprite;
    if (atkSpr) {
      this.tweens.add({
        targets: atkSpr,
        x: target.homeX - 42,
        y: target.homeY,
        duration: 220,
        onComplete: () => {
          atkSpr.setFrame(2);
          if (Math.random() < tossChance) {
            // ELIMINATED OVER THE TOP ROPE!
            sound.playSfx('sfx_slam');
            sound.playSfx('sfx_crowd_pop', { volume: 0.9 });
            this.cameras.main.shake(220, 0.015);
            this.battleRoyalEliminations += 1;
            this.addCrowdHype(14);
            // Adrenaline refill for surviving another entrant
            attacker.hp = Math.min(attacker.maxHp, attacker.hp + 18);
            attacker.sta = Math.min(attacker.maxSta, attacker.sta + 22);

            if (tgtSpr) {
              this.tweens.add({
                targets: tgtSpr,
                x: this.scale.width + 80,
                y: target.homeY - 140,
                angle: 220,
                duration: 420,
                ease: 'Quad.easeOut',
                onComplete: () => {
                  tgtSpr.setAngle(0);
                  target.hp = 0;
                  target.ko = true;
                  const freedSlot = target.activeSlot;
                  target.activeSlot = -1;

                  const nextEntrant = this.rivals.find((u) => !u.ko && u.activeSlot < 0);
                  if (nextEntrant && freedSlot >= 0) {
                    nextEntrant.activeSlot = freedSlot;
                    this.logText = `ELIMINATED (${this.battleRoyalEliminations}/20)! ${nextEntrant.name} storms into the ring!`;
                  } else {
                    this.logText = `ELIMINATED (${this.battleRoyalEliminations}/20)! LAST WRESTLER STANDING!!`;
                  }
                  this.showFloatingText(target.homeX, target.homeY - 120, 'OVER THE TOP!', '#ffd447');
                  this.emitSnapshot();
                  this.returnAttackerAndAdvance(attacker);
                },
              });
            } else {
              target.hp = 0;
              target.ko = true;
              this.returnAttackerAndAdvance(attacker);
            }
          } else {
            // Clung to the ropes!
            sound.playSfx('sfx_timing_miss');
            this.showFloatingText(target.homeX, target.homeY - 115, 'HELD THE ROPES!', '#ff7675');
            this.logText = `${target.name} skins the cat and hangs onto the top rope!`;
            this.emitSnapshot();
            this.returnAttackerAndAdvance(attacker);
          }
        },
      });
    } else {
      this.returnAttackerAndAdvance(attacker);
    }
  }

  private returnAttackerAndAdvance(attacker: CombatUnit): void {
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
      this.match.isBattleRoyal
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
    const dmg = Math.max(
      20,
      Math.round(
        ((attacker.grapple + partner.strike * 0.72) * 1.38 - target.def * 0.35) *
          (target.guarding ? 0.6 : 1)
      )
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
          tgtSpr.setFrame(5);
          this.flashDamage(tgtSpr);
          sound.playSfx('sfx_slam');
          sound.playSfx('sfx_crowd_pop', { volume: 0.85 });
          this.cameras.main.shake(260, 0.017);
          this.spawnImpactBurst(target.homeX, target.homeY - 60, 0xffd447, 28);
          this.spawnShockwave(target.homeX, target.homeY - 12, 0xffd447);

          // Target bounces on mat
          this.tweens.add({
            targets: tgtSpr,
            y: target.homeY - 38,
            angle: 90,
            duration: 140,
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
      const koAlly = this.players.find((p) => p.ko);
      if (!koAlly) return;
      gameState.data.inventory.smelling_salts -= 1;
      koAlly.ko = false;
      koAlly.hp = Math.round(koAlly.maxHp * 0.55);
      koAlly.sta = Math.min(koAlly.maxSta, 40);
      const usedSlots = new Set(this.players.filter((p) => !p.ko && p.activeSlot >= 0).map((p) => p.activeSlot));
      let nextSlot = 0;
      while (usedSlots.has(nextSlot)) nextSlot += 1;
      koAlly.activeSlot = nextSlot;
      this.phase = 'animating';
      sound.playSfx('sfx_timing_perfect');
      this.logText = `${u.name} uses Smelling Salts! ${koAlly.name} is back in the fight!`;
      this.layoutArena();
      this.showFloatingText(koAlly.homeX, koAlly.homeY - 110, 'REVIVED!', '#2ed573');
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
    return Boolean(this.match.isHardcore || this.match.areaMatchType || this.match.isSteelCage);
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
    if (kind === 'cheat_pin' && this.match.isBattleRoyal) return;
    const attacker = this.getUnit(this.activeUnitUid);
    const target = this.getUnit(targetUid);
    if (!attacker || !target || target.ko) return;
    const staCost = kind === 'cheat_pin' ? 8 : 0;
    if (attacker.sta < staCost) return;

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
    this.logText = `REF WATCHING!! Nail the safe zone or face IMMEDIATE DQ! (Rule Breaker LV ${rbLv})`;
    this.emitSnapshot();
  }

  private triggerDisqualification(attacker: CombatUnit): void {
    this.phase = 'defeat';
    gameState.recordCheatCaughtDQ();
    sound.playSfx('sfx_bell');
    sound.playSfx('sfx_timing_miss');
    this.showFloatingText(attacker.homeX, attacker.homeY - Math.round(attacker.visibleHeight * 0.8), 'DISQUALIFIED!!', '#ff4757');
    const defeatStakes = gameState.applyMatchDefeat(this.match);
    this.logText = `RING THE BELL!! ${attacker.name.toUpperCase()} CAUGHT CHEATING! IMMEDIATE DQ! (-8 POP, -$${defeatStakes.cashLost})`;
    this.emitSnapshot({
      victory: false,
      isDQ: true,
      cashEarned: 0,
      xpEarned: 0,
      levelUps: [],
      isChampionship: false,
      isBattleRoyal: Boolean(this.match.isBattleRoyal),
      eliminations: this.battleRoyalEliminations,
      defeatStakes,
    });
  }

  // --- Timing Bar System (Signature Holds, Weapons & Cheat Challenges) ---

  private startTimingPrompt(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    partner: CombatUnit | null = null
  ): void {
    this.timingMode = 'grapple';
    this.curGoodStart = 0.28;
    this.curGoodEnd = 0.72;
    this.curPerfStart = 0.43;
    this.curPerfEnd = 0.57;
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
        this.triggerDisqualification(atk);
        return;
      }

      this.cheatedInMatch = true;
      const rb = gameState.recordCheatSuccess();
      this.phase = 'animating';
      const rbMsg = rb.leveledUp ? ` RULE BREAKER LV ${rb.newLevel}!` : '';
      this.showFloatingText(atk.homeX, atk.homeY - Math.round(atk.visibleHeight * 0.9), `CHEAT! -${rb.popLost} POP`, '#ff4757');

      if (mode === 'cheat_pin') {
        const hpRatio = tgt.hp / tgt.maxHp;
        const staRatio = tgt.sta / tgt.maxSta;
        const dirtyChance = Phaser.Math.Clamp(
          0.48 + (1 - hpRatio) * 0.42 + (1 - staRatio) * 0.25 + (quality === 'perfect' ? 0.14 : 0),
          0.42,
          0.96
        );
        this.logText = `${atk.name} puts FEET ON THE ROPES behind the ref's back!${rbMsg} 1... 2...`;
        this.emitSnapshot();
        this.time.delayedCall(750, () => {
          if (Math.random() < dirtyChance) {
            tgt.hp = 0;
            tgt.ko = true;
            tgt.activeSlot = -1;
            sound.playSfx('sfx_bell');
            this.showFloatingText(tgt.homeX, tgt.homeY - 125, 'DIRTY 1-2-3!!', '#ff4757');
            this.logText = `1... 2... 3!! ${atk.name} STEALS THE PIN WITH FEET ON THE ROPES!! (Crowd Boos! -6 POP)`;
          } else {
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
    if (partner && !partner.ko) {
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
    const finalDmg = Math.max(8, Math.round(dmg * effectiveMult * (0.95 + Math.random() * 0.1)));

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
        partSpr.setFrame(3);
        tgtSpr.setFrame(5);
        const liftH = Math.round(attacker.visibleHeight * (isAerialLaunch ? 0.72 : 0.56));

        this.tweens.add({
          targets: tgtSpr,
          y: target.homeY - liftH,
          angle: dir * 88,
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
              y: target.homeY - 6,
              angle: dir * 92,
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
                  y: target.homeY - 28,
                  duration: 115,
                  yoyo: true,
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

  private performAttack(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss'
  ): void {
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
      if (avgLv <= 1) {
        dmg *= 0.80;
        effectiveMult = Math.min(effectiveMult, 1.45);
      } else if (avgLv === 2) {
        dmg *= 0.88;
        effectiveMult = Math.min(effectiveMult, 1.55);
      } else {
        effectiveMult = Math.min(effectiveMult, 2.0);
      }
    }
    dmg *= effectiveMult;

    let finalDmg = effectiveMult === 0 ? 0 : Math.max(4, Math.round(dmg * (0.94 + Math.random() * 0.12)));

    // Cap single rival opener / early-game hit so a rival never chunks 50-70% HP before the player acts
    if (attacker.team === 'rival' && finalDmg > 0) {
      if (this.totalTurns === 0 || this.roundNumber === 1) {
        finalDmg = Math.min(finalDmg, Math.max(12, Math.round(target.maxHp * 0.26)));
      } else if (avgLv <= 2) {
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

    const atkSpr = attacker.sprite;
    const tgtSpr = target.sprite;
    if (!atkSpr || !tgtSpr) {
      this.applyDamageAndFinish(attacker, target, move, quality, finalDmg);
      return;
    }

    const dir = attacker.team === 'player' ? 1 : -1;
    const baseDepth = Math.max(atkSpr.depth, tgtSpr.depth) + 10;
    const moveNameLower = move.name.toLowerCase();
    const isSuplexMove =
      move.suplexArc &&
      (moveNameLower.includes('suplex') ||
        moveNameLower.includes('backdrop') ||
        moveNameLower.includes('northern lights') ||
        moveNameLower.includes('belly') ||
        moveNameLower.includes('dragon') ||
        moveNameLower.includes('exploder') ||
        moveNameLower.includes('hurricanrana'));
    const isDdtMove =
      move.suplexArc &&
      (moveNameLower.includes('ddt') ||
        moveNameLower.includes('cutter') ||
        moveNameLower.includes('neckbreaker'));
    const isKickStrike =
      move.kind === 'strike' &&
      (moveNameLower.includes('kick') || moveNameLower.includes('boot'));

    const playMatImpact = (impactX: number, impactY: number, isHeavy: boolean) => {
      sound.playSfx('sfx_slam');
      const isPerf = quality === 'perfect';
      if (isPerf) {
        sound.playSfx('sfx_crowd_pop');
        this.cameras.main.shake(260, 0.017);
        this.spawnImpactBurst(impactX, impactY - 28, 0xffd447, 26);
        this.spawnShockwave(impactX, impactY - 6, 0xffd447);
      } else {
        this.cameras.main.shake(isHeavy ? 185 : 140, isHeavy ? 0.011 : 0.008);
        this.spawnImpactBurst(impactX, impactY - 28, 0xffffff, 18);
        this.spawnShockwave(impactX, impactY - 6, 0xffffff);
      }
      this.flashDamage(tgtSpr);
    };

    const finishWithMatBounce = (landX: number, flatAngle: number) => {
      // Crisp impact bounce off the mat while flat, then recover upright cleanly
      this.tweens.add({
        targets: tgtSpr,
        y: target.homeY - 26,
        duration: 115,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: tgtSpr,
            y: target.homeY - 6,
            duration: 105,
            ease: 'Quad.easeIn',
            onComplete: () => {
              this.tweens.add({
                targets: [atkSpr],
                angle: 0,
                duration: 120,
              });
              this.tweens.add({
                targets: tgtSpr,
                x: target.homeX,
                y: target.homeY,
                angle: 0,
                duration: 160,
                ease: 'Quad.easeOut',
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
      // Keep flatAngle referenced cleanly
      tgtSpr.setPosition(landX, target.homeY - 6).setAngle(flatAngle);
    };

    if (isSuplexMove) {
      // REAL SUPLEX CHOREOGRAPHY:
      // 1. Step in & lock-up clinch beside opponent
      const clinchX = target.homeX - dir * 34;
      const clinchY = target.homeY;
      atkSpr.setDepth(baseDepth + 4).setFrame(1);
      tgtSpr.setDepth(baseDepth);

      this.tweens.add({
        targets: atkSpr,
        x: clinchX,
        y: clinchY,
        duration: 175,
        ease: 'Quad.easeOut',
        onComplete: () => {
          // 2. Lock-up & Arch Back: lift opponent UP and OVER in a clean parabolic suplex arc
          atkSpr.setFrame(4);
          tgtSpr.setFrame(5);
          tgtSpr.setDepth(baseDepth + 8);
          const liftH = Math.round(attacker.visibleHeight * 0.68);
          const peakX = clinchX - dir * 8;
          const slamX = Math.max(80, Math.min(this.scale.width - 80, clinchX - dir * 52));

          // Attacker arches backward into the bridge
          this.tweens.add({
            targets: atkSpr,
            angle: -dir * 34,
            y: clinchY + 4,
            duration: 210,
            ease: 'Quad.easeOut',
          });

          // Target hoisted up to peak of the suplex arc (horizontal overhead, never underneath!)
          this.tweens.add({
            targets: tgtSpr,
            x: peakX,
            y: clinchY - liftH,
            angle: -dir * 85,
            duration: 195,
            ease: 'Quad.easeOut',
            onComplete: () => {
              // 3. Drive opponent down flat onto their back behind the attacker!
              this.tweens.add({
                targets: tgtSpr,
                x: slamX,
                y: target.homeY - 6,
                angle: -dir * 92,
                duration: 165,
                ease: 'Cubic.easeIn',
                onComplete: () => {
                  playMatImpact(slamX, target.homeY, true);
                  finishWithMatBounce(slamX, -dir * 92);
                },
              });
            },
          });
        },
      });
    } else if (isDdtMove) {
      // REAL DDT / CUTTER CHOREOGRAPHY:
      // 1. Lock front facelock beside opponent
      const clinchX = target.homeX - dir * 32;
      atkSpr.setDepth(baseDepth + 4).setFrame(1);
      tgtSpr.setDepth(baseDepth);

      this.tweens.add({
        targets: atkSpr,
        x: clinchX,
        y: target.homeY,
        duration: 170,
        ease: 'Quad.easeOut',
        onComplete: () => {
          atkSpr.setFrame(4);
          tgtSpr.setFrame(5);
          // 2. Quick hop-lift together
          this.tweens.add({
            targets: [atkSpr, tgtSpr],
            y: target.homeY - 28,
            duration: 120,
            ease: 'Quad.easeOut',
            onComplete: () => {
              // 3. Attacker drops back while spiking opponent face-first onto the mat!
              const slamX = target.homeX - dir * 8;
              this.tweens.add({
                targets: atkSpr,
                x: clinchX - dir * 24,
                y: target.homeY - 4,
                angle: -dir * 62,
                duration: 145,
                ease: 'Cubic.easeIn',
              });
              this.tweens.add({
                targets: tgtSpr,
                x: slamX,
                y: target.homeY - 6,
                angle: dir * 95,
                duration: 145,
                ease: 'Cubic.easeIn',
                onComplete: () => {
                  playMatImpact(slamX, target.homeY, true);
                  finishWithMatBounce(slamX, dir * 95);
                },
              });
            },
          });
        },
      });
    } else if (move.suplexArc) {
      // REAL POWERBOMB / BODY SLAM / SPINEBUSTER / PRESS SLAM CHOREOGRAPHY:
      // 1. Step in to clinch cleanly beside opponent
      const clinchX = target.homeX - dir * 36;
      const clinchY = target.homeY;
      atkSpr.setDepth(baseDepth).setFrame(1);
      tgtSpr.setDepth(baseDepth + 4);

      this.tweens.add({
        targets: atkSpr,
        x: clinchX,
        y: clinchY,
        duration: 175,
        ease: 'Quad.easeOut',
        onComplete: () => {
          // 2. Hoist opponent cleanly OVERHEAD (horizontal at shoulder/overhead height)
          atkSpr.setFrame(4);
          tgtSpr.setFrame(5);
          tgtSpr.setDepth(baseDepth + 10);
          const hoistH = Math.round(attacker.visibleHeight * 0.7);

          this.tweens.add({
            targets: tgtSpr,
            x: clinchX + dir * 10,
            y: clinchY - hoistH,
            angle: dir * 88,
            duration: 210,
            ease: 'Quad.easeOut',
            onComplete: () => {
              // Dramatic apex beat before the slam!
              this.time.delayedCall(90, () => {
                const slamX = target.homeX + dir * 18;
                // Attacker drives down into the slam
                this.tweens.add({
                  targets: atkSpr,
                  x: clinchX + dir * 12,
                  angle: dir * 18,
                  duration: 155,
                  ease: 'Cubic.easeIn',
                });
                // Target slammed straight down flat onto the canvas!
                this.tweens.add({
                  targets: tgtSpr,
                  x: slamX,
                  y: target.homeY - 6,
                  angle: dir * 90,
                  duration: 155,
                  ease: 'Cubic.easeIn',
                  onComplete: () => {
                    playMatImpact(slamX, target.homeY, true);
                    finishWithMatBounce(slamX, dir * 90);
                  },
                });
              });
            },
          });
        },
      });
    } else if (move.kind === 'grapple') {
      // REAL GROUNDED SUBMISSION HOLD (Boston Crab / Lock / Clutch):
      const holdX = target.homeX - dir * 30;
      atkSpr.setDepth(baseDepth + 4).setFrame(1);
      tgtSpr.setDepth(baseDepth);

      this.tweens.add({
        targets: atkSpr,
        x: holdX,
        y: target.homeY,
        duration: 175,
        ease: 'Quad.easeOut',
        onComplete: () => {
          atkSpr.setFrame(4);
          tgtSpr.setFrame(5);
          // Takedown to grounded mat hold!
          this.tweens.add({
            targets: tgtSpr,
            x: target.homeX + dir * 20,
            y: target.homeY - 6,
            angle: dir * 88,
            duration: 160,
            ease: 'Quad.easeIn',
            onComplete: () => {
              sound.playSfx('sfx_slam', { volume: 0.75 });
              this.spawnImpactBurst(target.homeX, target.homeY - 28, 0xffd447, 14);
              this.flashDamage(tgtSpr);
              // Attacker leans back wrenching the hold on the mat
              this.tweens.add({
                targets: atkSpr,
                x: holdX - dir * 6,
                y: target.homeY + 4,
                angle: -dir * 16,
                duration: 110,
                yoyo: true,
                repeat: 2,
                onYoyo: () => {
                  this.cameras.main.shake(90, 0.006);
                },
                onComplete: () => {
                  atkSpr.setAngle(0);
                  this.tweens.add({
                    targets: tgtSpr,
                    x: target.homeX,
                    y: target.homeY,
                    angle: 0,
                    duration: 160,
                    onComplete: () => {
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
    } else {
      // CRISP STRIKE (Wind-up -> Forward Lunge / Aerial Kick -> Sharp Impact Recoil)
      const contactOffset = Math.max(52, Math.round(target.visibleHeight * 0.42));
      const contactX = target.homeX - dir * contactOffset;
      atkSpr.setDepth(baseDepth + 4).setFrame(2);
      tgtSpr.setDepth(baseDepth);

      // Step 1: Crisp wind-up pull-back
      this.tweens.add({
        targets: atkSpr,
        x: attacker.homeX - dir * 16,
        angle: -dir * 8,
        duration: 95,
        ease: 'Quad.easeOut',
        onComplete: () => {
          atkSpr.setFrame(1);
          // Step 2: Explosive forward lunge (or flying dropkick!)
          this.tweens.add({
            targets: atkSpr,
            x: contactX,
            y: isKickStrike ? target.homeY - 26 : target.homeY,
            angle: isKickStrike ? -dir * 26 : dir * 10,
            duration: 155,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              atkSpr.setFrame(3); // fierce strike extension!
              tgtSpr.setFrame(5); // wincing hurt expression!
              sound.playSfx('sfx_hit');
              this.cameras.main.shake(
                quality === 'perfect' ? 185 : 115,
                quality === 'perfect' ? 0.012 : 0.007
              );
              this.spawnImpactBurst(
                target.homeX - dir * 14,
                target.homeY - Math.round(target.visibleHeight * 0.58),
                0xffffff,
                16
              );
              this.flashDamage(tgtSpr);

              // Attacker lands cleanly if aerial kick
              if (isKickStrike) {
                this.tweens.add({
                  targets: atkSpr,
                  y: target.homeY,
                  angle: 0,
                  duration: 120,
                });
              }

              // Step 3: Target snaps back in recoil then recovers
              this.tweens.add({
                targets: tgtSpr,
                x: target.homeX + dir * 26,
                angle: dir * 14,
                duration: 105,
                ease: 'Quad.easeOut',
                yoyo: true,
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
    }
  }

  private applyDamageAndFinish(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveDef,
    quality: 'perfect' | 'good' | 'miss',
    dmg: number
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

    // Check KO
    if (target.hp <= 0) {
      target.ko = true;
      const freedSlot = target.activeSlot;
      target.activeSlot = -1;
      sound.playSfx('sfx_crowd_pop', { volume: 0.85 });

      if (this.match.isBattleRoyal && target.team === 'rival') {
        this.battleRoyalEliminations += 1;
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + 14);
        attacker.sta = Math.min(attacker.maxSta, attacker.sta + 18);
        this.logText = `${target.name.toUpperCase()} KNOCKED OUT (${this.battleRoyalEliminations}/20)!`;

        const nextEntrant = this.rivals.find((u) => !u.ko && u.activeSlot < 0);
        if (nextEntrant && freedSlot >= 0) {
          nextEntrant.activeSlot = freedSlot;
          this.logText += ` ${nextEntrant.name} leaps in!`;
        }
      } else {
        this.logText = `${target.name.toUpperCase()} IS PINNED! 1... 2... 3!!`;
      }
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

    if (rival.sta < 16 && Math.random() < 0.45) {
      rival.guarding = true;
      rival.sta = Math.min(rival.maxSta, rival.sta + 30);
      this.logText = `${rival.name} catches their breath and guards (+30 STA)!`;
      this.emitSnapshot();
      this.time.delayedCall(720, () => this.advanceTurn());
      return;
    }

    // If a player unit is low on HP/stamina in a non-Battle-Royal match, rival may go for a pin
    // giving active teammates a chance to rush in for a PIN SAVE!
    const vulnerableTarget = activePlayers.find((p) => p.hp / p.maxHp <= 0.35);
    if (!this.match.isBattleRoyal && vulnerableTarget && this.totalTurns >= 2 && rival.sta >= 10 && Math.random() < 0.25) {
      this.executeRivalPin(rival, vulnerableTarget);
      return;
    }

    const target = activePlayers[Math.floor(Math.random() * activePlayers.length)];
    const avgLv = gameState.getAverageLevel();
    const sigChance = avgLv <= 2 ? 0.34 : 0.48;
    // Never open with a heavy signature slam before the player has even taken their first turn
    const useSig = this.totalTurns > 0 && rival.sta >= 24 && Math.random() < sigChance;
    const rivalMove: MoveDef = useSig
      ? {
          id: 'rival_sig',
          name: rival.signatureName ?? 'Heavy Slam',
          kind: 'grapple',
          staminaCost: 24,
          power: avgLv <= 2 ? 1.35 : 1.5,
          description: '',
          needsTiming: false,
          suplexArc: true,
          crowdBonus: 0,
        }
      : {
          id: 'rival_strike',
          name: 'Heavy Clothesline',
          kind: 'strike',
          staminaCost: 0,
          power: 1.0,
          description: '',
          needsTiming: false,
          crowdBonus: 0,
        };

    if (useSig) rival.sta = Math.max(0, rival.sta - 24);
    this.time.delayedCall(360, () => {
      this.performAttack(rival, target, rivalMove, 'good');
    });
  }

  private executeRivalPin(rival: CombatUnit, target: CombatUnit): void {
    rival.sta = Math.max(0, rival.sta - 10);
    const otherPlayers = this.players.filter((p) => !p.ko && p.activeSlot >= 0 && p.uid !== target.uid);
    const playerTeamStaRatio =
      otherPlayers.length > 0
        ? otherPlayers.reduce((s, p) => s + p.sta / p.maxSta, 0) / otherPlayers.length
        : 0;
    const saveChance = otherPlayers.length > 0 && playerTeamStaRatio > 0.3 ? Math.min(0.85, 0.35 + playerTeamStaRatio * 0.5) : 0;
    const hpRatio = target.hp / target.maxHp;
    const staRatio = target.sta / target.maxSta;
    const pinChance = Phaser.Math.Clamp(0.15 + (1 - hpRatio) * 0.48 + (1 - staRatio) * 0.25, 0.1, 0.85);

    this.logText = `${rival.name} hooks ${target.name}'s leg for a PIN! 1... 2...`;
    sound.playSfx('sfx_slam', { volume: 0.65 });
    this.emitSnapshot();

    this.time.delayedCall(780, () => {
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

      if (Math.random() < pinChance) {
        target.hp = 0;
        target.ko = true;
        target.activeSlot = -1;
        sound.playSfx('sfx_bell');
        this.showFloatingText(target.homeX, target.homeY - 125, '3!! PINNED!', '#ff4757');
        this.logText = `1... 2... 3!! ${rival.name} PINS ${target.name.toUpperCase()}!!`;
      } else {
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
    const playersAlive = this.players.some((u) => !u.ko);
    const rivalsAlive = this.rivals.some((u) => !u.ko);

    if (!rivalsAlive) {
      this.phase = 'victory';
      sound.playSfx('sfx_bell');
      sound.playSfx('sfx_victory');
      this.players.forEach((p) => {
        if (!p.ko) p.sprite?.setFrame(7);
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
        eliminations: this.battleRoyalEliminations,
        participatedIds,
        koPlayerIds,
        pinSavedIds: Array.from(this.pinSavedIds),
        cheatedInMatch: this.cheatedInMatch,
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
          p.sprite?.setTexture(p.spriteKey, 7);
        });
      }

      // Play Post-Match Celebration (Face) or Humiliation (Heel) visual!
      const leadP = this.players.find((p) => !p.ko) ?? this.players[0];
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

      this.logText = this.match.isBattleRoyal
        ? `BATTLE ROYAL WINNER!! ALL 20 RIVALS ELIMINATED!!`
        : this.match.titleTier
        ? `NEW ${this.match.titleTier.toUpperCase()} CHAMPIONS!! ${gameState.data.stableName} CLAIMS THE BELT!!`
        : `VICTORY!! ${this.match.name.toUpperCase()} WON!`;

      this.emitSnapshot({
        victory: true,
        cashEarned: reward.cashEarned,
        xpEarned: reward.xpEarned,
        levelUps: reward.levelUps,
        isChampionship: Boolean(this.match.isChampionship),
        isBattleRoyal: Boolean(this.match.isBattleRoyal),
        eliminations: this.battleRoyalEliminations,
        popSummary: reward.popSummary,
        postMatchMoment,
      });
      return true;
    }

    if (!playersAlive) {
      this.phase = 'defeat';
      sound.playSfx('sfx_bell');
      const defeatStakes = gameState.applyMatchDefeat(this.match);
      this.logText = `DEFEATED! Lost $${defeatStakes.cashLost}${
        defeatStakes.departedWrestlerName ? ` & ${defeatStakes.departedWrestlerName} quit the stable!` : '!'
      }`;
      this.emitSnapshot({
        victory: false,
        cashEarned: 0,
        xpEarned: 0,
        levelUps: [],
        isChampionship: false,
        isBattleRoyal: Boolean(this.match.isBattleRoyal),
        eliminations: this.battleRoyalEliminations,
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
    sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(120, () => {
      if (!sprite.active) return;
      sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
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
      battleRoyalEliminations: this.battleRoyalEliminations,
      battleRoyalTotal: this.match.isBattleRoyal ? this.rivals.length : 0,
      areaMechanicStatus,
      groceryPropsLeft: this.match.areaMatchType === 'supermarket_brawl' ? this.groceryPropsLeft : undefined,
      bankTurnsLeft: this.match.areaMatchType === 'vault_heist' ? this.bankTurnsLeft : undefined,
      unlockedTeamMove,
      timing: this.timingActive
        ? {
            moveName: this.timingMove?.name ?? '',
            isCheat:
              this.timingMode === 'cheat_strike' ||
              this.timingMode === 'cheat_pin' ||
              this.timingMode === 'weapon_illegal',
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

  update(_time: number, delta: number): void {
    if (!this.hasValidMatch || !this.match) return;
    const dt = Math.min(delta, 50) / 1000;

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
