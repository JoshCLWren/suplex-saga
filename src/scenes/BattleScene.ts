import { preloadReferee, refereeReady } from './battle/refereeAsset';
import { warmBookedGymModels } from './battle/bookedModels';
import { preloadMatchExtras } from './battle/matchExtras';
import { cancelWrestlerTexture } from '../systems/characterRenderer';
import { breathe, condition } from '../systems/breathing';
import { breatheInGymMatch } from './battle/matchIdle';
import Phaser from 'phaser';
import { isBrawl, type Side } from '../systems/matchRules';
import type { MoveSpec } from '../data/moves';
import { sound } from '../systems/audio';
import { gameState } from '../systems/gameState';
import { buildPlayerUnits, buildRivalUnits } from './battle/units';
import { MoveStage } from './MoveStage';
import { Ringside } from './Ringside';
import { preloadRingsideManagerArt, ringsideCast } from './managerArt';
import { RoyalBrawl } from './RoyalBrawl';
import type { MatchDef } from '../types';
import { type MenuEntry, type CombatUnit, type BattleUISnapshot, getInjuryLabel } from './battle/types';
import { MANAGER_DEPTH } from './battle/tuning';
import { firePyro, mist } from './battle/effects';
import { spawnAllUnitSprites, trackShadows } from './battle/posing';
import { layoutArena, layFloorProps, clearTheRopes } from './battle/arena';
import { addWatcher } from './battle/watcher';
import { startOpeningChoice, openingAttackChoices, autoBell, type OpeningChoice } from './battle/openingAttack';
import { BattleGraphicsGate } from './battle/graphicsGate';
import { pairGraphicsAvailable, watchPairGraphics } from './three/pairRenderer';
import { emitSnapshot, trackTurnArrow } from './battle/hud';
import { knownMoves } from './battle/unitRules';
import { hasRopes, isWeaponLegalInMatch, canFleeMatch } from './battle/boutRules';
import { getMenu } from './battle/menu';
import { doMenu, takeTurnWith } from './battle/actions';
import { startTurns, advanceTurn, finishTurn } from './battle/turns';
import { resumePaidAction } from './battle/turnContinuation';
import { performMove, type MoveAttempt } from './battle/strikes';
import { checkBattleEnd } from './battle/finish';
import { preloadArenaArt, arenaArtReady, createArenaArt } from './battle/arenaArt';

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
  /** New for every bout, so pending readiness callbacks from an old match cannot ring or act. */
  matchToken: object = {};
  cancelBellWait?: () => void;
  loadingFighters = false;
  matchStarting = false;
  private graphicsGate = new BattleGraphicsGate(() => this.stage.resumeGraphics());
  get graphicsInterrupted(): boolean {
    return this.graphicsGate.waiting;
  }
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
  lastFall: {
    winner?: CombatUnit;
    loser: CombatUnit;
    kind: 'pin' | 'tap' | 'passout' | 'dq' | 'escape' | 'throw' | 'ko' | 'quit' | 'countout';
  } | null = null;

  /** The scene as Phaser knows it, for helpers that take a whole scene. */
  readonly phaserScene: Phaser.Scene = this;

  constructor() {
    super({ key: 'BattleScene' });
  }

  init(data: { match?: MatchDef }): void {
    this.hasValidMatch = false;
    this.cancelBellWait?.();
    this.cancelBellWait = undefined;
    this.matchToken = {};
    const resolved =
      data?.match ??
      gameState.pendingMatch ??
      gameState.createRandomMatchForStable(gameState.data.rivalStables[0]?.id ?? '');
    if (!resolved || resolved.rivals.length === 0) {
      gameState.screen = 'playing';
      if (gameState.data.gym) {
        this.scene.stop();
        this.game.events.emit('battle-ended');
      } else this.scene.start('DojoScene');
      return;
    }
    this.match = resolved;
    this.hasValidMatch = true;
    this.players = [];
    this.rivals = [];
    this.turnQueue = [];
    this.activeUnitUid = null;
    this.phase = 'intro';
    this.loadingFighters = false;
    this.matchStarting = false;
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
    void warmBookedGymModels(gameState, this.match, this);
    preloadReferee(this);
    preloadMatchExtras(this, this.match);
    preloadRingsideManagerArt(this, ringsideCast(gameState.data, this.match));
    preloadArenaArt(this, this.match);
    if (this.load.list.size) {
      this.add
        .text(this.scale.width / 2, this.scale.height / 2, 'Setting up the ring...', {
          fontFamily: 'sans-serif',
          fontSize: '20px',
          color: '#ffffff',
        })
        .setOrigin(0.5);
    }
  }

  create(): void {
    if (!this.hasValidMatch || !this.match) {
      return;
    }
    if (!refereeReady(this.textures)) {
      this.hasValidMatch = false;
      gameState.pushNews('Could not load Darius Mistry. Book another match to retry.');
      this.returnToDojo();
      return;
    }
    if (!arenaArtReady(this, this.match)) {
      this.hasValidMatch = false;
      gameState.pushNews('Could not set up the venue. Book another match to retry.');
      this.returnToDojo();
      return;
    }
    this.cameras.main.setBackgroundColor('#111925');
    this.stage = new MoveStage(this);
    createArenaArt(this);

    this.stage.showReferee(!isBrawl(this.match));

    this.ringside = new Ringside(this);
    this.blind = null;
    this.knuxSpent.clear();
    this.knuckles.clear();
    this.brawl = this.match.isRoyal ? new RoyalBrawl(this) : undefined;
    this.brawledFor = 1;
    const managers = ringsideCast(gameState.data, this.match);
    this.ringside.add('player', managers.player, MANAGER_DEPTH);
    this.ringside.add('rival', managers.rival, MANAGER_DEPTH);

    this.players = buildPlayerUnits(this, this.match);
    this.rivals = buildRivalUnits(this, this.match);

    spawnAllUnitSprites(this);
    addWatcher(this);
    this.layoutArena();
    layFloorProps(this);

    this.resizeHandler = () => this.layoutArena();
    this.layoutEventHandler = () => this.layoutArena();
    this.scale.on('resize', this.resizeHandler);
    this.game.events.on('battle-ui-layout', this.layoutEventHandler);
    const unwatchGraphics = watchPairGraphics(() => this.graphicsGate.sync(this, pairGraphicsAvailable()));
    this.events.once('shutdown', () => {
      unwatchGraphics();
      this.graphicsGate.clear(this);
      this.cancelBellWait?.();
      this.cancelBellWait = undefined;
      this.stage.dispose();
      if (gameState.data.gym)
        for (const u of [...this.players, ...this.rivals]) cancelWrestlerTexture(this, u.spriteKey);
      this.matchToken = {};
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
        : `WAITING FOR THE BELL.`;
    for (const p of this.players) {
      if (p.injury) this.logText += ` ${p.name} is still hurt: ${getInjuryLabel(p.injury)}. A Physio Kit heals it.`;
    }
    this.emitSnapshot();
    this.graphicsGate.sync(this, pairGraphicsAvailable());

    autoBell(this);
  }

  ringBell(choice?: OpeningChoice): void {
    if (!this.graphicsGate.sync(this, pairGraphicsAvailable())) return;
    startOpeningChoice(this, choice);
  }

  openingAttackChoices = () => openingAttackChoices(this);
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
    if (gameState.data.gym) this.scene.stop();
    else this.scene.start('DojoScene');
    sound.playBgm('bgm_dojo');
    this.game.events.emit('battle-ended');
  }

  /** Supernatural men trail a low purple mist, thicker while they move. */
  mistAt = new Map<string, { x: number; due: number }>();

  emitSnapshot(result?: BattleUISnapshot['result']): void {
    emitSnapshot(this, result);
  }

  finishTurn = (attacker: CombatUnit): void => finishTurn(this, attacker);
  resumePaidAction = (attacker: CombatUnit): void => resumePaidAction(this, attacker);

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

  performMove(
    attacker: CombatUnit,
    target: CombatUnit,
    move: MoveSpec,
    opts: { name?: string; power?: number; weapon?: string; free?: boolean; special?: boolean } = {}
  ): Promise<MoveAttempt> {
    return performMove(this, attacker, target, move, opts);
  }

  getMenu(targetUid: string): MenuEntry[] {
    if (this.graphicsInterrupted || !pairGraphicsAvailable()) return [];
    return getMenu(this, targetUid);
  }

  /** The one way the player acts. Anything the menu shows as locked is refused here too. */
  doMenu(key: string, targetUid: string): void {
    if (!this.graphicsGate.sync(this, pairGraphicsAvailable())) return;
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
    if (!this.hasValidMatch || !this.match || !this.graphicsGate.sync(this, pairGraphicsAvailable())) return;
    this.stage.update(delta, gameState.data.gym ? this.game.loop.rawDelta : undefined, [
      ...this.players,
      ...this.rivals,
    ]);
    if (this.phase !== 'animating') {
      [...this.players, ...this.rivals].forEach((u, i) => {
        if (u.sprite && !u.ko && u.stance === 'up' && !u.climbing && !this.tweens.isTweening(u.sprite))
          (gameState.data.gym ? breatheInGymMatch : breathe)(
            u.sprite,
            _time,
            gameState.data.gym ? i : i * 1.3,
            condition(u)
          );
      });
    }
    this.stage.carryWeapons([...this.players, ...this.rivals]);
    mist(this, _time);
    trackShadows(this);
    clearTheRopes(this);
    trackTurnArrow(this);
  }
}
