import type { BodyBuild } from '../types';
import { MapManager } from './managerOnMap';
import { breathe } from '../systems/breathing';
import { addShadow, solesY } from './shadow';
import { addRoomStaff } from './roomStaff';
import Phaser from 'phaser';
import { banter } from '../data/banter';
import { CELL_PEN, CELL_STAND_Y, isSolid, JAIL_CELLS, ROOM_FLOORS } from '../data/rooms';
import { ALL_WRESTLER_LIST, civilianName, GROUND_WEAPONS, WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../data/roster';
import { sound } from '../systems/audio';
import { BRAWL, fightsAllowed, npcBlowDamage, recordBlow } from '../systems/brawl';
import { ensureWrestlerTexture, ROOM_PEOPLE, roomPeople, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { MapWeapon, SWING_SECONDS, swingFrame } from './heldOnMap';
import { gameState } from '../systems/gameState';
import { injuryStrength } from '../systems/injuries';
import { arenaLineup } from '../systems/storyRivals';
import { weaponLook, weaponScale } from '../systems/weaponArt';
import { dressedAsFan, POSE, walkFrame } from '../systems/paperDoll';
import {
  getRelationshipReadonly,
  recordOverworldAssist,
} from '../systems/relationships';
import { evaluateNpcDecision } from '../systems/worldSimulation';
import { makeBalloon } from '../ui/balloon';
import type { InfightingEvent, OverworldPostFightData, OverworldRoomId } from '../types';

export interface DojoInteractable {
  id: string;
  kind:
    | 'ring'
    | 'heavy_bag'
    | 'squat_rack'
    | 'closet'
    | 'managers'
    | 'door'
    | 'jail_desk'
    | 'bank_vault'
    | 'grocery_checkout';
  label: string;
  sublabel: string;
  targetRoom?: OverworldRoomId;
  x: number;
  y: number;
  radius: number;
}

interface RovingWrestlerEntity {
  wrestlerId: string;
  stableId: string | null;
  isAlly?: boolean;
  isFan?: boolean;
  isJailed?: boolean;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  baseScale: number;
  hp: number;
  maxHp: number;
  hostileTo: string | null; // 'player' or another wrestlerId
  recoverIn: number; // seconds until a knocked out wrestler gets up
  heldWeaponId: string | null;
  attackCooldown: number;
  stunTimer: number;
  bracedFor: number; // seconds left in which a hit cannot stagger him again
  swingFor: number; // seconds his punch stays on screen
  owes: number; // blows a stablemate still means to give back to you
  knockedOut: boolean;
  targetX: number;
  targetY: number;
  speed: number;
  pauseTimer: number;
  walkPhase: number;
}

interface GroundWeaponEntity {
  id: string;
  weaponId: string;
  x: number;
  y: number;
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
}

const WORLD_W = 960;
const WORLD_H = 640;
const SIGN_MARGIN = 6;
/** How close you must be to read a man's name, unless you are pointing at him. */
const NAME_TAG_RANGE = 115;

/** How close to a door counts as going through it, and how far outside one you come out. */
const DOORWAY = 34;
const DOORSTEP = 56;

export class DojoScene extends Phaser.Scene {
  private roomLayer!: Phaser.GameObjects.Container;
  private signs: Array<{ text: Phaser.GameObjects.Text; words: string; x: number }> = [];
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private mapManager?: MapManager;
  private playerBaseScale = 0.86 * WRESTLER_SPRITE_UNIT * ROOM_PEOPLE;
  private playerWeapon?: MapWeapon;
  /** The weapon he is swinging, kept in his hand even if that swing breaks it. */
  private playerSwing: string | null = null;
  private npcWeapons = new Map<RovingWrestlerEntity, { art: MapWeapon; swinging: string | null }>();
  private playerHp = 135;
  private playerMaxHp = 135;
  private playerDownFor = 0;
  private balloon?: Phaser.GameObjects.Container;
  private playerAttackCooldown = 0;
  private playerAttackAnimTimer = 0;
  private currentRoom: OverworldRoomId = 'dojo';
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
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
  private interactables: DojoInteractable[] = [];
  private hoveredWrestlerId: string | null = null;
  private rovingWrestlers: RovingWrestlerEntity[] = [];
  private groundWeapons: GroundWeaponEntity[] = [];
  private activeInfighting: InfightingEvent | null = null;
  private infightingTimer = 0;
  private beltSprite: Phaser.GameObjects.Image | null = null;
  private cellBars?: Phaser.GameObjects.Graphics;
  private staff: Phaser.GameObjects.GameObject[] = [];
  /** A dim copy of the room filling whatever the map and the menus leave bare. */
  private highlightRing!: Phaser.GameObjects.Arc;
  private playerName!: Phaser.GameObjects.Text;
  private nearestTarget: DojoInteractable | null = null;
  private moveTarget: { x: number; y: number } | null = null;
  private targetWrestlerId: string | null = null;
  private walkTimer = 0;
  private modalOpen = false;
  private encounterCooldown = 0;
  private overworldFluxTimer = 0;
  private jailHudTick = 0;
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private resizeHandler?: () => void;
  private talkTargetId: string | null = null;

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
    this.playerShadow = addShadow(this, startX, startY).setDisplaySize(60 * ROOM_PEOPLE, 18 * ROOM_PEOPLE).setDepth(startY - 1);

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
    this.buildRoom(this.currentRoom, false);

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
            this.pickupGroundWeaponEntity(gw);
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
              (this.activeInfighting.fighterAId === r.wrestlerId ||
                this.activeInfighting.fighterBId === r.wrestlerId)
            ) {
              this.game.events.emit('dojo-infighting', this.activeInfighting);
            }
            return;
          }
          const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
          if (pDist <= 100 || r.isJailed) {
            this.triggerWrestlerAltercation(r);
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
            this.triggerInteract(item);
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
    this.buildRoom(room, true, from);
    this.game.events.emit('room-changed', room);
  }

  private clearRoomVisuals(): void {
    this.balloon?.destroy();
    this.balloon = undefined;
    this.roomLayer.removeAll(true);
    this.cellBars?.destroy();
    this.cellBars = undefined;
    this.staff.forEach((o) => o.destroy());
    this.staff = [];
    this.signs = [];
    this.beltSprite = null;
    this.interactables = [];
    if (this.nearestTarget) this.game.events.emit('dojo-proximity', null);
    this.nearestTarget = null;
    this.setTalkTarget(null);
    this.moveTarget = null;
    this.targetWrestlerId = null;
    this.activeInfighting = null;
    this.highlightRing.setVisible(false);
    this.rovingWrestlers.forEach((r) => {
      r.sprite.destroy();
      r.shadow.destroy();
      r.label.destroy();
      r.hpBarBg.destroy();
      r.hpBarFill.destroy();
    });
    this.rovingWrestlers = [];
    this.groundWeapons.forEach((gw) => {
      gw.container.destroy();
      gw.label.destroy();
    });
    this.groundWeapons = [];
    this.hoveredWrestlerId = null;
  }

  releaseFromCell(): void {
    if (this.currentRoom === 'jail' && this.player) {
      this.player.setPosition(480, 345).setDepth(345);
      this.playerShadow.setPosition(480, solesY(this.player, 345)).setDepth(344);
      gameState.data.playerPos = { x: 480, y: 345 };
      this.buildRoom('jail', false);
      this.celebrateEffect(480, 325);
      this.showOverworldFloat(480, 285, 'FREE FROM CELL!', '#2ed573');
    }
  }

  private buildRoom(room: OverworldRoomId, repositionPlayer: boolean, from?: OverworldRoomId): void {
    this.clearRoomVisuals();
    this.encounterCooldown = 1.4;

    this.roomLayer.add(this.add.image(0, 0, `room_${room}`).setOrigin(0).setDisplaySize(WORLD_W, WORLD_H));
    this.staff = addRoomStaff(this, room, WORLD_W, WORLD_H);

    if (room === 'dojo') {
      this.buildDojoRoom();
    } else if (room === 'arena') {
      this.buildArenaRoom();
    } else if (room === 'streets') {
      this.buildStreetsRoom();
    } else if (room === 'jail') {
      this.buildJailRoom();
    } else if (room === 'bank') {
      this.buildBankRoom();
    } else if (room === 'grocery') {
      this.buildGroceryRoom();
    }

    if (repositionPlayer && this.player) {
      const trappedInCell = room === 'jail' && gameState.data.inJail;
      // Out on the street you stand in front of the building you just left
      const door = room === 'streets' ? this.interactables.find((i) => i.id === `door_${from}`) : undefined;
      const px = trappedInCell ? 515 : door?.x ?? 480;
      const py = trappedInCell ? CELL_STAND_Y : door ? door.y + DOORSTEP : room === 'jail' ? 460 : 520;
      this.player.setPosition(px, py).setDepth(py);
      this.playerShadow.setPosition(px, solesY(this.player, py)).setDepth(py - 1);
      gameState.data.playerPos = { x: px, y: py };
    }

    this.rebuildDojoScouts();
    this.spawnGroundWeapons();
    if (this.player) {
      this.refreshPlayerSprite();
      this.playerShadow.setDisplaySize(60 * this.people, 18 * this.people).setY(solesY(this.player, this.player.y));
    }
    this.syncWeapons();
  }

  private buildDojoRoom(): void {
    this.addStationLabel(180, 130, 'MANAGERS LOUNGE', '#da77f2');
    this.addStationLabel(795, 88, 'TEAM CLOSET', '#ffd447');

    const ring = this.add.image(480, 270, 'prop_ring').setScale(0.66);
    this.roomLayer.add(ring);
    this.addStationLabel(480, 162, 'WRESTLING RING & PROMOTER', '#ffd447');

    const heavyBag = this.add.image(145, 390, 'prop_heavy_bag').setScale(0.54);
    this.roomLayer.add(heavyBag);
    this.addStationLabel(145, 322, 'HEAVY BAG (+STRIKE)', '#ff7675');

    const squatRack = this.add.image(815, 390, 'prop_squat_rack').setScale(0.54);
    this.roomLayer.add(squatRack);
    this.addStationLabel(815, 296, 'SQUAT RACK (+GRAPPLE)', '#74b9ff');

    this.addStationLabel(480, WORLD_H - 26, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.beltSprite = this.add.image(330, 150, 'prop_belt').setScale(0.24);
    this.beltSprite.setVisible(gameState.data.champion);
    this.roomLayer.add(this.beltSprite);

    this.interactables = [
      {
        id: 'ring',
        kind: 'ring',
        label: 'WRESTLING RING',
        sublabel: 'Matches, Handicap Bouts, Title Shots & Ring Drills',
        x: 480,
        y: 368,
        radius: 92,
      },
      {
        id: 'heavy_bag',
        kind: 'heavy_bag',
        label: 'HEAVY BAG',
        sublabel: 'L/R Punch Speed + O2 Training (+STRIKE)',
        x: 145,
        y: 425,
        radius: 85,
      },
      {
        id: 'squat_rack',
        kind: 'squat_rack',
        label: 'SQUAT RACK',
        sublabel: 'Rhythm Rep Lifting (+GRAPPLE, Neck Risk!)',
        x: 815,
        y: 425,
        radius: 85,
      },
      {
        id: 'managers',
        kind: 'managers',
        label: 'MANAGERS LOUNGE',
        sublabel: 'Scout & Hire Ringside Managers (Big Bonus + Drawback!)',
        x: 200,
        y: 318,
        radius: 76,
      },
      {
        id: 'closet',
        kind: 'closet',
        label: 'TEAM CLOSET',
        sublabel: 'Team Colors, Outfits & Popularity Upgrades',
        x: 795,
        y: 290,
        radius: 74,
      },
      {
        id: 'door_streets',
        kind: 'door',
        label: 'DOWNTOWN STREETS',
        sublabel: 'Step outside for Arena, Street Fights, Bank, Jail & Grocery',
        targetRoom: 'streets',
        x: 480,
        y: WORLD_H - 36,
        radius: 68,
      },
    ];
  }

  private buildArenaRoom(): void {
    const ring = this.add.image(480, 250, 'prop_ring').setScale(0.74);
    this.roomLayer.add(ring);

    this.addStationLabel(480, 142, 'MAIN EVENT CHAMPIONSHIP RING', '#ffd447');
    this.addStationLabel(878, 180, 'VIP MANAGERS DESK', '#da77f2');
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.interactables = [
      {
        id: 'ring',
        kind: 'ring',
        label: 'MAIN EVENT RING & PROMOTER',
        sublabel: 'Title Matches, Handicap Bouts, Steel Cage & Gauntlet!',
        x: 480,
        y: 356,
        radius: 96,
      },
      {
        id: 'managers',
        kind: 'managers',
        label: 'VIP MANAGERS DESK',
        sublabel: 'Hire or Switch Ringside Managers!',
        x: 858,
        y: 305,
        radius: 82,
      },
      {
        id: 'door_streets',
        kind: 'door',
        label: 'EXIT TO STREETS',
        sublabel: 'Step outside to Downtown Streets',
        targetRoom: 'streets',
        x: 480,
        y: WORLD_H - 36,
        radius: 72,
      },
    ];
  }

  private buildStreetsRoom(): void {
    // The painted buildings, left to right, by the middle of each door
    const doors: Array<{ x: number; title: string; room: OverworldRoomId }> = [
      { x: 116, title: 'DOJO', room: 'dojo' },
      { x: 311, title: 'ARENA', room: 'arena' },
      { x: 505, title: 'COUNTY JAIL', room: 'jail' },
      { x: 689, title: 'METRO BANK', room: 'bank' },
      { x: 857, title: 'GROCERY', room: 'grocery' },
    ];
    for (const d of doors) {
      this.addStationLabel(d.x, 36, d.title, '#ffd447');
      this.interactables.push({
        id: `door_${d.room}`,
        kind: 'door',
        label: `ENTER ${d.title}`,
        sublabel: `Go inside ${d.title}`,
        targetRoom: d.room,
        x: d.x,
        y: 264,
        radius: 62,
      });
    }
    this.addStationLabel(480, 608, 'DOWNTOWN STREETS — STREET FIGHTS & ROBBING', '#38d9ff');
  }

  private buildJailRoom(): void {
    const { xs, halfWidth, top, bottom } = JAIL_CELLS;
    xs.forEach((cx, i) => this.addStationLabel(cx, top - 58, `CELL #${i + 1}`, '#cbd5e8'));

    // Iron bars in front of the men in the cells. Not in roomLayer: its children ignore their own depth.
    const bars = (this.cellBars = this.add.graphics().setDepth(bottom));
    xs.forEach((cx) => {
      bars.lineStyle(4, 0x94a3b8, 0.95);
      for (let bx = cx - halfWidth + 12; bx < cx + halfWidth; bx += 23) {
        bars.lineBetween(bx, top, bx, bottom);
      }
      bars.lineStyle(5, 0x475569, 1);
      bars.lineBetween(cx - halfWidth, (top + bottom) / 2, cx + halfWidth, (top + bottom) / 2);
    });

    this.addStationLabel(125, 340, 'WARDEN / BAIL DESK', '#ffd447');
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.interactables = [
      ...(gameState.data.inJail
        ? [
            {
              id: 'cell_bars',
              kind: 'jail_desk' as const,
              label: 'CELL #2 IRON BARS (BREAKOUT / BAIL)',
              sublabel: 'Attempt a Breakout (Cop Wrestlers respond!), Pay Bail, or Check Sentence Timer',
              x: 481,
              y: CELL_STAND_Y,
              radius: 90,
            },
          ]
        : []),
      {
        id: 'jail_desk',
        kind: 'jail_desk',
        label: gameState.data.inJail ? 'WARDEN DESK (LOCKDOWN)' : 'WARDEN / RIOT DESK',
        sublabel: gameState.data.inJail
          ? 'Pay Bail OR attempt Breakout against Cop Wrestlers!'
          : 'Click any cell to Bail Out or start a Jailbreak Riot • Clear Wanted Heat here!',
        x: 210,
        y: 475,
        radius: 85,
      },
      {
        id: 'door_streets',
        kind: 'door',
        label: 'EXIT TO STREETS',
        sublabel: 'Leave County Jail',
        targetRoom: 'streets',
        x: 480,
        y: WORLD_H - 36,
        radius: 72,
      },
    ];
  }

  private buildBankRoom(): void {
    this.addStationLabel(480, 40, 'METRO BANK VAULT (VAULT HEIST BRAWL)', '#ffd447');
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.interactables = [
      {
        id: 'bank_vault',
        kind: 'bank_vault',
        label: 'METRO BANK VAULT',
        sublabel: 'Trigger a high-stakes Vault Heist Brawl ($260+ Cash!)',
        x: 480,
        y: 265,
        radius: 85,
      },
      {
        id: 'door_streets',
        kind: 'door',
        label: 'EXIT TO STREETS',
        sublabel: 'Step back onto Downtown Streets',
        targetRoom: 'streets',
        x: 480,
        y: WORLD_H - 36,
        radius: 72,
      },
    ];
  }

  private buildGroceryRoom(): void {
    this.addStationLabel(480, 36, 'POWER-MART GROCERY — SUPERMARKET AISLE BRAWL', '#ffd447');
    this.addStationLabel(184, 122, 'PRODUCE & FRUIT', '#ffd447');
    this.addStationLabel(480, 92, 'PROTEIN & SHAKES', '#ffd447');
    this.addStationLabel(780, 122, 'SNACKS & DRINKS', '#ffd447');
    this.addStationLabel(105, 346, 'CHECKOUT & ITEMS', '#2ed573');
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.interactables = [
      {
        id: 'grocery_checkout',
        kind: 'grocery_checkout',
        label: 'GROCERY CHECKOUT',
        sublabel: 'Buy Protein Shakes, Electro-Bolts & Supplies!',
        x: 200,
        y: 470,
        radius: 82,
      },
      {
        id: 'door_streets',
        kind: 'door',
        label: 'EXIT TO STREETS',
        sublabel: 'Step back onto Downtown Streets',
        targetRoom: 'streets',
        x: 480,
        y: WORLD_H - 36,
        radius: 72,
      },
    ];
  }

  refreshPlayerSprite(fullHeal = false): void {
    if (!this.player) return;
    const lead = gameState.getLeadWrestler();
    const tpl = WRESTLER_TEMPLATES[lead.id] ?? WRESTLER_TEMPLATES.rocco;
    const hasBelt = gameState.isWrestlerChampion(lead.id);
    ensureWrestlerTexture(this, tpl.spriteKey, gameState.inStableGear(lead.id, tpl.appearance), undefined, true, hasBelt);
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

  clearInfighting(): void {
    if (this.activeInfighting) {
      const { fighterAId, fighterBId } = this.activeInfighting;
      for (const r of this.rovingWrestlers) {
        if (r.wrestlerId === fighterAId || r.wrestlerId === fighterBId) {
          r.hostileTo = null;
        }
      }
      this.activeInfighting = null;
      this.infightingTimer = 16;
      this.game.events.emit('dojo-infighting-cleared');
    }
  }

  private spawnGroundWeapons(): void {
    this.groundWeapons.forEach((gw) => {
      gw.container.destroy();
      gw.label.destroy();
    });
    this.groundWeapons = [];

    const spotsByRoom: Record<OverworldRoomId, Array<{ x: number; y: number }>> = {
      dojo: [
        { x: 255, y: 455 },
        { x: 705, y: 455 },
      ],
      arena: [
        { x: 220, y: 425 },
        { x: 740, y: 425 },
        { x: 310, y: 535 },
      ],
      streets: [
        { x: 165, y: 345 },
        { x: 520, y: 470 },
        { x: 810, y: 355 },
      ],
      jail: [
        { x: 310, y: 490 },
        { x: 720, y: 430 },
      ],
      bank: [
        { x: 230, y: 370 },
        { x: 730, y: 370 },
      ],
      grocery: [
        { x: 330, y: 430 },
        { x: 675, y: 470 },
        { x: 820, y: 330 },
      ],
    };

    // the supermarket's weapons are its food; furniture on its floor made no sense (owner, December 26)
    if (!fightsAllowed(this.currentRoom) || this.currentRoom === 'grocery') return;
    const spots = spotsByRoom[this.currentRoom] ?? spotsByRoom.streets;
    spots.forEach((pt, idx) => {
      const def = GROUND_WEAPONS[(idx + Math.floor(Math.random() * GROUND_WEAPONS.length)) % GROUND_WEAPONS.length];
      const container = this.add.container(pt.x, pt.y).setDepth(pt.y - 2);
      const glow = this.add.ellipse(0, 2, 62, 20, 0xffd447, 0.25).setStrokeStyle(1.5, 0xffd447, 0.85);
      const art = this.add
        .image(0, -4, 'weapons', weaponLook(def.name).cell)
        .setScale(weaponScale(def.name, 112 * this.people))
        .setAngle(-12);
      container.add([glow, art]);

      const label = this.add
        .text(pt.x, pt.y + 26, def.name.toUpperCase(), {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#ffd447',
          backgroundColor: '#0b1230d8',
          padding: { x: 5, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(902)
        .setVisible(false);

      this.groundWeapons.push({
        id: `gw_${idx}_${Date.now()}`,
        weaponId: def.id,
        x: pt.x,
        y: pt.y,
        container,
        label,
      });
    });
  }

  private pickupGroundWeaponEntity(gw: GroundWeaponEntity): void {
    const res = gameState.pickupGroundWeapon(gw.weaponId);
    if (!res.ok || !res.def) return;
    sound.playSfx('sfx_menu_confirm');
    this.showOverworldFloat(gw.x, gw.y - 24, `PICKED UP ${res.def.name.toUpperCase()}!`, '#ffd447');
    gw.container.destroy();
    gw.label.destroy();
    this.groundWeapons = this.groundWeapons.filter((item) => item.id !== gw.id);
    this.game.events.emit('dojo-hud-refresh');
  }

  private showOverworldFloat(x: number, y: number, text: string, color: string): void {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color,
        stroke: '#090b16',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(960);
    this.tweens.add({
      targets: txt,
      y: y - 34,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  /** A speech balloon over somebody on the map. */
  private say(who: Phaser.GameObjects.Sprite, words: string, ms = 1300): void {
    this.balloon?.destroy();
    const cam = this.cameras.main;
    const made = makeBalloon(this, words, cam.zoom, (w, h) => {
      const half = w / 2 / cam.zoom + 4;
      const view = cam.worldView;
      const x = Phaser.Math.Clamp(who.x, view.left + half, Math.max(view.left + half, view.right - half));
      return { x, y: who.y - 104 - h / 2 / cam.zoom, tail: (who.x - x) * cam.zoom };
    }).setDepth(980);
    this.balloon = made;
    this.time.delayedCall(ms, () => {
      if (this.balloon === made) this.balloon = undefined;
      made.destroy();
    });
  }

  /** You lost the brawl: you go down where you stood, he robs you and says so, and then you get up. */
  private knockOutPlayer(by: RovingWrestlerEntity): void {
    const lost = Math.min(gameState.data.cash, BRAWL.robbed);
    gameState.data.cash -= lost;
    this.playerHp = Math.round(this.playerMaxHp * BRAWL.wakeHealth);
    this.playerDownFor = BRAWL.floorSeconds;
    this.moveTarget = null;
    this.targetWrestlerId = null;
    this.player.setFrame(POSE.FLAT);
    by.sprite.setFrame(POSE.TAUNT);
    sound.playSfx('sfx_slam');
    // The fight is over for everybody
    for (const r of this.rovingWrestlers) {
      r.hostileTo = null;
      r.owes = 0;
    }
    const name = WRESTLER_TEMPLATES[by.wrestlerId]?.name ?? 'He';
    this.say(by.sprite, banter('standover'), BRAWL.floorSeconds * 1000);
    if (lost > 0) this.showOverworldFloat(this.player.x, this.player.y - 40 * this.people, `-$${lost}`, '#ff4757');
    this.game.events.emit('dojo-news', `${name} knocked you out${lost > 0 ? ` and took $${lost}` : ''}!`);
    this.game.events.emit('dojo-hud-refresh');
  }

  /**
   * Direct Overworld Combat: Punch (J), Kick (K), or Wield/Swing Weapon (L)!
   */
  performOverworldAttack(mode: 'punch' | 'kick' | 'weapon'): void {
    if (!fightsAllowed(this.currentRoom)) return;
    if (this.modalOpen || gameState.screen !== 'playing' || !this.player || this.playerDownFor > 0) return;
    if (this.playerAttackCooldown > 0) return;

    // If pressing Weapon (L) near a ground weapon while unarmed, pick it up!
    if (mode === 'weapon' && !gameState.getEquippedWeapon()) {
      const nearGw = this.groundWeapons.find(
        (gw) => Phaser.Math.Distance.Between(this.player.x, this.player.y, gw.x, gw.y) <= 85
      );
      if (nearGw) {
        this.pickupGroundWeaponEntity(nearGw);
        return;
      }
      this.showOverworldFloat(this.player.x, this.player.y - 95 * this.people, 'NO WEAPON! PICK ONE UP OR BUY!', '#ff8a47');
      return;
    }

    const equipped = mode === 'weapon' ? gameState.getEquippedWeapon() : null;
    if (mode === 'weapon' && !equipped) return;

    this.playerAttackCooldown = mode === 'kick' ? 0.42 : mode === 'weapon' ? 0.5 : 0.3;
    this.playerSwing = equipped?.def.name ?? null;
    this.playerAttackAnimTimer = equipped ? SWING_SECONDS : 0.22;
    this.player.setFrame(equipped ? POSE.WIND_UP : mode === 'kick' ? POSE.KICK : POSE.STRIKE);

    const dir = this.player.flipX ? -1 : 1;
    const reach = (mode === 'weapon' ? 105 : mode === 'kick' ? 92 : 78) * this.fit;
    const lead = gameState.getLeadWrestler();
    const strength = lead.strike * injuryStrength(lead);

    // Find closest non-jailed, non-KO'd target in range (preferring enemies over allies, but two-way street!)
    let bestTarget: RovingWrestlerEntity | null = null;
    let bestDist = Infinity;
    for (const r of this.rovingWrestlers) {
      if (r.isJailed || r.knockedOut) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
      if (d > reach) continue;
      // Your own men are only hit when nobody else is in reach
      const better = !bestTarget || (bestTarget.isAlly && !r.isAlly) || (Boolean(bestTarget.isAlly) === Boolean(r.isAlly) && d < bestDist);
      if (better) {
        bestTarget = r;
        bestDist = d;
      }
    }

    if (!bestTarget) {
      sound.playSfx('sfx_menu_move');
      this.showOverworldFloat(
        this.player.x + dir * 24,
        this.player.y - 72 * this.people,
        mode === 'weapon' ? `${equipped!.def.name.toUpperCase()} SWING!` : mode === 'kick' ? 'KICK!' : 'PUNCH!',
        '#cbd5e1'
      );
      return;
    }

    let dmg = 18 + Math.round(strength * 0.42);
    let label = 'PUNCH!';
    let color = '#ffd447';
    if (mode === 'kick') {
      dmg = 24 + Math.round(strength * 0.56);
      label = 'KICK!';
      color = '#38d9ff';
    } else if (mode === 'weapon' && equipped) {
      dmg = 28 + equipped.def.brutality * 5 + Math.round(strength * 0.35);
      label = `${equipped.def.name.toUpperCase()}!`;
      color = '#ff4757';
      const used = gameState.consumeWeaponUse(equipped.owned.uid);
      if (used.broken) {
        this.showOverworldFloat(this.player.x, this.player.y - 110, `${equipped.def.name.toUpperCase()} BROKE!`, '#ff8a47');
      }
      this.game.events.emit('dojo-hud-refresh');
    }

    const wasUnprovoked = !bestTarget.hostileTo;
    if (wasUnprovoked) {
      gameState.adjustMorality(mode === 'weapon' ? -6 : -4);
      this.game.events.emit('dojo-hud-refresh');
    }

    if (bestTarget.isAlly) {
      if (wasUnprovoked) bestTarget.owes = BRAWL.stablemateGetsBack;
      gameState.adjustMorality(-8, `Struck your own stablemate ${WRESTLER_TEMPLATES[bestTarget.wrestlerId]?.name ?? ''}!`);
    }

    this.applyOverworldDamageToEntity(bestTarget, dmg, label, color, this.player.x, 'player');

    // Roaming stablemates evaluate their morality before joining an unprovoked attack!
    if (!bestTarget.isAlly && !bestTarget.knockedOut) {
      const leadId = gameState.data.rosterIds[0];
      for (const ally of this.rovingWrestlers) {
        if (ally.isAlly && !ally.knockedOut && !ally.hostileTo) {
          const allyState = gameState.getWrestler(ally.wrestlerId);
          if (wasUnprovoked && allyState) {
            const decision = evaluateNpcDecision(allyState, 'join_unprovoked_attack');
            if (!decision.willing) {
              this.showOverworldFloat(ally.sprite.x, ally.sprite.y - 102, "I WON'T JUMP THEM!", '#38d9ff');
              continue;
            }
          }
          ally.hostileTo = bestTarget.wrestlerId;
          recordOverworldAssist(gameState.data, ally.wrestlerId, leadId, 'Assisted captain in overworld brawl');
        }
      }
      // Two-way street: rival stablemates also rally to defend their attacked teammate!
      if (bestTarget.stableId) {
        for (const rival of this.rovingWrestlers) {
          if (
            !rival.isAlly &&
            !rival.knockedOut &&
            !rival.isJailed &&
            rival.wrestlerId !== bestTarget.wrestlerId &&
            rival.stableId === bestTarget.stableId &&
            !rival.hostileTo
          ) {
            rival.hostileTo = 'player';
            recordOverworldAssist(gameState.data, rival.wrestlerId, bestTarget.wrestlerId, 'Defended rival stablemate');
            this.showOverworldFloat(rival.sprite.x, rival.sprite.y - 102, 'BACK OFF MY CREW!', '#ff6b6b');
          }
        }
      }
    }
  }

  private applyOverworldDamageToEntity(
    target: RovingWrestlerEntity,
    dmg: number,
    label: string,
    color: string,
    attackerX: number,
    attackerId: string
  ): void {
    target.hp = Math.max(0, target.hp - dmg);
    const braced = target.bracedFor > 0;
    if (braced) target.attackCooldown = Math.min(target.attackCooldown, BRAWL.counterSeconds);
    else {
      target.stunTimer = BRAWL.staggerSeconds;
      target.bracedFor = BRAWL.staggerSeconds + BRAWL.bracedSeconds;
    }
    const wasCalm = target.hostileTo !== attackerId;
    target.hostileTo = attackerId;

    // Persist real overworld fight consequences onto authoritative WrestlerState & relationships!
    const targetState = gameState.getWrestler(target.wrestlerId);
    if (targetState) {
      targetState.hp = Math.max(1, target.hp);
    }
    const realAttackerId = attackerId === 'player' ? gameState.data.rosterIds[0] : attackerId;
    if (realAttackerId && realAttackerId !== target.wrestlerId) {
      const blow = recordBlow(gameState.data, realAttackerId, target.wrestlerId, this.currentRoom);
      if (wasCalm && target.hp > 0) this.say(target.sprite, banter(blow.sameStable ? 'stablemate' : 'fightback'));
      if (blow.sameStable) this.showOverworldFloat(target.sprite.x, target.sprite.y - 70 * this.people, 'LOYALTY DOWN', '#ff8a47');
    }

    // Stablemates defend attacked teammates too!
    if (target.isAlly && attackerId !== 'player') {
      for (const ally of this.rovingWrestlers) {
        if (ally.isAlly && ally.wrestlerId !== target.wrestlerId && !ally.knockedOut && !ally.hostileTo) {
          ally.hostileTo = attackerId;
          recordOverworldAssist(gameState.data, ally.wrestlerId, target.wrestlerId, 'Defended teammate in overworld');
        }
      }
    }

    sound.playSfx(dmg >= 35 ? 'sfx_slam' : 'sfx_hit');
    this.cameras.main.shake(dmg >= 35 ? 160 : 90, dmg >= 35 ? 0.01 : 0.005);

    const knockDir = target.sprite.x >= attackerX ? 1 : -1;
    const nextX = Phaser.Math.Clamp(target.sprite.x + knockDir * (braced ? 0 : dmg >= 35 ? 30 : 16) * this.fit, 62, WORLD_W - 62);
    target.sprite.setPosition(nextX, target.sprite.y);
    if (target.swingFor <= 0) target.sprite.setFrame(POSE.HURT);
    target.shadow.setPosition(nextX, solesY(target.sprite, target.sprite.y));
    target.label.setPosition(nextX, target.sprite.y - 124 * this.people);
    target.sprite.setTint(0xff8a8a);
    this.time.delayedCall(110, () => {
      if (target.sprite.active) {
        target.sprite.clearTint();
      }
    });

    this.celebrateEffect(target.sprite.x, target.sprite.y);
    this.showOverworldFloat(target.sprite.x, target.sprite.y - 95 * this.people, `-${dmg} ${label}`, color);
    this.updateEntityHpBar(target);

    if (target.hp <= 0) {
      target.knockedOut = true;
      target.hostileTo = null;
      if (targetState && dmg >= 28 && !targetState.injuries.includes('bruised_ribs')) {
        targetState.injuries.push('bruised_ribs');
      }
      target.sprite.setAlpha(0.65).setFrame(POSE.FLAT);
      target.hpBarBg.setVisible(false);
      target.hpBarFill.setVisible(false);
      sound.playSfx('sfx_bell');

      // Clear any allies targeting this KO'd unit
      for (const other of this.rovingWrestlers) {
        if (other.hostileTo === target.wrestlerId) other.hostileTo = null;
      }

      if (attackerId === 'player' && !target.isAlly) {
        // Player KO'd an NPC in the overworld -> trigger Post-Win Rob/Spare Choice!
        gameState.recordGoalProgress('overworld_ko', 1);
        const robCashMap: Record<OverworldRoomId, number> = {
          dojo: 45,
          arena: 70,
          streets: 60,
          jail: 40,
          bank: 135,
          grocery: 55,
        };
        const riskMap: Record<OverworldRoomId, number> = {
          dojo: 0.28,
          arena: 0.34,
          streets: 0.3,
          jail: 0.5,
          bank: 0.48,
          grocery: 0.32,
        };
        const postData: OverworldPostFightData = {
          wrestlerId: target.wrestlerId,
          stableId: target.stableId,
          roomId: this.currentRoom,
          robCash: robCashMap[this.currentRoom] ?? 55,
          arrestRisk: Math.min(
            0.85,
            Math.max(0.12, (riskMap[this.currentRoom] ?? 0.3) + gameState.data.wantedLevel * 0.05 - gameState.data.ruleBreakerLevel * 0.04)
          ),
        };
        target.recoverIn = 8;
        this.game.events.emit('dojo-post-fight', postData);
      } else {
        target.recoverIn = 6;
      }
    }
  }

  private updateEntityHpBar(r: RovingWrestlerEntity): void {
    const show = !r.isJailed && !r.knockedOut && (r.hp < r.maxHp || Boolean(r.hostileTo));
    r.hpBarBg.setVisible(show).setPosition(r.sprite.x, r.sprite.y - 90 * this.people).setDepth(904);
    const pct = Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
    r.hpBarFill
      .setVisible(show)
      .setPosition(r.sprite.x - 20, r.sprite.y - 90 * this.people)
      .setDisplaySize(Math.max(1, Math.round(40 * pct)), 5)
      .setFillStyle(r.isAlly ? 0x2ed573 : pct < 0.35 ? 0xff4757 : 0xffd447)
      .setDepth(905);
  }

  /**
   * Spawns unique modular wrestlers / fans / inmates + ROAMING STABLEMATES appropriate for the current room!
   */
  rebuildDojoScouts(): void {
    this.rovingWrestlers.forEach((r) => {
      r.sprite.destroy();
      r.shadow.destroy();
      r.label.destroy();
      r.hpBarBg.destroy();
      r.hpBarFill.destroy();
    });
    this.rovingWrestlers = [];
    this.hoveredWrestlerId = null;

    const rankings = gameState.getRankings();
    const usedIds = new Set<string>(gameState.data.rosterIds);
    const entries: Array<{
      wrestlerId: string;
      stableId: string | null;
      isAlly?: boolean;
      isFan?: boolean;
      isJailed?: boolean;
      fixedPos?: { x: number; y: number };
    }> = [];

    // 1. Spawn ROAMING STABLEMATES (active non-captain teammates follow you around every room!)
    const activeAllies = gameState.getActiveRoster().slice(1);
    activeAllies.forEach((ally, aIdx) => {
      const px = this.player?.x ?? 480;
      const py = this.player?.y ?? 460;
      entries.push({
        wrestlerId: ally.id,
        stableId: 'player',
        isAlly: true,
        fixedPos: {
          x: Phaser.Math.Clamp(px + (aIdx % 2 === 0 ? -72 : 72) * (1 + Math.floor(aIdx / 2) * 0.5), 72, WORLD_W - 72),
          y: Phaser.Math.Clamp(py + 20 + aIdx * 10, ROOM_FLOORS[this.currentRoom].minY + 20, WORLD_H - 55),
        },
      });
    });

    if (this.currentRoom === 'dojo') {
      for (const st of gameState.data.rivalStables.slice(0, 3)) {
        const leadId = st.memberIds.find((id) => !usedIds.has(id)) ?? st.memberIds[0];
        if (leadId && WRESTLER_TEMPLATES[leadId]) {
          usedIds.add(leadId);
          entries.push({ wrestlerId: leadId, stableId: st.id });
        }
      }
      for (const scoutId of gameState.data.dojoScoutIds.slice(0, 3)) {
        if (!usedIds.has(scoutId) && WRESTLER_TEMPLATES[scoutId]) {
          usedIds.add(scoutId);
          entries.push({ wrestlerId: scoutId, stableId: null });
        }
      }
    } else if (this.currentRoom === 'arena') {
      for (const e of arenaLineup(gameState.data, usedIds, (id) => gameState.isWrestlerJailed(id))) {
        usedIds.add(e.wrestlerId);
        entries.push(e);
      }
    } else if (this.currentRoom === 'jail') {
      const cellXs = JAIL_CELLS.xs;
      if (gameState.data.inJail && gameState.data.jailSentence) {
        const cmId = gameState.data.jailSentence.cellmateId;
        if (WRESTLER_TEMPLATES[cmId]) {
          usedIds.add(cmId);
          entries.push({
            wrestlerId: cmId,
            stableId: null,
            isJailed: true,
            fixedPos: { x: CELL_PEN.minX + 15, y: CELL_STAND_Y },
          });
        }
        const otherOccupants = [
          ...(gameState.data.jailedRosterIds ?? []),
          ...gameState.data.jailedWrestlerIds,
        ]
          .filter((id) => id !== cmId && !usedIds.has(id))
          .slice(0, 2);
        const sideCells = [cellXs[0], cellXs[2]];
        otherOccupants.forEach((jid, idx) => {
          if (WRESTLER_TEMPLATES[jid]) {
            usedIds.add(jid);
            entries.push({
              wrestlerId: jid,
              stableId: null,
              isJailed: true,
              fixedPos: { x: sideCells[idx], y: CELL_STAND_Y },
            });
          }
        });
      } else {
        const cellOccupants = [
          ...(gameState.data.jailedRosterIds ?? []),
          ...gameState.data.jailedWrestlerIds,
        ].slice(0, 3);
        cellOccupants.forEach((jid, idx) => {
          if (WRESTLER_TEMPLATES[jid]) {
            usedIds.add(jid);
            entries.push({
              wrestlerId: jid,
              stableId: null,
              isJailed: true,
              fixedPos: { x: cellXs[idx], y: CELL_STAND_Y },
            });
          }
        });
      }
      const extra = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id)).slice(18, 20);
      extra.forEach((w) => entries.push({ wrestlerId: w.id, stableId: null }));
    } else if (this.currentRoom === 'streets') {
      const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
      pool.slice(8, 13).forEach((w, idx) => {
        entries.push({ wrestlerId: w.id, stableId: null, isFan: idx < 3 });
      });
    } else if (this.currentRoom === 'bank') {
      const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
      pool.slice(24, 28).forEach((w) => {
        entries.push({ wrestlerId: w.id, stableId: null });
      });
    } else if (this.currentRoom === 'grocery') {
      const pool = ALL_WRESTLER_LIST.filter((w) => !usedIds.has(w.id));
      pool.slice(34, 39).forEach((w) => {
        entries.push({ wrestlerId: w.id, stableId: null });
      });
    }

    const spawnSpots = [
      { x: 220, y: 410 },
      { x: 740, y: 410 },
      { x: 480, y: 465 },
      { x: 205, y: 530 },
      { x: 755, y: 530 },
      { x: 350, y: 545 },
    ];
    entries.forEach((entry, idx) => {
      const tpl = WRESTLER_TEMPLATES[entry.wrestlerId];
      if (!tpl) return;
      const hasBelt = gameState.isWrestlerChampion(entry.wrestlerId);
      // A heckling fan is dressed off the street, not in trunks
      const civvies = entry.isFan || this.currentRoom === 'bank' || this.currentRoom === 'grocery';
      const offDuty = civvies && !entry.isAlly;
      const spriteKey = offDuty ? `${tpl.spriteKey}_fan` : tpl.spriteKey;
      ensureWrestlerTexture(
        this,
        spriteKey,
        offDuty ? dressedAsFan(tpl.appearance) : gameState.inStableGear(tpl.id, tpl.appearance),
        undefined,
        true,
        hasBelt
      );

      const pos = entry.fixedPos ?? spawnSpots[idx % spawnSpots.length];
      const baseScale =
        Phaser.Math.Clamp(0.82 * (tpl.heightScale ?? 1.0), 0.7, 1.02) * WRESTLER_SPRITE_UNIT * this.people;

      const shadow = addShadow(this, pos.x, pos.y).setDisplaySize(56 * this.people, 17 * this.people).setDepth(pos.y - 1);
      const sprite = this.add
        .sprite(pos.x, pos.y, spriteKey, 0)
        .setOrigin(0.5, 1)
        .setScale(baseScale)
        .setDepth(entry.isJailed ? 210 : pos.y);
      shadow.setY(solesY(sprite, pos.y));
      sprite.setInteractive({ useHandCursor: true });
      sprite.setFlipX(pos.x >= WORLD_W / 2);

      sprite.on('pointerover', () => {
        this.hoveredWrestlerId = entry.wrestlerId;
        this.updateNameplateVisibility();
      });
      sprite.on('pointerout', () => {
        if (this.hoveredWrestlerId === entry.wrestlerId) {
          this.hoveredWrestlerId = null;
          this.updateNameplateVisibility();
        }
      });

      const st = entry.stableId && !entry.isAlly
        ? gameState.data.rivalStables.find((s) => s.id === entry.stableId)
        : null;
      const rank = st ? rankings.find((x) => x.id === st.id)?.rank ?? 1 : 0;

      let labelText = `${tpl.name.toUpperCase()}\nFREE AGENT`;
      let bgCol = '#132a6be8';
      if (entry.isAlly) {
        labelText = `★ ${tpl.name.toUpperCase()}\nSTABLEMATE`;
        bgCol = '#0f5132e8';
      } else if (entry.isJailed) {
        const isLockedAlly = gameState.isWrestlerJailed(entry.wrestlerId);
        labelText = isLockedAlly
          ? `★ ${tpl.name.toUpperCase()} ★\nSTABLEMATE! BAIL OR RIOT`
          : `${tpl.name.toUpperCase()}\nINMATE • BAIL OR RIOT`;
        bgCol = isLockedAlly ? '#b91c1ce8' : '#7c2d12e8';
      } else if (entry.isFan) {
        labelText = `${civilianName(tpl.id).toUpperCase()}\nLOUDMOUTH FAN`;
        bgCol = '#b45309e8';
      } else if (st) {
        labelText = `${tpl.name.toUpperCase()}\nRK ${rank} ${st.name}${hasBelt ? ' ★CHAMP' : ''}`;
        bgCol = '#8b1620e8';
      } else if (this.currentRoom === 'bank') {
        labelText = `${civilianName(tpl.id).toUpperCase()}\nBANK PATRON`;
        bgCol = '#1e3a5fe8';
      } else if (this.currentRoom === 'grocery') {
        labelText = `${civilianName(tpl.id).toUpperCase()}\nSHOPPER`;
        bgCol = '#14532de8';
      }

      const label = this.add
        .text(pos.x, pos.y - 124 * this.people, labelText, {
          fontFamily: 'ChakraPetch, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          align: 'center',
          color: '#ffffff',
          backgroundColor: bgCol,
          padding: { x: 7, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(905)
        .setVisible(Boolean(entry.isJailed || entry.isAlly));

      const hpBarBg = this.add.rectangle(pos.x, pos.y - 90 * this.people, 42, 7, 0x090b16, 0.85).setVisible(false).setDepth(904);
      const hpBarFill = this.add.rectangle(pos.x - 20, pos.y - 90 * this.people, 40, 5, 0xffd447, 1).setOrigin(0, 0.5).setVisible(false).setDepth(905);

      const savedAlly = entry.isAlly ? gameState.getWrestler(entry.wrestlerId) : undefined;
      const maxHp = savedAlly ? savedAlly.maxHp : Math.round(tpl.baseStats.maxHp * 0.72);
      const wp = this.pickRovingWaypoint();
      this.rovingWrestlers.push({
        wrestlerId: entry.wrestlerId,
        stableId: entry.stableId,
        isAlly: entry.isAlly,
        isFan: entry.isFan,
        isJailed: entry.isJailed,
        sprite,
        shadow,
        label,
        hpBarBg,
        hpBarFill,
        baseScale,
        hp: maxHp,
        maxHp,
        hostileTo: null,
        recoverIn: 0,
        heldWeaponId: gameState.getWrestler(entry.wrestlerId)?.equippedWeaponId ?? null,
        attackCooldown: 0.4,
        stunTimer: 0,
        bracedFor: 0,
        swingFor: 0,
        owes: 0,
        knockedOut: false,
        targetX: entry.fixedPos ? pos.x : wp.x,
        targetY: entry.fixedPos ? pos.y : wp.y,
        speed: entry.isJailed ? 0 : entry.isAlly ? 165 : 68 + (idx % 3) * 12,
        pauseTimer: 0.3 + idx * 0.35,
        walkPhase: idx * 1.1,
      });
    });

    this.refreshNpcBadges();
  }

  private updateNameplateVisibility(): void {
    const away = (r: RovingWrestlerEntity) =>
      this.player ? Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y) : Infinity;
    const standing = this.rovingWrestlers.filter((r) => !r.knockedOut);
    const nearest = standing.filter((r) => away(r) < NAME_TAG_RANGE).sort((a, b) => away(a) - away(b))[0];
    for (const r of this.rovingWrestlers) {
      const shown = r === nearest || r.hostileTo || r.wrestlerId === this.hoveredWrestlerId;
      r.label.setVisible(!r.knockedOut && Boolean(shown));
    }

    for (const gw of this.groundWeapons) {
      const dist = this.player
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, gw.x, gw.y)
        : 999;
      gw.label.setVisible(dist < 110);
    }
  }

  private pickRovingWaypoint(): { x: number; y: number } {
    const minY = Math.max(340, ROOM_FLOORS[this.currentRoom].minY + 15);
    const maxY = WORLD_H - 60;
    return {
      x: 86 + Math.random() * (WORLD_W - 172),
      y: minY + Math.random() * (maxY - minY),
    };
  }

  refreshRovingLabels(): void {
    const rankings = gameState.getRankings();
    for (const r of this.rovingWrestlers) {
      if (r.isJailed || r.isFan || r.isAlly) continue;
      const tpl = WRESTLER_TEMPLATES[r.wrestlerId];
      if (!tpl) continue;
      const st = r.stableId ? gameState.data.rivalStables.find((s) => s.id === r.stableId) : null;
      if (st) {
        const rank = rankings.find((x) => x.id === st.id)?.rank ?? 1;
        const beltTag = st.titlesHeld.length > 0 ? ' ★CHAMP' : '';
        r.label.setText(`${tpl.name.toUpperCase()}\nRK ${rank} ${st.name}${beltTag}`);
      }
    }
  }

  private addStationLabel(x: number, y: number, text: string, color: string): Phaser.GameObjects.Text {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color,
        backgroundColor: '#0b1230e8',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(900);
    this.roomLayer.add(t);
    this.signs.push({ text: t, words: text, x });
    return t;
  }

  /** A sign whose place is off the side of the screen waits at that edge with an arrow. */
  private keepSignsInView(): void {
    const { left, right } = this.cameras.main.worldView;
    for (const { text, words, x } of this.signs) {
      if (!text.active) continue;
      const side = x < left ? -1 : x > right ? 1 : 0;
      text.setText(side < 0 ? `◀ ${words}` : side > 0 ? `${words} ▶` : words);
      const half = text.width / 2 + SIGN_MARGIN;
      text.setX(Phaser.Math.Clamp(x, Math.min(left + half, right - half), Math.max(left + half, right - half)));
    }
  }

  refreshNpcBadges(): void {
    if (this.beltSprite) {
      this.beltSprite.setVisible(gameState.data.champion);
    }
    this.refreshRovingLabels();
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
            const wp = this.pickRovingWaypoint();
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

  /** Nearest man the player could speak to, including one he has just been fighting. */
  private findTalkTarget(): RovingWrestlerEntity | null {
    let nearest: RovingWrestlerEntity | null = null;
    let nearestDist = 96;
    for (const r of this.rovingWrestlers) {
      if (r.isAlly || r.knockedOut || (r.hostileTo && r.hostileTo !== 'player')) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
      if (d < nearestDist) {
        nearest = r;
        nearestDist = d;
      }
    }
    return nearest;
  }

  private setTalkTarget(r: RovingWrestlerEntity | null): void {
    const id = r?.wrestlerId ?? null;
    if (id === this.talkTargetId) return;
    this.talkTargetId = id;
    this.game.events.emit(
      'dojo-talk-target',
      r ? { id: r.wrestlerId, name: WRESTLER_TEMPLATES[r.wrestlerId]?.name ?? 'Him' } : null
    );
  }

  talkToNearest(): void {
    const r = this.findTalkTarget();
    if (r) this.talkTo(r);
  }

  /** Talking ends the brawl, though the conversation itself can still lead to a match. */
  private talkTo(r: RovingWrestlerEntity): void {
    if (r.hostileTo === 'player') {
      r.hostileTo = null;
      for (const other of this.rovingWrestlers) {
        if (other.hostileTo === r.wrestlerId) other.hostileTo = null;
      }
    }
    this.triggerWrestlerAltercation(r);
  }

  /** The room always fills the screen, and the camera follows him to whatever is out of view. */
  /** How big people are drawn in this room. */
  private get people(): number {
    return roomPeople(this.currentRoom);
  }

  /** What distances between men are multiplied by here: smaller men stand closer to hit each other. */
  private get fit(): number {
    return this.people / ROOM_PEOPLE;
  }

  /** What walking speed is multiplied by here, so smaller men do not race across the room. */
  private get pace(): number {
    return Math.sqrt(this.fit);
  }

  private startNpcSwing(r: RovingWrestlerEntity, name: string | null): void {
    this.npcWeapon(r).swinging = name;
  }

  private npcWeapon(r: RovingWrestlerEntity): { art: MapWeapon; swinging: string | null } {
    let held = this.npcWeapons.get(r);
    if (!held) {
      held = { art: new MapWeapon(this), swinging: null };
      this.npcWeapons.set(r, held);
    }
    return held;
  }

  private buildOf(wrestlerId: string): BodyBuild {
    return (WRESTLER_TEMPLATES[wrestlerId] ?? WRESTLER_TEMPLATES.rocco).appearance.build;
  }

  /** Puts every carried weapon in its owner's hand, and plays any swing that is under way. */
  private syncWeapons(): void {
    if (!this.player?.active) return;
    this.mapManager ??= new MapManager(this);
    // he does not follow a man into a cell
    this.mapManager.update(this.player, gameState.data.inJail ? null : gameState.data.activeManagerId, this.game.loop.delta);
    if (this.playerAttackAnimTimer <= 0) this.playerSwing = null;
    else if (this.playerSwing) this.player.setFrame(swingFrame(this.playerAttackAnimTimer));
    this.playerWeapon ??= new MapWeapon(this);
    const lead = gameState.getLeadWrestler().id;
    this.playerWeapon.update(this.player, this.buildOf(lead), this.playerSwing ?? gameState.getEquippedWeapon()?.def.name ?? null);

    for (const [r, held] of this.npcWeapons) {
      if (this.rovingWrestlers.includes(r)) continue;
      held.art.destroy();
      this.npcWeapons.delete(r);
    }
    for (const r of this.rovingWrestlers) {
      const held = this.npcWeapon(r);
      if (r.swingFor <= 0 || r.knockedOut) held.swinging = null;
      else if (held.swinging) r.sprite.setFrame(swingFrame(r.swingFor));
      const carried = r.heldWeaponId ? (WEAPON_CATALOG[r.heldWeaponId]?.name ?? null) : null;
      held.art.update(r.sprite, this.buildOf(r.wrestlerId), r.isJailed ? null : (held.swinging ?? carried));
    }
  }

  private updateCameraLayout(): void {
    const cam = this.cameras.main;
    if (!cam) return;
    cam.setZoom(Math.max(this.scale.width / WORLD_W, this.scale.height / WORLD_H));
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.player, false, 0.18, 0.18, 0, 30);
  }

  getPlayerPosition(): { x: number; y: number } {
    return { x: Math.round(this.player?.x ?? 480), y: Math.round(this.player?.y ?? 420) };
  }

  getNearestInteractable(): DojoInteractable | null {
    return this.nearestTarget;
  }

  triggerNearestInteract(): void {
    if (this.nearestTarget && !this.modalOpen) {
      this.triggerInteract(this.nearestTarget);
    }
  }

  private triggerInteract(item: DojoInteractable): void {
    sound.playSfx('sfx_menu_confirm');
    this.moveTarget = null;
    this.targetWrestlerId = null;
    if (item.kind === 'door' && item.targetRoom) {
      this.switchRoom(item.targetRoom);
      return;
    }
    this.game.events.emit('dojo-interact', item);
  }

  private triggerWrestlerAltercation(r: RovingWrestlerEntity): void {
    if (this.modalOpen || gameState.screen !== 'playing') return;
    this.encounterCooldown = 5.0;
    this.moveTarget = null;
    this.targetWrestlerId = null;
    r.sprite.setFlipX(this.player.x < r.sprite.x);
    sound.playSfx('sfx_bell');
    if (gameState.data.inJail && gameState.data.jailSentence?.cellmateId === r.wrestlerId) {
      this.game.events.emit('dojo-jail-cellmate');
      return;
    }
    const altercation = gameState.buildRoomEncounter(r.wrestlerId, r.stableId, this.currentRoom, {
      isFan: r.isFan,
      isJailed: r.isJailed,
    });
    this.game.events.emit('dojo-wrestler-altercation', altercation);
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

  private maybeTriggerTwoWayBrawl(): void {
    if (this.activeInfighting || !fightsAllowed(this.currentRoom)) return;
    const allies = this.rovingWrestlers.filter((r) => r.isAlly && !r.knockedOut && !r.hostileTo);
    const npcs = this.rovingWrestlers.filter((r) => !r.isAlly && !r.isJailed && !r.knockedOut && !r.hostileTo);

    // 1. Stable Infighting driven by deteriorated pairwise relationships or low loyalty!
    if (allies.length >= 2) {
      let pair: [RovingWrestlerEntity, RovingWrestlerEntity] | null = null;
      for (let i = 0; i < allies.length && !pair; i++) {
        for (let j = i + 1; j < allies.length; j++) {
          const rel = getRelationshipReadonly(gameState.data, allies[i].wrestlerId, allies[j].wrestlerId);
          if ((rel && (rel.affinity < -5 || rel.grudgeLevel >= 20)) || Math.random() < 0.35) {
            pair = [allies[i], allies[j]];
            break;
          }
        }
      }
      if (pair) {
        const [a, b] = pair;
        a.hostileTo = b.wrestlerId;
        b.hostileTo = a.wrestlerId;
        this.activeInfighting = {
          fighterAId: a.wrestlerId,
          fighterBId: b.wrestlerId,
          isStableInfighting: true,
        };
        this.showOverworldFloat(a.sprite.x, a.sprite.y - 115, 'INFIGHTING!!', '#ff4757');
        this.game.events.emit('dojo-news', `STABLE INFIGHTING! ${WRESTLER_TEMPLATES[a.wrestlerId]?.name} & ${WRESTLER_TEMPLATES[b.wrestlerId]?.name} are brawling! Intervene!`);
        this.game.events.emit('dojo-hud-refresh');
        return;
      }
    }

    // 2. Two-way NPC vs NPC spontaneous brawl!
    if (npcs.length >= 2) {
      const a = npcs[Math.floor(Math.random() * npcs.length)];
      const others = npcs.filter((x) => x.wrestlerId !== a.wrestlerId);
      const b = others[Math.floor(Math.random() * others.length)];
      if (a && b) {
        a.hostileTo = b.wrestlerId;
        b.hostileTo = a.wrestlerId;
        this.showOverworldFloat(a.sprite.x, a.sprite.y - 110, 'OVERWORLD BRAWL!', '#ff8a47');
      }
    }
  }

  /** Everybody standing about the room breathes. */
  private breatheAll(now: number): void {
    this.children.list.forEach((o, i) => {
      if (o instanceof Phaser.GameObjects.Sprite) breathe(o, now, i * 0.7);
    });
  }

  update(_time: number, delta: number): void {
    if (!this.player) return;
    this.keepSignsInView();
    if (gameState.screen !== 'playing' || this.modalOpen) {
      return;
    }

    const dt = Math.min(delta, 50) / 1000;
    const released = gameState.tickJailSentence(dt);
    if (released) {
      this.releaseFromCell();
      this.game.events.emit('dojo-hud-refresh');
    } else if (gameState.data.inJail) {
      this.jailHudTick += dt;
      if (this.jailHudTick >= 1.0) {
        this.jailHudTick = 0;
        this.game.events.emit('dojo-hud-refresh');
      }
    } else if (gameState.data.pendingDoubleCrossId && gameState.canTriggerPendingDoubleCross()) {
      this.game.events.emit('dojo-hud-refresh');
    }
    if (this.encounterCooldown > 0) {
      this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    }
    if (this.playerAttackCooldown > 0) {
      this.playerAttackCooldown = Math.max(0, this.playerAttackCooldown - dt);
    }
    if (this.playerAttackAnimTimer > 0) {
      this.playerAttackAnimTimer = Math.max(0, this.playerAttackAnimTimer - dt);
    }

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

    // Direct Overworld Combat Hotkeys (J=Punch, K=Kick, L=Weapon)
    if (this.wasd?.j && Phaser.Input.Keyboard.JustDown(this.wasd.j)) {
      this.performOverworldAttack('punch');
    } else if (this.wasd?.k && Phaser.Input.Keyboard.JustDown(this.wasd.k)) {
      this.performOverworldAttack('kick');
    } else if (this.wasd?.l && Phaser.Input.Keyboard.JustDown(this.wasd.l)) {
      this.performOverworldAttack('weapon');
    }

    // Periodic overworld rival clashes & two-way brawls / infighting
    this.overworldFluxTimer += dt;
    if (this.overworldFluxTimer >= 14) {
      this.overworldFluxTimer = 0;
      const headline = gameState.simulateOverworldRivalClash();
      this.refreshRovingLabels();
      if (headline) {
        this.game.events.emit('dojo-news', headline);
      }
    }

    this.infightingTimer -= dt;
    if (this.infightingTimer <= 0) {
      this.infightingTimer = 15 + Math.random() * 8;
      this.maybeTriggerTwoWayBrawl();
    }

    // Update roving wrestlers (Allies follow & help fight; Hostiles chase & attack; Neutrals roam!)
    const champAggro = gameState.data.champion && gameState.data.protectionMatches <= 0;
    const speedMult = champAggro ? 1.15 : 1.0;
    const collideDist = (gameState.data.protectionMatches > 0 ? 34 : champAggro ? 44 : 38) * this.fit;

    for (let idx = 0; idx < this.rovingWrestlers.length; idx++) {
      const r = this.rovingWrestlers[idx];
      if (r.knockedOut) {
        r.recoverIn -= dt;
        if (r.recoverIn <= 0) {
          r.knockedOut = false;
          r.hostileTo = null;
          r.hp = Math.round(r.maxHp * 0.6);
          r.sprite.setAlpha(1).setFrame(0);
          this.showOverworldFloat(r.sprite.x, r.sprite.y - 98 * this.people, 'BACK ON HIS FEET', '#cbd5e1');
        }
        continue;
      }

      if (r.isJailed) {
        const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y + 42);
        if (this.targetWrestlerId === r.wrestlerId && pDist < 70) {
          this.triggerWrestlerAltercation(r);
          return;
        }
        continue;
      }

      if (r.attackCooldown > 0) r.attackCooldown = Math.max(0, r.attackCooldown - dt);
      r.bracedFor = Math.max(0, r.bracedFor - dt);
      r.swingFor = Math.max(0, r.swingFor - dt);
      if (r.stunTimer > 0) {
        r.stunTimer = Math.max(0, r.stunTimer - dt);
        this.updateEntityHpBar(r);
        continue;
      }

      // Pick up nearby ground weapon if unarmed and ally or hostile!
      if (!r.heldWeaponId && (r.isAlly || r.hostileTo) && this.groundWeapons.length > 0) {
        const nearGw = this.groundWeapons.find(
          (gw) => Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, gw.x, gw.y) <= 46
        );
        if (nearGw) {
          r.heldWeaponId = nearGw.weaponId;
          gameState.setWrestlerEquippedWeapon(r.wrestlerId, nearGw.weaponId);
          const def = WEAPON_CATALOG[nearGw.weaponId];
          this.showOverworldFloat(r.sprite.x, r.sprite.y - 98 * this.people, `GRABBED ${def?.name.toUpperCase() ?? 'WEAPON'}!`, '#ffd447');
          nearGw.container.destroy();
          nearGw.label.destroy();
          this.groundWeapons = this.groundWeapons.filter((item) => item.id !== nearGw.id);
        }
      }

      // Determine movement target:
      let desiredX = r.targetX;
      let desiredY = r.targetY;
      let moveSpeed = r.speed * speedMult;
      let combatTargetEntity: RovingWrestlerEntity | null = null;
      let combatTargetIsPlayer = false;

      if (r.hostileTo === 'player') {
        desiredX = this.player.x;
        desiredY = this.player.y;
        moveSpeed = Math.max(115, r.speed * 1.45);
        combatTargetIsPlayer = true;
      } else if (r.hostileTo) {
        const foe = this.rovingWrestlers.find((u) => u.wrestlerId === r.hostileTo && !u.knockedOut);
        if (foe) {
          desiredX = foe.sprite.x;
          desiredY = foe.sprite.y;
          moveSpeed = Math.max(115, r.speed * 1.35);
          combatTargetEntity = foe;
        } else {
          r.hostileTo = null;
        }
      } else if (r.isAlly) {
        // Check if anyone is attacking the player -> rush to defend!
        const attacker = this.rovingWrestlers.find((u) => !u.isAlly && !u.knockedOut && u.hostileTo === 'player');
        if (attacker) {
          r.hostileTo = attacker.wrestlerId;
          desiredX = attacker.sprite.x;
          desiredY = attacker.sprite.y;
          combatTargetEntity = attacker;
        } else {
          // Follow player in loose formation!
          const angleOffset = (idx * 2.1) + 2.2;
          desiredX = Phaser.Math.Clamp(this.player.x + Math.cos(angleOffset) * 74 * this.fit, 64, WORLD_W - 64);
          desiredY = Phaser.Math.Clamp(this.player.y + Math.sin(angleOffset) * 44 * this.fit, 240, WORLD_H - 48);
          moveSpeed = 175;
        }
      }

      // Real-time melee exchange if in combat range
      if (combatTargetIsPlayer) {
        const dPlayer = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, this.player.x, this.player.y);
        if (dPlayer <= 66 * this.fit && r.attackCooldown <= 0) {
          r.attackCooldown = 1.15;
          const wpn = r.heldWeaponId ? WEAPON_CATALOG[r.heldWeaponId] : null;
          r.swingFor = wpn ? SWING_SECONDS : BRAWL.swingSeconds;
          this.startNpcSwing(r, wpn?.name ?? null);
          r.sprite.setFrame(wpn ? POSE.WIND_UP : POSE.STRIKE).setFlipX(this.player.x < r.sprite.x);
          const hitter = gameState.getWrestler(r.wrestlerId);
          const dmg = npcBlowDamage(hitter ? hitter.strike * injuryStrength(hitter) : 20, wpn?.brutality);
          if (this.playerAttackAnimTimer <= 0) {
            this.playerAttackAnimTimer = BRAWL.swingSeconds;
            this.playerSwing = null;
            this.player.setFrame(POSE.HURT);
          }
          if (wpn) {
            r.heldWeaponId = null;
            gameState.setWrestlerEquippedWeapon(r.wrestlerId, null);
          }
          this.playerHp = Math.max(0, this.playerHp - dmg);
          sound.playSfx('sfx_hit');
          this.cameras.main.shake(100, 0.007);
          this.showOverworldFloat(this.player.x, this.player.y - 95 * this.people, `-${dmg}${wpn ? ` ${wpn.name.toUpperCase()}!` : '!'}`, '#ff4757');
          this.game.events.emit('dojo-hud-refresh');

          // Allies jump in to protect the player!
          for (const ally of this.rovingWrestlers) {
            if (!r.isAlly && ally.isAlly && !ally.knockedOut && !ally.hostileTo) {
              ally.hostileTo = r.wrestlerId;
            }
          }

          if (this.playerHp <= 0) {
            this.knockOutPlayer(r);
            return;
          }
          if (r.isAlly && --r.owes <= 0) {
            r.owes = 0;
            r.hostileTo = null;
            this.say(r.sprite, banter('even'));
          }
        }
      } else if (combatTargetEntity) {
        const dFoe = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, combatTargetEntity.sprite.x, combatTargetEntity.sprite.y);
        if (dFoe <= 64 && r.attackCooldown <= 0) {
          r.attackCooldown = 1.05;
          const swung = r.heldWeaponId ? (WEAPON_CATALOG[r.heldWeaponId]?.name ?? null) : null;
          r.swingFor = swung ? SWING_SECONDS : BRAWL.swingSeconds;
          this.startNpcSwing(r, swung);
          r.sprite.setFrame(swung ? POSE.WIND_UP : POSE.STRIKE).setFlipX(combatTargetEntity.sprite.x < r.sprite.x);
          const wpn = r.heldWeaponId ? WEAPON_CATALOG[r.heldWeaponId] : null;
          const dmg = wpn ? 22 + wpn.brutality * 3 : r.isAlly ? 16 : 12;
          if (wpn) {
            r.heldWeaponId = null;
            gameState.setWrestlerEquippedWeapon(r.wrestlerId, null);
          }
          this.applyOverworldDamageToEntity(
            combatTargetEntity,
            dmg,
            wpn ? wpn.name.toUpperCase() : r.isAlly ? 'ALLY HIT!' : 'BRAWL!',
            r.isAlly ? '#2ed573' : '#ff8a47',
            r.sprite.x,
            r.wrestlerId
          );
        }
      }

      // Move entity
      const dx = desiredX - r.sprite.x;
      const dy = desiredY - r.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (!r.isAlly && !r.hostileTo && r.pauseTimer > 0) {
        r.pauseTimer -= dt;
        r.sprite.setFrame(0);
      } else if (r.swingFor > 0) {
        // Hold the punch long enough to see it
      } else if (dist > (r.isAlly && !r.hostileTo ? 22 * this.fit : r.hostileTo ? 54 * this.fit : 10)) {
        const nx = dx / dist;
        const ny = dy / dist;
        const minY = this.currentRoom === 'streets' ? 240 : 260;
        const nextX = Phaser.Math.Clamp(r.sprite.x + nx * moveSpeed * this.pace * dt, 62, WORLD_W - 62);
        const nextY = Phaser.Math.Clamp(r.sprite.y + ny * moveSpeed * this.pace * dt, minY, WORLD_H - 48);
        r.sprite.setPosition(nextX, nextY);
        r.shadow.setPosition(nextX, solesY(r.sprite, nextY));
        r.label.setPosition(nextX, nextY - 124 * this.people);
        r.sprite.setDepth(nextY);
        r.shadow.setDepth(nextY - 1);

        if (nx < -0.06) r.sprite.setFlipX(true);
        else if (nx > 0.06) r.sprite.setFlipX(false);

        r.walkPhase += dt * 7.5;
        r.sprite.setFrame(walkFrame(r.walkPhase));
      } else {
        if (!r.isAlly && !r.hostileTo) {
          const next = this.pickRovingWaypoint();
          r.targetX = next.x;
          r.targetY = next.y;
          r.pauseTimer = 0.6 + Math.random() * 1.2;
        }
        r.sprite.setFrame(0);
      }

      this.updateEntityHpBar(r);

      if (this.targetWrestlerId === r.wrestlerId && !r.isAlly) {
        this.moveTarget = { x: r.sprite.x, y: r.sprite.y };
      }

      if (!r.isAlly && (!r.hostileTo || r.hostileTo === 'player')) {
        const pDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, r.sprite.x, r.sprite.y);
        // Only open altercation modal when the player explicitly clicked/targeted this NPC (never force-interrupt menus or standing players!)
        if (this.targetWrestlerId === r.wrestlerId && pDist < 78) {
          this.talkTo(r);
          return;
        }
      }
    }

    this.updateNameplateVisibility();

    // Auto-pickup ground weapon if player clicked to walk to one
    for (const gw of this.groundWeapons) {
      if (
        this.moveTarget &&
        Phaser.Math.Distance.Between(this.moveTarget.x, this.moveTarget.y, gw.x, gw.y) < 16 &&
        Phaser.Math.Distance.Between(this.player.x, this.player.y, gw.x, gw.y) <= 44
      ) {
        this.moveTarget = null;
        this.pickupGroundWeaponEntity(gw);
        break;
      }
    }

    // Player movement
    let vx = this.virtualMoveX;
    let vy = this.virtualMoveY;

    if (this.cursors?.left.isDown || this.wasd?.left.isDown) vx -= 1;
    if (this.cursors?.right.isDown || this.wasd?.right.isDown) vx += 1;
    if (this.cursors?.up.isDown || this.wasd?.up.isDown) vy -= 1;
    if (this.cursors?.down.isDown || this.wasd?.down.isDown) vy += 1;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[0];
    if (pad) {
      if (Math.abs(pad.axes[0] ?? 0) > 0.25) vx = pad.axes[0];
      if (Math.abs(pad.axes[1] ?? 0) > 0.25) vy = pad.axes[1];
      if (pad.buttons[0]?.pressed && this.nearestTarget) {
        this.triggerInteract(this.nearestTarget);
      }
    }

    if (vx !== 0 || vy !== 0) {
      this.moveTarget = null;
      this.targetWrestlerId = null;
    } else if (this.moveTarget) {
      const dx = this.moveTarget.x - this.player.x;
      const dy = this.moveTarget.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 8) {
        vx = dx / dist;
        vy = dy / dist;
      } else {
        this.moveTarget = null;
      }
    }

    const speed = 265 * this.pace;
    if (vx !== 0 || vy !== 0) {
      // A gentle push on the stick walks slowly; diagonals are no faster than straight lines
      const len = Math.max(1, Math.hypot(vx, vy));
      const nx = vx / len;
      const ny = vy / len;
      const trappedInCell = this.currentRoom === 'jail' && gameState.data.inJail;
      const minX = trappedInCell ? CELL_PEN.minX : 52;
      const maxX = trappedInCell ? CELL_PEN.maxX : WORLD_W - 52;
      const minY = trappedInCell ? CELL_PEN.minY : ROOM_FLOORS[this.currentRoom].minY;
      const maxY = trappedInCell ? CELL_PEN.maxY : WORLD_H - 36;
      let nextX = Phaser.Math.Clamp(this.player.x + nx * speed * dt, minX, maxX);
      let nextY = Phaser.Math.Clamp(this.player.y + ny * speed * dt, minY, maxY);

      // Slide along furniture instead of sticking to it
      const solid = (x: number, y: number) => isSolid(this.currentRoom, x, y);
      if (solid(nextX, nextY) && !solid(this.player.x, this.player.y)) {
        if (!solid(nextX, this.player.y)) nextY = this.player.y;
        else if (!solid(this.player.x, nextY)) nextX = this.player.x;
        else {
          nextX = this.player.x;
          nextY = this.player.y;
        }
      }

      this.player.setPosition(nextX, nextY);
      this.playerShadow.setPosition(nextX, solesY(this.player, nextY));
      this.player.setDepth(nextY);
      this.playerShadow.setDepth(nextY - 1);

      if (nx < -0.06) this.player.setFlipX(true);
      else if (nx > 0.06) this.player.setFlipX(false);

      if (this.playerAttackAnimTimer <= 0) {
        this.walkTimer += dt * 9;
        this.player.setFrame(walkFrame(this.walkTimer));
      }
      gameState.data.playerPos = { x: Math.round(nextX), y: Math.round(nextY) };
    } else if (this.playerAttackAnimTimer <= 0) {
      this.player.setFrame(0);
    }

    // Find nearest interactable station
    let best: DojoInteractable | null = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }

    if (best !== this.nearestTarget) {
      this.nearestTarget = best;
      this.game.events.emit('dojo-proximity', best);
    }

    this.setTalkTarget(best ? null : this.findTalkTarget());
    this.playerName.setPosition(this.player.x, this.player.y + 4);

    // Walking into a doorway takes you through it
    if (best?.kind === 'door' && bestDist <= DOORWAY && (vx !== 0 || vy !== 0)) {
      this.triggerInteract(best);
      return;
    }

    if (best && best.kind !== 'door' && best.id !== 'cell_bars') {
      this.highlightRing.setPosition(best.x, best.y + 8).setVisible(true);
    } else {
      this.highlightRing.setVisible(false);
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.wasd.z) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.enter) ||
      Phaser.Input.Keyboard.JustDown(this.wasd.space)
    ) {
      // Check ground weapon pickup first if standing right on top of one
      const nearGw = this.groundWeapons.find(
        (gw) => Phaser.Math.Distance.Between(this.player.x, this.player.y, gw.x, gw.y) <= 58
      );
      if (nearGw) {
        this.pickupGroundWeaponEntity(nearGw);
      } else if (best) {
        this.triggerInteract(best);
      } else {
        this.talkToNearest();
      }
    }
  }
}
