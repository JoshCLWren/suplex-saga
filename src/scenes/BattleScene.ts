import { breathe, condition } from '../systems/breathing';
import Phaser from 'phaser';
import { isBrawl, rivalEdge, type Side } from '../systems/matchRules';
import { START_MOMENTUM } from '../systems/moveRules';
import type { MoveSpec } from '../data/moves';
import { WRESTLER_TEMPLATES } from '../data/roster';
import { sound } from '../systems/audio';
import { ensureWrestlerTexture } from '../systems/characterRenderer';
import { gameState } from '../systems/gameState';
import { boutInjury } from '../systems/injuries';
import { MoveStage } from './MoveStage';
import { Ringside } from './Ringside';
import { RoyalBrawl } from './RoyalBrawl';
import type { MatchDef } from '../types';
import { type MenuEntry, type CombatUnit, type BattleUISnapshot, getInjuryLabel } from './battle/types';
import { APRON_DEPTH, FRONT_ROPES_DEPTH, MANAGER_DEPTH, BRAWL_ART } from './battle/tuning';
import { firePyro, mist } from './battle/effects';
import { spawnAllUnitSprites, trackShadows } from './battle/posing';
import { addWatcher, layoutArena, layFloorProps, clearTheRopes } from './battle/arena';
import { emitSnapshot, trackTurnArrow } from './battle/hud';
import { knownMoves } from './battle/unitRules';
import { usesApron, hasRopes, isWeaponLegalInMatch, canFleeMatch } from './battle/boutRules';
import { getMenu } from './battle/menu';
import { doMenu, takeTurnWith } from './battle/actions';
import { startTurns, advanceTurn, finishTurn } from './battle/turns';
import { performMove } from './battle/strikes';
import { checkBattleEnd } from './battle/finish';

export { getInjuryLabel } from './battle/types';
export type { BattleUISnapshot, CombatUnit, MenuEntry } from './battle/types';

export class BattleScene extends Phaser.Scene {
  match!: MatchDef;
  hasValidMatch = false;
  lastTopHudSafeY = 112;
  layoutEventHandler?: () => void;
  bgImage!: Phaser.GameObjects.Image;
  backArt?: Phaser.GameObjects.Image;
  ringside!: Ringside;
  brawl?: RoyalBrawl;
  brawledFor = 0;
  ropesImage?: Phaser.GameObjects.Image;
  frontRopes?: Phaser.GameObjects.Image;
  backRopes?: Phaser.GameObjects.Image;
  nearPosts?: Phaser.GameObjects.Image;
  cageGraphics: Phaser.GameObjects.Graphics | null = null;
  players: CombatUnit[] = [];
  rivals: CombatUnit[] = [];
  turnQueue: string[] = [];
  activeUnitUid: string | null = null;
  phase: BattleUISnapshot['phase'] = 'intro';
  exchange = 1;
  turnsThisExchange = 0;
  totalTurns = 0;
  totalOffensiveMoves = 0;
  crowdHype = 20;
  logText = '';
  ambushTriggered = false;
  /** You are out of a battle royal and the rest are still at it. */
  watching = false;
  cheatedInMatch = false;
  turnArrow?: Phaser.GameObjects.Triangle;
  fallWonBy: Side | null = null;
  wonByDisqualification = false;
  wonByCountout = false;
  finishText = '';
  /** Men who are out on the floor, and how far the referee has counted. */
  outside = new Set<string>();
  ringCount = 0;
  finishCall?: { title: string; why: string };
  gauntletEliminations = 0;
  splats: Phaser.GameObjects.Sprite[] = [];
  bankTurnsLeft = 6;
  bankAlarmTriggered = false;
  resizeHandler?: () => void;
  pinSavedIds = new Set<string>();
  /** The submission that is on, if one is. It lasts across turns until somebody ends it. */
  hold: { by: CombatUnit; on: CombatUnit; move: MoveSpec; name: string } | null = null;
  usedMoves = new Set<string>();
  nearFalls = 0;
  balloon?: Phaser.GameObjects.Container;
  targetArrow?: Phaser.GameObjects.Triangle;
  /** Who the match menu is aimed at, so an arrow can point him out. */
  aimedAt: string | null = null;

