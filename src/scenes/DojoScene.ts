import { MapManager } from './managerOnMap';
import { breathe } from '../systems/breathing';
import { addShadow, solesY } from './shadow';
import Phaser from 'phaser';
import { CELL_STAND_Y, ROOM_FLOORS } from '../data/rooms';
import { WRESTLER_TEMPLATES } from '../data/roster';
import { sound } from '../systems/audio';
import { ensureWrestlerTexture, ROOM_PEOPLE, roomPeople, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { MapWeapon } from './heldOnMap';
import { gameState } from '../systems/gameState';
import { POSE } from '../systems/paperDoll';
import type { InfightingEvent, OverworldRoomId } from '../types';
import {
  type DojoInteractable,
  type RovingWrestlerEntity,
  type GroundWeaponEntity,
  WORLD_W,
  WORLD_H,
} from './dojo/types';
import { buildRoom, keepSignsInView } from './dojo/rooms';
import { pickupGroundWeaponEntity, syncWeapons } from './dojo/mapWeapons';
import { showOverworldFloat, performOverworldAttack } from './dojo/mapFight';
import {
  rebuildDojoScouts,
  updateNameplateVisibility,
  pickRovingWaypoint,
  refreshRovingLabels,
  refreshNpcBadges,
} from './dojo/crowd';
import {
  clearInfighting,
  findTalkTarget,
  setTalkTarget,
  talkToNearest,
  getNearestInteractable,
  triggerNearestInteract,
  triggerInteract,
  triggerWrestlerAltercation,
} from './dojo/encounters';
import { tickSentence, tickTimers, tickWorldEvents } from './dojo/clock';
import { updateRover } from './dojo/rovers';
import { readCombatKeys, pickUpWalkedToWeapon, movePlayer, findNearestStation, useStation } from './dojo/playerControl';

export type { DojoInteractable } from './dojo/types';

export class DojoScene extends Phaser.Scene {
  roomLayer!: Phaser.GameObjects.Container;
  signs: Array<{ text: Phaser.GameObjects.Text; words: string; x: number }> = [];
  player!: Phaser.GameObjects.Sprite;
  playerShadow!: Phaser.GameObjects.Image;
  mapManager?: MapManager;
  playerBaseScale = 0.86 * WRESTLER_SPRITE_UNIT * ROOM_PEOPLE;
  playerWeapon?: MapWeapon;
  /** The weapon he is swinging, kept in his hand even if that swing breaks it. */
  playerSwing: string | null = null;
  npcWeapons = new Map<RovingWrestlerEntity, { art: MapWeapon; swinging: string | null }>();
  playerHp = 135;
  playerMaxHp = 135;
  playerDownFor = 0;
  balloon?: Phaser.GameObjects.Container;
  playerAttackCooldown = 0;
  playerAttackAnimTimer = 0;
  currentRoom: OverworldRoomId = 'dojo';
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: {
    up: Phaser.Input.Keyboard.Key;
    down: Phaser.Input.Keyboard.Key;
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    z: Phaser.Input.Keyboard.Key;
    enter: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    j: Phaser.Input.Keyboard.Key;
    k: Phaser.Input.Keyboard.Key;
    l: Phaser.Input.Keyboard.Key;
  };
  interactables: DojoInteractable[] = [];
  hoveredWrestlerId: string | null = null;
  rovingWrestlers: RovingWrestlerEntity[] = [];
  groundWeapons: GroundWeaponEntity[] = [];
  activeInfighting: InfightingEvent | null = null;
  infightingTimer = 0;
  beltSprite: Phaser.GameObjects.Image | null = null;
  cellBars?: Phaser.GameObjects.Graphics;
  staff: Phaser.GameObjects.GameObject[] = [];
  /** A dim copy of the room filling whatever the map and the menus leave bare. */
  highlightRing!: Phaser.GameObjects.Arc;
  playerName!: Phaser.GameObjects.Text;
  nearestTarget: DojoInteractable | null = null;
  moveTarget: { x: number; y: number } | null = null;
  targetWrestlerId: string | null = null;
  walkTimer = 0;
  modalOpen = false;
  encounterCooldown = 0;
  overworldFluxTimer = 0;
  jailHudTick = 0;
  virtualMoveX = 0;
  virtualMoveY = 0;
  resizeHandler?: () => void;
  talkTargetId: string | null = null;

  /** The scene as Phaser knows it, for helpers that take a whole scene. */
  readonly phaserScene: Phaser.Scene = this;

  constructor() {
    super({ key: 'DojoScene' });
  }

  setVirtualMove(vx: number, vy: number): void {
    this.virtualMoveX = vx;
    this.virtualMoveY = vy;
    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.targetWrestlerId = null;
    }
  }

  init(): void {
    this.modalOpen = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.nearestTarget = null;
    this.moveTarget = null;
    this.targetWrestlerId = null;
    this.interactables = [];
    this.rovingWrestlers = [];
    this.groundWeapons = [];
    this.activeInfighting = null;
    this.playerWeapon = undefined;
    this.playerSwing = null;
    this.npcWeapons.clear();
    this.infightingTimer = 8;
    this.hoveredWrestlerId = null;
    this.beltSprite = null;
    this.walkTimer = 0;
    this.encounterCooldown = 1.6;
    this.overworldFluxTimer = 0;
    this.playerAttackCooldown = 0;
    this.playerAttackAnimTimer = 0;
    this.playerDownFor = 0;
    this.balloon = undefined;
    const lead = gameState.getLeadWrestler();
    this.playerMaxHp = lead.maxHp;
    this.playerHp = lead.maxHp;
    this.currentRoom = gameState.data.inJail ? 'jail' : gameState.data.currentRoom || 'dojo';
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0d101c');
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);

    this.roomLayer = this.add.container(0, 0).setDepth(0);

    // Highlight ring around nearest interactable
    this.highlightRing = this.add
      .circle(480, 326, 38)
      .setStrokeStyle(3, 0xffd447, 0.9)
      .setFillStyle(0xffd447, 0.14)
      .setDepth(5)
      .setVisible(false);

    // Player (Drafted Captain rendered via modular procedural spritesheet)
    // Locked up, he wakes inside the cell, not wherever he was standing before the arrest
    const locked = gameState.data.inJail;
    const startX = locked ? 515 : Phaser.Math.Clamp(gameState.data.playerPos.x, 70, WORLD_W - 70);
    const startY = locked ? CELL_STAND_Y : Phaser.Math.Clamp(gameState.data.playerPos.y, 355, WORLD_H - 55);
    this.playerShadow = addShadow(this, startX, startY)
      .setDisplaySize(60 * ROOM_PEOPLE, 18 * ROOM_PEOPLE)
      .setDepth(startY - 1);

    const lead = gameState.getLeadWrestler();
    const leadTpl = WRESTLER_TEMPLATES[lead.id] ?? WRESTLER_TEMPLATES.rocco;
    ensureWrestlerTexture(
      this,
      leadTpl.spriteKey,
      leadTpl.appearance,
      undefined,
      false,
      gameState.isWrestlerChampion(lead.id)
    );

    this.player = this.add
      .sprite(startX, startY, leadTpl.spriteKey, 0)
      .setOrigin(0.5, 1)
      .setScale(this.playerBaseScale)
      .setDepth(startY);
    this.refreshPlayerSprite();
    this.playerShadow.setY(solesY(this.player, startY));
    this.events.off('postupdate', this.syncWeapons, this);
    this.events.on('postupdate', this.breatheAll, this);
    this.events.on('postupdate', this.syncWeapons, this);
    this.playerName = this.add
      .text(startX, startY + 4, leadTpl.name.toUpperCase(), {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd447',
        stroke: '#090b16',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0)
      .setDepth(906);

    // Build current overworld room
    buildRoom(this, this.currentRoom, false);

    // Keyboard bindings (including J=Punch, K=Kick, L=Weapon)
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        up: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        down: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        left: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        right: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        z: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Z),
        enter: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
        space: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        j: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.J),
        k: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.K),
        l: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      };
    }

    // Tap / Click on ground weapon, roving wrestler, station, or floor
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.modalOpen || gameState.screen !== 'playing') return;
      sound.unlock();
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);

      // Check ground weapon click
      for (const gw of this.groundWeapons) {
        const dist = Phaser.Math.Distance.Between(worldPt.x, worldPt.y, gw.x, gw.y);
        if (dist <= 34) {
          const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, gw.x, gw.y);
          if (pDist <= 90) {
            pickupGroundWeaponEntity(this, gw);
            return;
          }
          this.moveTarget = { x: gw.x, y: gw.y };
          return;
        }
      }

      for (const r of this.rovingWrestlers) {
        if (r.knockedOut) continue;
        const dist = Phaser.Math.Distance.Between(worldPt.x, worldPt.y, r.sprite.x, r.sprite.y - 44 * this.people);
        if (dist <= 48) {
          // Clicking an ally involved in infighting opens mediation!
          if (r.isAlly) {
            if (
              this.activeInfighting &&
              (this.activeInfighting.fighterAId === r.wrestlerId || this.activeInfighting.fighterBId === r.wrestlerId)
            ) {
              this.game.events.emit('dojo-infighting', this.activeInfighting);
            }
            return;
          }
          const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
          if (pDist <= 100 || r.isJailed) {
            triggerWrestlerAltercation(this, r);
            return;
          }
          this.targetWrestlerId = r.wrestlerId;
          this.moveTarget = { x: r.sprite.x, y: r.sprite.y };
          return;
        }
      }

      this.targetWrestlerId = null;
      for (const item of this.interactables) {
        const dist = Phaser.Math.Distance.Between(worldPt.x, worldPt.y, item.x, item.y);
        if (dist <= item.radius * 0.95) {
          const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
          if (pDist <= item.radius + 45) {
            triggerInteract(this, item);
            return;
          }
          this.moveTarget = { x: item.x, y: item.y + 18 };
          return;
        }
      }
      this.moveTarget = {
        x: Phaser.Math.Clamp(worldPt.x, 56, WORLD_W - 56),
        y: Phaser.Math.Clamp(worldPt.y, ROOM_FLOORS[this.currentRoom].minY, WORLD_H - 42),
      };
    });

    // Responsive camera framing
    this.updateCameraLayout();
    this.resizeHandler = () => this.updateCameraLayout();
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', () => {
      if (this.resizeHandler) {
        this.scale.off('resize', this.resizeHandler);
      }
    });

    if (gameState.screen === 'playing') {
      sound.playBgm('bgm_dojo');
    }
  }

  getCurrentRoom(): OverworldRoomId {
    return this.currentRoom;
  }

  switchRoom(room: OverworldRoomId): void {
    if (gameState.data.inJail && room !== 'jail') {
      this.game.events.emit('dojo-news', 'LOCKED UP! Pay bail or win a Cellblock Brawl to leave Jail!');
      return;
    }
    this.moveTarget = null;
    this.targetWrestlerId = null;
    this.encounterCooldown = 4.0;
    const from = this.currentRoom;
    this.currentRoom = room;
    gameState.setCurrentRoom(room);
    buildRoom(this, room, true, from);
    this.game.events.emit('room-changed', room);
  }

  releaseFromCell(): void {
    if (this.currentRoom === 'jail' && this.player) {
      this.player.setPosition(480, 345).setDepth(345);
      this.playerShadow.setPosition(480, solesY(this.player, 345)).setDepth(344);
      gameState.data.playerPos = { x: 480, y: 345 };
      buildRoom(this, 'jail', false);
      this.celebrateEffect(480, 325);
      showOverworldFloat(this, 480, 285, 'FREE FROM CELL!', '#2ed573');
    }
  }

  refreshPlayerSprite(fullHeal = false): void {
    if (!this.player) return;
    const lead = gameState.getLeadWrestler();
    const tpl = WRESTLER_TEMPLATES[lead.id] ?? WRESTLER_TEMPLATES.rocco;
    const hasBelt = gameState.isWrestlerChampion(lead.id);
    ensureWrestlerTexture(
      this,
      tpl.spriteKey,
      gameState.inStableGear(lead.id, tpl.appearance),
      undefined,
      true,
      hasBelt
    );
    this.player.setTexture(tpl.spriteKey, 0);
    this.player.clearTint();
    this.playerBaseScale =
      Phaser.Math.Clamp(0.84 * (tpl.heightScale ?? 1.0), 0.72, 1.05) * WRESTLER_SPRITE_UNIT * this.people;
    this.player.setScale(this.playerBaseScale);
    this.player.setFlipX(false);
    const wasFull = this.playerHp >= this.playerMaxHp;
    this.playerMaxHp = lead.maxHp;
    if (fullHeal || wasFull || this.playerHp > this.playerMaxHp || this.playerHp <= 0) {
      this.playerHp = this.playerMaxHp;
    }
  }

  getPlayerHpInfo(): { hp: number; maxHp: number } {
    return { hp: Math.round(this.playerHp), maxHp: Math.round(this.playerMaxHp) };
  }

  getActiveInfighting(): InfightingEvent | null {
    return this.activeInfighting;
  }

  setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.moveTarget = null;
      this.targetWrestlerId = null;
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
    } else {
      this.encounterCooldown = 5.0;
      // Nudge any overlapping neutral roving NPCs to pick a new waypoint away from the player
      if (this.player) {
        for (const r of this.rovingWrestlers) {
          if (r.isAlly || r.isJailed || r.knockedOut || r.hostileTo) continue;
          const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
          if (dist < 88) {
            const wp = pickRovingWaypoint(this);
            r.targetX = wp.x;
            r.targetY = wp.y;
            r.pauseTimer = 0.2;
          }
        }
      }
      this.refreshPlayerSprite();
      this.refreshNpcBadges();
    }
  }

  /** The room always fills the screen, and the camera follows him to whatever is out of view. */
  /** How big people are drawn in this room. */
  get people(): number {
    return roomPeople(this.currentRoom);
  }

  /** What distances between men are multiplied by here: smaller men stand closer to hit each other. */
  get fit(): number {
    return this.people / ROOM_PEOPLE;
  }

  /** What walking speed is multiplied by here, so smaller men do not race across the room. */
  get pace(): number {
    return Math.sqrt(this.fit);
  }

  updateCameraLayout(): void {
    const cam = this.cameras.main;
    if (!cam) return;
    cam.setZoom(Math.max(this.scale.width / WORLD_W, this.scale.height / WORLD_H));
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, false, 0.18, 0.18, 0, 30);
  }

  getPlayerPosition(): { x: number; y: number } {
    return { x: Math.round(this.player?.x ?? 480), y: Math.round(this.player?.y ?? 420) };
  }

  celebrateEffect(x?: number, y?: number): void {
    const px = x ?? this.player.x;
    const py = (y ?? this.player.y) - 44;
    const emitter = this.add.particles(px, py, 'px_spark', {
      speed: { min: 70, max: 190 },
      angle: { min: 200, max: 340 },
      scale: { start: 1.4, end: 0 },
      tint: [0xffd447, 0xff4757, 0x38d9ff, 0x2ed573],
      lifespan: 550,
      quantity: 18,
      emitting: false,
    });
    emitter.setDepth(950);
    emitter.explode(18);
    this.time.delayedCall(650, () => emitter.destroy());
  }

  /** Everybody standing about the room breathes. */
  breatheAll(now: number): void {
    this.children.list.forEach((o, i) => {
      if (o instanceof Phaser.GameObjects.Sprite) breathe(o, now, i * 0.7);
    });
  }

  /** Puts every carried weapon in its owner's hand, and plays any swing that is under way. */
  syncWeapons(): void {
    syncWeapons(this);
  }

  /**
   * Spawns unique modular wrestlers / fans / inmates + ROAMING STABLEMATES appropriate for the current room!
   */
  rebuildDojoScouts(): void {
    rebuildDojoScouts(this);
  }

  /**
   * Direct Overworld Combat: Punch (J), Kick (K), or Wield/Swing Weapon (L)!
   */
  performOverworldAttack(mode: 'punch' | 'kick' | 'weapon'): void {
    performOverworldAttack(this, mode);
  }

  clearInfighting(): void {
    clearInfighting(this);
  }

  refreshRovingLabels(): void {
    refreshRovingLabels(this);
  }

  refreshNpcBadges(): void {
    refreshNpcBadges(this);
  }

  talkToNearest(): void {
    talkToNearest(this);
  }

  getNearestInteractable(): DojoInteractable | null {
    return getNearestInteractable(this);
  }

  triggerNearestInteract(): void {
    triggerNearestInteract(this);
  }

  update(_time: number, delta: number): void {
    if (!this.player) return;
    keepSignsInView(this);
    if (gameState.screen !== 'playing' || this.modalOpen) {
      return;
    }

    const dt = Math.min(delta, 50) / 1000;
    tickSentence(this, dt);
    tickTimers(this, dt);

    if (this.playerDownFor > 0) {
      this.playerDownFor -= dt;
      this.player.setFrame(POSE.FLAT);
      if (this.playerDownFor <= 0) this.player.setFrame(POSE.IDLE);
      return;
    }

    // Slow out-of-combat player HP regen
    const anyHostileToPlayer = this.rovingWrestlers.some((r) => !r.knockedOut && r.hostileTo === 'player');
    if (!anyHostileToPlayer && this.playerHp < this.playerMaxHp) {
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 10 * dt);
    }

    readCombatKeys(this);
    tickWorldEvents(this, dt);

    // Update roving wrestlers (Allies follow & help fight; Hostiles chase & attack; Neutrals roam!)
    for (let idx = 0; idx < this.rovingWrestlers.length; idx++) {
      if (updateRover(this, this.rovingWrestlers[idx], idx, dt)) return;
    }

    updateNameplateVisibility(this);
    pickUpWalkedToWeapon(this);
    const { vx, vy } = movePlayer(this, dt);
    const { best, bestDist } = findNearestStation(this);
    if (best !== this.nearestTarget) {
      this.nearestTarget = best;
      this.game.events.emit('dojo-proximity', best);
    }
    setTalkTarget(this, best ? null : findTalkTarget(this));
    this.playerName.setPosition(this.player.x, this.player.y + 4);
    useStation(this, best, bestDist, vx, vy);
  }
}