  recentMoves = new Map<string, string[]>();
  stage!: MoveStage;
  ringBox = { left: 0, right: 0, top: 0, bottom: 0 };
  /** What a brawl has lying about: where each lies, as a share of the floor. */
  floorProps: { name: string; sprite: Phaser.GameObjects.Sprite; rx: number; ry: number }[] = [];
  /** Outside the ring there is no referee. Whoever is in charge of the place stands by instead. */
  watcher?: Phaser.GameObjects.Sprite;
  hpAtTurnStart = new Map<string, number>();
  lastFall: { winner?: CombatUnit; loser: CombatUnit; kind: 'pin' | 'tap' | 'dq' | 'escape' | 'throw' | 'ko' | 'quit' | 'countout' } | null = null;

  /** The scene as Phaser knows it, for helpers that take a whole scene. */
  readonly phaserScene: Phaser.Scene = this;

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
        onApron: usesApron(this) && idx > 0,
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
        onApron: usesApron(this) && idx > 0,
        moves: tpl?.moves ?? [],
        signatureName: r.signatureName,
        signatureIsHold: r.signatureIsHold,
        homeX: 0,
        homeY: 0,
      });
    });

    spawnAllUnitSprites(this);
    addWatcher(this);
    this.layoutArena();
    layFloorProps(this);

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
    firePyro(this);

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

  getUnit(uid: string | null): CombatUnit | undefined {
    if (!uid) return undefined;
    return this.players.find((u) => u.uid === uid) ?? this.rivals.find((u) => u.uid === uid);
  }

  /** Whose manager has the referee looking the wrong way, until that man's turn is over. */
  blind: 'player' | 'rival' | null = null;
  knuxSpent = new Set<'player' | 'rival'>();
  knuckles = new Set<'player' | 'rival'>();

  returnToDojo(): void {
    gameState.activeMatchId = null;
    gameState.pendingMatch = null;
    gameState.screen = 'playing';
    this.scene.start('DojoScene');
    sound.playBgm('bgm_dojo');
    this.game.events.emit('battle-ended');
  }

  /** Supernatural men trail a low purple mist, thicker while they move. */
  mistAt = new Map<string, { x: number; due: number }>();

  emitSnapshot(result?: BattleUISnapshot['result']): void {
    emitSnapshot(this, result);
  }

  finishTurn(attacker: CombatUnit): void {
    finishTurn(this, attacker);
  }

  advanceTurn(): void {
    advanceTurn(this);
  }

  startTurns(): void {
    startTurns(this);
  }

  checkBattleEnd(): boolean {
    return checkBattleEnd(this);
  }

  layoutArena(): void {
    layoutArena(this);
  }

  performMove(attacker: CombatUnit, target: CombatUnit, move: MoveSpec, opts: { name?: string; power?: number; weapon?: string; free?: boolean; special?: boolean } = {}): Promise<boolean> {
    return performMove(this, attacker, target, move, opts);
  }

  getMenu(targetUid: string): MenuEntry[] {
    return getMenu(this, targetUid);
  }

  /** The one way the player acts. Anything the menu shows as locked is refused here too. */
  doMenu(key: string, targetUid: string): void {
    doMenu(this, key, targetUid);
  }

  takeTurnWith(attacker: CombatUnit, target: CombatUnit, move: MoveSpec, opts: { free?: boolean } = {}): Promise<void> {
    return takeTurnWith(this, attacker, target, move, opts);
  }

  canFleeMatch(): boolean {
    return canFleeMatch(this);
  }

  hasRopes(): boolean {
    return hasRopes(this);
  }

  isWeaponLegalInMatch(): boolean {
    return isWeaponLegalInMatch(this);
  }

  knownMoves(u: CombatUnit): MoveSpec[] {
    return knownMoves(u);
  }

  update(_time: number, delta: number): void {
    if (!this.hasValidMatch || !this.match) return;
    this.stage.update(delta);
    if (this.phase !== 'animating') {
      [...this.players, ...this.rivals].forEach((u, i) => {
        if (u.sprite && !u.ko && u.stance === 'up' && !u.climbing && !this.tweens.isTweening(u.sprite)) breathe(u.sprite, _time, i * 1.3, condition(u));
      });
    }
    this.stage.carryWeapons([...this.players, ...this.rivals]);
    mist(this, _time);
    trackShadows(this);
    clearTheRopes(this);
    trackTurnArrow(this);
  }
}
