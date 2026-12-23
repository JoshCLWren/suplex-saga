import Phaser from 'phaser';
import { banter } from '../data/banter';
import { ALL_WRESTLER_LIST, GROUND_WEAPONS, WEAPON_CATALOG, WRESTLER_TEMPLATES } from '../data/roster';
import { sound } from '../systems/audio';
import { BRAWL, npcBlowDamage, recordBlow } from '../systems/brawl';
import { ensureWrestlerTexture, WRESTLER_SPRITE_UNIT } from '../systems/characterRenderer';
import { gameState } from '../systems/gameState';
import { weaponLook, weaponScale } from '../systems/weaponArt';
import { POSE } from '../systems/paperDoll';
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
  shadow: Phaser.GameObjects.Ellipse;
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
const MAP_MAN_HEIGHT = 112;
/** How close you must be to read a man's name, unless you are pointing at him. */
const NAME_TAG_RANGE = 115;

/** Screen edges the menus leave free for the map. */
export interface OverworldUiLayout {
  top: number;
  bottom: number;
}

export class DojoScene extends Phaser.Scene {
  private roomLayer!: Phaser.GameObjects.Container;
  private signs: Array<{ text: Phaser.GameObjects.Text; words: string; x: number }> = [];
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerBaseScale = 0.86 * WRESTLER_SPRITE_UNIT;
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
  private highlightRing!: Phaser.GameObjects.Arc;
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
  private uiLayout: OverworldUiLayout | null = null;
  private uiLayoutHandler?: (layout: OverworldUiLayout) => void;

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
    const startX = Phaser.Math.Clamp(gameState.data.playerPos.x, 70, WORLD_W - 70);
    const startY = Phaser.Math.Clamp(gameState.data.playerPos.y, 355, WORLD_H - 55);
    this.playerShadow = this.add.ellipse(startX, startY - 4, 46, 14, 0x000000, 0.45).setDepth(startY - 1);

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
        const dist = Phaser.Math.Distance.Between(worldPt.x, worldPt.y, r.sprite.x, r.sprite.y - 44);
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
        y: Phaser.Math.Clamp(worldPt.y, 130, WORLD_H - 42),
      };
    });

    // Responsive camera framing
    this.updateCameraLayout();
    this.resizeHandler = () => this.updateCameraLayout();
    this.scale.on('resize', this.resizeHandler);
    this.uiLayoutHandler = (layout) => {
      this.uiLayout = layout;
      this.updateCameraLayout();
    };
    this.game.events.on('ow-ui-layout', this.uiLayoutHandler);
    this.events.once('shutdown', () => {
      if (this.uiLayoutHandler) this.game.events.off('ow-ui-layout', this.uiLayoutHandler);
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
    this.currentRoom = room;
    gameState.setCurrentRoom(room);
    this.buildRoom(room, true);
    this.game.events.emit('room-changed', room);
  }

  private clearRoomVisuals(): void {
    this.balloon?.destroy();
    this.balloon = undefined;
    this.roomLayer.removeAll(true);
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
      this.player.setPosition(480, 320).setDepth(320);
      this.playerShadow.setPosition(480, 316).setDepth(319);
      gameState.data.playerPos = { x: 480, y: 320 };
      this.buildRoom('jail', false);
      this.celebrateEffect(480, 300);
      this.showOverworldFloat(480, 260, 'FREE FROM CELL!', '#2ed573');
    }
  }

  private buildRoom(room: OverworldRoomId, repositionPlayer: boolean): void {
    this.clearRoomVisuals();
    this.encounterCooldown = 1.4;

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
      const px = trappedInCell ? 515 : 480;
      const py = trappedInCell ? 205 : room === 'jail' ? 460 : 520;
      this.player.setPosition(px, py).setDepth(py);
      this.playerShadow.setPosition(px, py - 4).setDepth(py - 1);
      gameState.data.playerPos = { x: px, y: py };
    }

    this.rebuildDojoScouts();
    this.spawnGroundWeapons();
  }

  private buildDojoRoom(): void {
    const floor = this.add.tileSprite(WORLD_W / 2, WORLD_H / 2, WORLD_W, WORLD_H, 'dojo_floor');
    floor.setTileScale(0.35, 0.35);
    this.roomLayer.add(floor);

    const walls = this.add.graphics();
    walls.fillStyle(0x1f1726, 1);
    walls.fillRect(0, 0, WORLD_W, 56);
    walls.fillRect(0, WORLD_H - 28, WORLD_W, 28);
    walls.fillRect(0, 0, 28, WORLD_H);
    walls.fillRect(WORLD_W - 28, 0, 28, WORLD_H);
    walls.lineStyle(4, 0x5c3c2e, 1);
    walls.strokeRect(28, 56, WORLD_W - 56, WORLD_H - 84);

    const bannerColors = [0xb3242e, 0x264b96, 0xd49b1a, 0x264b96, 0xb3242e];
    bannerColors.forEach((col, i) => {
      const bx = 140 + i * 170;
      walls.fillStyle(col, 1);
      walls.fillRect(bx - 26, 8, 52, 42);
      walls.lineStyle(2, 0xffd447, 1);
      walls.strokeRect(bx - 26, 8, 52, 42);
    });
    this.roomLayer.add(walls);

    const mat = this.add.graphics();
    mat.fillStyle(0x1c2845, 0.35);
    mat.fillRoundedRect(275, 86, 410, 265, 12);
    mat.fillStyle(0x2a1e1c, 0.3);
    mat.fillRoundedRect(58, 200, 175, 180, 10);
    mat.fillRoundedRect(727, 200, 175, 180, 10);
    // Exit doorway mat at bottom center
    mat.fillStyle(0x264b96, 0.85);
    mat.fillRoundedRect(410, WORLD_H - 42, 140, 32, 6);
    mat.lineStyle(2, 0xffd447, 1);
    mat.strokeRoundedRect(410, WORLD_H - 42, 140, 32, 6);
    this.roomLayer.add(mat);

    // Managers Lounge Desk in top-left corner (clearly visible!)
    const mgrGfx = this.add.graphics();
    mgrGfx.fillStyle(0x3b1f4a, 1);
    mgrGfx.fillRoundedRect(88, 74, 120, 68, 6);
    mgrGfx.lineStyle(3, 0xda77f2, 1);
    mgrGfx.strokeRoundedRect(88, 74, 120, 68, 6);
    mgrGfx.fillStyle(0xffd447, 1);
    mgrGfx.fillRect(102, 96, 92, 18);
    this.roomLayer.add(mgrGfx);
    this.addStationLabel(148, 154, 'MANAGERS LOUNGE', '#da77f2');

    // Team Closet
    const closetGfx = this.add.graphics();
    closetGfx.fillStyle(0x2a3966, 1);
    closetGfx.fillRoundedRect(760, 74, 110, 68, 6);
    closetGfx.lineStyle(3, 0xffd447, 1);
    closetGfx.strokeRoundedRect(760, 74, 110, 68, 6);
    closetGfx.lineStyle(2, 0x74b9ff, 0.9);
    closetGfx.lineBetween(815, 76, 815, 140);
    closetGfx.fillStyle(0xffd447, 1);
    closetGfx.fillCircle(806, 108, 3);
    closetGfx.fillCircle(824, 108, 3);
    this.roomLayer.add(closetGfx);
    this.addStationLabel(815, 154, 'TEAM CLOSET', '#ffd447');

    const ring = this.add.image(480, 224, 'prop_ring').setScale(0.66);
    this.roomLayer.add(ring);
    this.addStationLabel(480, 118, 'WRESTLING RING & PROMOTER', '#ffd447');

    const heavyBag = this.add.image(145, 280, 'prop_heavy_bag').setScale(0.54);
    this.roomLayer.add(heavyBag);
    this.addStationLabel(145, 192, 'HEAVY BAG (+STRIKE)', '#ff7675');

    const squatRack = this.add.image(815, 280, 'prop_squat_rack').setScale(0.54);
    this.roomLayer.add(squatRack);
    this.addStationLabel(815, 192, 'SQUAT RACK (+GRAPPLE)', '#74b9ff');

    this.addStationLabel(480, WORLD_H - 26, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.beltSprite = this.add.image(255, 118, 'prop_belt').setScale(0.24);
    this.beltSprite.setVisible(gameState.data.champion);
    this.roomLayer.add(this.beltSprite);

    this.interactables = [
      {
        id: 'ring',
        kind: 'ring',
        label: 'WRESTLING RING',
        sublabel: 'Matches, Handicap Bouts, Title Shots & Ring Drills',
        x: 480,
        y: 326,
        radius: 92,
      },
      {
        id: 'heavy_bag',
        kind: 'heavy_bag',
        label: 'HEAVY BAG',
        sublabel: 'L/R Punch Speed + O2 Training (+STRIKE)',
        x: 145,
        y: 315,
        radius: 85,
      },
      {
        id: 'squat_rack',
        kind: 'squat_rack',
        label: 'SQUAT RACK',
        sublabel: 'Rhythm Rep Lifting (+GRAPPLE, Neck Risk!)',
        x: 815,
        y: 315,
        radius: 85,
      },
      {
        id: 'managers',
        kind: 'managers',
        label: 'MANAGERS LOUNGE',
        sublabel: 'Scout & Hire Ringside Managers (Big Bonus + Drawback!)',
        x: 148,
        y: 126,
        radius: 76,
      },
      {
        id: 'closet',
        kind: 'closet',
        label: 'TEAM CLOSET',
        sublabel: 'Team Colors, Outfits & Popularity Upgrades',
        x: 815,
        y: 126,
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
    const g = this.add.graphics();
    // Dark stadium concrete floor
    g.fillStyle(0x0f1629, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Upper spectator crowd stands with colorful cheering audience dots
    g.fillStyle(0x16203d, 1);
    g.fillRect(0, 0, WORLD_W, 130);
    const crowdColors = [0xff4757, 0xffd447, 0x38d9ff, 0x2ed573, 0xda77f2, 0xf8fafc];
    for (let row = 0; row < 4; row++) {
      for (let cx = 24; cx < WORLD_W - 24; cx += 22) {
        g.fillStyle(crowdColors[(cx + row * 7) % crowdColors.length], 0.8);
        g.fillCircle(cx, 24 + row * 24, 6);
      }
    }

    // Stadium spotlight cones
    g.fillStyle(0xffd447, 0.09);
    g.fillTriangle(120, 0, 320, 360, 560, 360);
    g.fillTriangle(WORLD_W - 120, 0, 400, 360, 640, 360);

    // Grand entrance ramp leading to the main event ring
    g.fillStyle(0x7f1d1d, 0.92);
    g.fillRect(420, 330, 120, 270);
    g.lineStyle(3, 0xffd447, 0.95);
    g.strokeRect(420, 330, 120, 270);

    // Ringside Promoter & Managers VIP Desk on right
    g.fillStyle(0x2c1b47, 1);
    g.fillRoundedRect(730, 190, 165, 72, 8);
    g.lineStyle(3, 0xda77f2, 1);
    g.strokeRoundedRect(730, 190, 165, 72, 8);

    // Exit to Streets
    g.fillStyle(0x264b96, 0.9);
    g.fillRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    g.lineStyle(2, 0xffd447, 1);
    g.strokeRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    this.roomLayer.add(g);

    const ring = this.add.image(480, 250, 'prop_ring').setScale(0.74);
    this.roomLayer.add(ring);

    this.addStationLabel(480, 142, 'MAIN EVENT CHAMPIONSHIP RING', '#ffd447');
    this.addStationLabel(812, 174, 'VIP MANAGERS DESK', '#da77f2');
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
        x: 812,
        y: 240,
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
    const g = this.add.graphics();
    // Night sky & city buildings along top
    g.fillStyle(0x141b30, 1);
    g.fillRect(0, 0, WORLD_W, 185);
    // Sidewalk
    g.fillStyle(0x5d6473, 1);
    g.fillRect(0, 185, WORLD_W, 110);
    g.lineStyle(2, 0x454b57, 1);
    for (let x = 0; x < WORLD_W; x += 64) {
      g.lineBetween(x, 185, x, 295);
    }
    // Asphalt street
    g.fillStyle(0x232733, 1);
    g.fillRect(0, 295, WORLD_W, 250);
    // Dashed yellow center line
    g.fillStyle(0xffd447, 0.85);
    for (let x = 24; x < WORLD_W; x += 72) {
      g.fillRect(x, 415, 42, 8);
    }
    // Bottom sidewalk
    g.fillStyle(0x525866, 1);
    g.fillRect(0, 545, WORLD_W, 95);

    // 5 Storefronts along the top street: Dojo, Arena, County Jail, Metro Bank, Grocery
    const stores: Array<{ x: number; w: number; color: number; title: string; room: OverworldRoomId }> = [
      { x: 24, w: 170, color: 0x7c2d12, title: 'DOJO', room: 'dojo' },
      { x: 208, w: 172, color: 0x6b21a8, title: 'ARENA', room: 'arena' },
      { x: 394, w: 172, color: 0x334155, title: 'COUNTY JAIL', room: 'jail' },
      { x: 580, w: 172, color: 0x1e3a5f, title: 'METRO BANK', room: 'bank' },
      { x: 766, w: 170, color: 0x14532d, title: 'GROCERY', room: 'grocery' },
    ];
    for (const s of stores) {
      g.fillStyle(s.color, 1);
      g.fillRect(s.x, 22, s.w, 163);
      g.lineStyle(3, 0x0f172a, 1);
      g.strokeRect(s.x, 22, s.w, 163);
      g.fillStyle(0x0b1224, 1);
      g.fillRect(s.x + s.w / 2 - 26, 118, 52, 67);
      g.lineStyle(2, 0xffd447, 1);
      g.strokeRect(s.x + s.w / 2 - 26, 118, 52, 67);
      this.addStationLabel(s.x + s.w / 2, 74, s.title, '#ffd447');
      this.interactables.push({
        id: `door_${s.room}`,
        kind: 'door',
        label: `ENTER ${s.title}`,
        sublabel: `Go inside ${s.title}`,
        targetRoom: s.room,
        x: s.x + s.w / 2,
        y: 192,
        radius: 62,
      });
    }
    this.roomLayer.add(g);
    this.addStationLabel(480, 588, 'DOWNTOWN STREETS — STREET FIGHTS & ROBBING', '#38d9ff');
  }

  private buildJailRoom(): void {
    const g = this.add.graphics();
    // Concrete floor
    g.fillStyle(0x2b303c, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    g.lineStyle(1, 0x3c4354, 0.65);
    for (let x = 0; x < WORLD_W; x += 64) g.lineBetween(x, 220, x, WORLD_H);
    for (let y = 220; y < WORLD_H; y += 64) g.lineBetween(0, y, WORLD_W, y);

    // Back prison wall & 3 holding cells
    g.fillStyle(0x1b1f29, 1);
    g.fillRect(0, 0, WORLD_W, 225);

    const cellXs = [140, 480, 820];
    cellXs.forEach((cx, i) => {
      g.fillStyle(0x12151f, 1);
      g.fillRect(cx - 110, 48, 220, 175);
      g.lineStyle(4, 0x64748b, 1);
      g.strokeRect(cx - 110, 48, 220, 175);
      this.addStationLabel(cx, 32, `CELL #${i + 1}`, '#cbd5e8');
    });

    // Iron cell bars drawn at depth 240 (in front of jailed wrestlers who stand at y=210!)
    const bars = this.add.graphics().setDepth(240);
    cellXs.forEach((cx) => {
      bars.lineStyle(5, 0x94a3b8, 0.95);
      for (let bx = cx - 94; bx <= cx + 94; bx += 22) {
        bars.lineBetween(bx, 50, bx, 222);
      }
      bars.lineStyle(6, 0x475569, 1);
      bars.lineBetween(cx - 110, 136, cx + 110, 136);
    });
    this.roomLayer.add(bars);

    // Warden / Bail Desk on left
    g.fillStyle(0x3f2e21, 1);
    g.fillRoundedRect(60, 360, 140, 64, 6);
    g.lineStyle(3, 0xffd447, 1);
    g.strokeRoundedRect(60, 360, 140, 64, 6);
    this.addStationLabel(130, 344, 'WARDEN / BAIL DESK', '#ffd447');

    // Exit to Streets
    g.fillStyle(0x264b96, 0.85);
    g.fillRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    g.lineStyle(2, 0xffd447, 1);
    g.strokeRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.roomLayer.add(g);

    this.interactables = [
      ...(gameState.data.inJail
        ? [
            {
              id: 'cell_bars',
              kind: 'jail_desk' as const,
              label: 'CELL #2 IRON BARS (BREAKOUT / BAIL)',
              sublabel: 'Attempt a Breakout (Cop Wrestlers respond!), Pay Bail, or Check Sentence Timer',
              x: 480,
              y: 210,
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
        x: 130,
        y: 410,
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
    const g = this.add.graphics();
    // Marble floor
    for (let y = 0; y < WORLD_H; y += 48) {
      for (let x = 0; x < WORLD_W; x += 48) {
        const alt = ((x / 48) + (y / 48)) % 2 === 0;
        g.fillStyle(alt ? 0xdbe2ef : 0xc5d0e3, 1);
        g.fillRect(x, y, 48, 48);
      }
    }
    // Upper wall & grand steel/gold vault door
    g.fillStyle(0x1e293b, 1);
    g.fillRect(0, 0, WORLD_W, 180);
    // Steel Vault
    g.fillStyle(0x475569, 1);
    g.fillRoundedRect(370, 26, 220, 146, 12);
    g.lineStyle(6, 0xffd447, 1);
    g.strokeRoundedRect(370, 26, 220, 146, 12);
    g.lineStyle(5, 0xfbbf24, 1);
    g.strokeCircle(480, 99, 44);
    g.fillStyle(0xffd447, 1);
    g.fillCircle(480, 99, 12);

    // Teller counters left & right
    g.fillStyle(0x5c3a21, 1);
    g.fillRect(46, 164, 270, 42);
    g.fillRect(644, 164, 270, 42);
    g.lineStyle(3, 0xffd447, 1);
    g.strokeRect(46, 164, 270, 42);
    g.strokeRect(644, 164, 270, 42);

    // Red velvet carpet to vault
    g.fillStyle(0x991b1b, 0.9);
    g.fillRect(410, 180, 140, 420);
    g.lineStyle(3, 0xffd447, 0.9);
    g.lineBetween(414, 180, 414, 600);
    g.lineBetween(546, 180, 546, 600);

    // Exit
    g.fillStyle(0x1e3a5f, 0.95);
    g.fillRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    g.lineStyle(2, 0xffd447, 1);
    g.strokeRoundedRect(405, WORLD_H - 44, 150, 34, 6);

    this.roomLayer.add(g);
    this.addStationLabel(480, 186, 'METRO BANK VAULT (VAULT HEIST BRAWL)', '#ffd447');
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.interactables = [
      {
        id: 'bank_vault',
        kind: 'bank_vault',
        label: 'METRO BANK VAULT',
        sublabel: 'Trigger a high-stakes Vault Heist Brawl ($260+ Cash!)',
        x: 480,
        y: 235,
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
    const g = this.add.graphics();
    // Clean supermarket tile floor
    for (let y = 0; y < WORLD_H; y += 40) {
      for (let x = 0; x < WORLD_W; x += 40) {
        const alt = ((x / 40) + (y / 40)) % 2 === 0;
        g.fillStyle(alt ? 0xeef2f6 : 0xd9e4ec, 1);
        g.fillRect(x, y, 40, 40);
      }
    }
    // Top wall
    g.fillStyle(0x14532d, 1);
    g.fillRect(0, 0, WORLD_W, 86);
    this.addStationLabel(480, 44, 'POWER-MART GROCERY — SUPERMARKET AISLE BRAWL', '#ffd447');

    // Colorful Grocery Aisles
    const shelves = [
      { x: 75, y: 145, w: 220, h: 64, color: 0xea580c, label: 'PRODUCE & FRUIT' },
      { x: 370, y: 145, w: 220, h: 64, color: 0x2563eb, label: 'PROTEIN & SHAKES' },
      { x: 665, y: 145, w: 220, h: 64, color: 0x16a34a, label: 'SNACKS & DRINKS' },
    ];
    for (const sh of shelves) {
      g.fillStyle(0x334155, 1);
      g.fillRoundedRect(sh.x, sh.y, sh.w, sh.h, 6);
      g.fillStyle(sh.color, 1);
      for (let px = sh.x + 10; px < sh.x + sh.w - 18; px += 26) {
        g.fillRect(px, sh.y + 10, 18, 18);
        g.fillRect(px + 4, sh.y + 34, 16, 18);
      }
      g.lineStyle(3, 0x0f172a, 1);
      g.strokeRoundedRect(sh.x, sh.y, sh.w, sh.h, 6);
      this.addStationLabel(sh.x + sh.w / 2, sh.y - 14, sh.label, '#ffd447');
    }

    // Checkout Lane
    g.fillStyle(0x0f172a, 1);
    g.fillRoundedRect(60, 390, 150, 56, 6);
    g.lineStyle(3, 0x2ed573, 1);
    g.strokeRoundedRect(60, 390, 150, 56, 6);
    this.addStationLabel(135, 374, 'CHECKOUT & ITEMS', '#2ed573');

    // Exit
    g.fillStyle(0x14532d, 0.95);
    g.fillRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    g.lineStyle(2, 0xffd447, 1);
    g.strokeRoundedRect(405, WORLD_H - 44, 150, 34, 6);
    this.addStationLabel(480, WORLD_H - 27, '▼ EXIT TO STREETS ▼', '#38d9ff');

    this.roomLayer.add(g);

    this.interactables = [
      {
        id: 'grocery_checkout',
        kind: 'grocery_checkout',
        label: 'GROCERY CHECKOUT',
        sublabel: 'Buy Protein Shakes, Electro-Bolts & Supplies!',
        x: 135,
        y: 440,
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
    const teamColorScheme = gameState.getTeamTint();
    const overrideHex =
      teamColorScheme !== null ? `#${teamColorScheme.toString(16).padStart(6, '0')}` : undefined;
    const hasBelt = gameState.isWrestlerChampion(lead.id);
    ensureWrestlerTexture(this, tpl.spriteKey, tpl.appearance, overrideHex, true, hasBelt);
    this.player.setTexture(tpl.spriteKey, 0);
    this.player.clearTint();
    this.playerBaseScale =
      Phaser.Math.Clamp(0.84 * (tpl.heightScale ?? 1.0), 0.72, 1.05) * WRESTLER_SPRITE_UNIT;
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

    const spots = spotsByRoom[this.currentRoom] ?? spotsByRoom.streets;
    spots.forEach((pt, idx) => {
      const def = GROUND_WEAPONS[(idx + Math.floor(Math.random() * GROUND_WEAPONS.length)) % GROUND_WEAPONS.length];
      const container = this.add.container(pt.x, pt.y).setDepth(pt.y - 2);
      const glow = this.add.ellipse(0, 2, 62, 20, 0xffd447, 0.25).setStrokeStyle(1.5, 0xffd447, 0.85);
      const art = this.add
        .image(0, -4, 'weapons', weaponLook(def.name).cell)
        .setScale(weaponScale(def.name, MAP_MAN_HEIGHT))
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
    if (lost > 0) this.showOverworldFloat(this.player.x, this.player.y - 40, `-$${lost}`, '#ff4757');
    this.game.events.emit('dojo-news', `${name} knocked you out${lost > 0 ? ` and took $${lost}` : ''}!`);
    this.game.events.emit('dojo-hud-refresh');
  }

  /**
   * Direct Overworld Combat: Punch (J), Kick (K), or Wield/Swing Weapon (L)!
   */
  performOverworldAttack(mode: 'punch' | 'kick' | 'weapon'): void {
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
      this.showOverworldFloat(this.player.x, this.player.y - 95, 'NO WEAPON! PICK ONE UP OR BUY!', '#ff8a47');
      return;
    }

    const equipped = mode === 'weapon' ? gameState.getEquippedWeapon() : null;
    if (mode === 'weapon' && !equipped) return;

    this.playerAttackCooldown = mode === 'kick' ? 0.42 : mode === 'weapon' ? 0.5 : 0.3;
    this.playerAttackAnimTimer = 0.22;
    this.player.setFrame(mode === 'weapon' ? POSE.OVERHEAD : mode === 'kick' ? POSE.KICK : POSE.STRIKE);

    const dir = this.player.flipX ? -1 : 1;
    const reach = mode === 'weapon' ? 105 : mode === 'kick' ? 92 : 78;
    const lead = gameState.getLeadWrestler();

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
        this.player.y - 72,
        mode === 'weapon' ? `${equipped!.def.name.toUpperCase()} SWING!` : mode === 'kick' ? 'KICK!' : 'PUNCH!',
        '#cbd5e1'
      );
      return;
    }

    let dmg = 18 + Math.round(lead.strike * 0.42);
    let label = 'PUNCH!';
    let color = '#ffd447';
    if (mode === 'kick') {
      dmg = 24 + Math.round(lead.strike * 0.56);
      label = 'KICK!';
      color = '#38d9ff';
    } else if (mode === 'weapon' && equipped) {
      dmg = 28 + equipped.def.brutality * 5 + Math.round(lead.strike * 0.35);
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
      if (blow.sameStable) this.showOverworldFloat(target.sprite.x, target.sprite.y - 70, 'LOYALTY DOWN', '#ff8a47');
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
    const nextX = Phaser.Math.Clamp(target.sprite.x + knockDir * (braced ? 0 : dmg >= 35 ? 30 : 16), 62, WORLD_W - 62);
    target.sprite.setPosition(nextX, target.sprite.y);
    if (target.swingFor <= 0) target.sprite.setFrame(POSE.HURT);
    target.shadow.setPosition(nextX, target.sprite.y - 4);
    target.label.setPosition(nextX, target.sprite.y - 124);
    target.sprite.setTint(0xff8a8a);
    this.time.delayedCall(110, () => {
      if (target.sprite.active) {
        target.sprite.clearTint();
      }
    });

    this.celebrateEffect(target.sprite.x, target.sprite.y);
    this.showOverworldFloat(target.sprite.x, target.sprite.y - 95, `-${dmg} ${label}`, color);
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
    r.hpBarBg.setVisible(show).setPosition(r.sprite.x, r.sprite.y - 90).setDepth(904);
    const pct = Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
    r.hpBarFill
      .setVisible(show)
      .setPosition(r.sprite.x - 20, r.sprite.y - 90)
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
          y: Phaser.Math.Clamp(py + 20 + aIdx * 10, 260, WORLD_H - 55),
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
      for (const st of gameState.data.rivalStables.slice(0, 5)) {
        const starId = st.memberIds.find((id) => !usedIds.has(id)) ?? st.memberIds[0];
        if (starId && WRESTLER_TEMPLATES[starId]) {
          usedIds.add(starId);
          entries.push({ wrestlerId: starId, stableId: st.id });
        }
      }
    } else if (this.currentRoom === 'jail') {
      const cellXs = [140, 480, 820];
      if (gameState.data.inJail && gameState.data.jailSentence) {
        const cmId = gameState.data.jailSentence.cellmateId;
        if (WRESTLER_TEMPLATES[cmId]) {
          usedIds.add(cmId);
          entries.push({
            wrestlerId: cmId,
            stableId: null,
            isJailed: true,
            fixedPos: { x: 425, y: 205 },
          });
        }
        const otherOccupants = [
          ...(gameState.data.jailedRosterIds ?? []),
          ...gameState.data.jailedWrestlerIds,
        ]
          .filter((id) => id !== cmId && !usedIds.has(id))
          .slice(0, 2);
        const sideCells = [140, 820];
        otherOccupants.forEach((jid, idx) => {
          if (WRESTLER_TEMPLATES[jid]) {
            usedIds.add(jid);
            entries.push({
              wrestlerId: jid,
              stableId: null,
              isJailed: true,
              fixedPos: { x: sideCells[idx], y: 208 },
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
              fixedPos: { x: cellXs[idx], y: 208 },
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
    const teamTint = gameState.getTeamTint();
    const teamOverrideHex =
      teamTint !== null ? `#${teamTint.toString(16).padStart(6, '0')}` : undefined;

    entries.forEach((entry, idx) => {
      const tpl = WRESTLER_TEMPLATES[entry.wrestlerId];
      if (!tpl) return;
      const hasBelt = gameState.isWrestlerChampion(entry.wrestlerId);
      ensureWrestlerTexture(
        this,
        tpl.spriteKey,
        tpl.appearance,
        entry.isAlly ? teamOverrideHex : undefined,
        true,
        hasBelt
      );

      const pos = entry.fixedPos ?? spawnSpots[idx % spawnSpots.length];
      const baseScale =
        Phaser.Math.Clamp(0.82 * (tpl.heightScale ?? 1.0), 0.7, 1.02) * WRESTLER_SPRITE_UNIT;

      const shadow = this.add.ellipse(pos.x, pos.y - 4, 42, 13, 0x000000, 0.4).setDepth(pos.y - 1);
      const sprite = this.add
        .sprite(pos.x, pos.y, tpl.spriteKey, 0)
        .setOrigin(0.5, 1)
        .setScale(baseScale)
        .setDepth(entry.isJailed ? 210 : pos.y);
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
        labelText = `${tpl.name.toUpperCase()}\nLOUDMOUTH FAN`;
        bgCol = '#b45309e8';
      } else if (st) {
        labelText = `${tpl.name.toUpperCase()}\nRK ${rank} ${st.name}${hasBelt ? ' ★CHAMP' : ''}`;
        bgCol = '#8b1620e8';
      } else if (this.currentRoom === 'bank') {
        labelText = `${tpl.name.toUpperCase()}\nBANK PATRON`;
        bgCol = '#1e3a5fe8';
      } else if (this.currentRoom === 'grocery') {
        labelText = `${tpl.name.toUpperCase()}\nSHOPPER`;
        bgCol = '#14532de8';
      }

      const label = this.add
        .text(pos.x, pos.y - 124, labelText, {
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

      const hpBarBg = this.add.rectangle(pos.x, pos.y - 90, 42, 7, 0x090b16, 0.85).setVisible(false).setDepth(904);
      const hpBarFill = this.add.rectangle(pos.x - 20, pos.y - 90, 40, 5, 0xffd447, 1).setOrigin(0, 0.5).setVisible(false).setDepth(905);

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
    const minY = this.currentRoom === 'streets' ? 270 : this.currentRoom === 'jail' ? 280 : 340;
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

  private updateCameraLayout(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const cam = this.cameras.main;
    if (!cam) return;
    // Until the menus have been measured, assume they take a normal amount of room
    const ui = this.uiLayout ?? { top: h < 500 ? 74 : 112, bottom: h - 62 };
    if (w < h * 0.85) {
      // Upright phone: the whole height of the room fits between the menus; the camera follows sideways
      const zoom = Phaser.Math.Clamp((ui.bottom - ui.top) / WORLD_H, 0.5, 1.4);
      cam.setZoom(zoom);
      cam.setBounds(0, -ui.top / zoom, WORLD_W, h / zoom);
      cam.startFollow(this.player, false, 0.18, 0.18);
    } else if (h < 500) {
      // Sideways phone: fill the width and follow him up and down, or everything is too small to read
      const zoom = w / WORLD_W;
      cam.setZoom(zoom);
      cam.setBounds(0, -ui.top / zoom, WORLD_W, WORLD_H + (ui.top + 28) / zoom);
      cam.startFollow(this.player, false, 0.18, 0.18, 0, 30);
    } else {
      cam.stopFollow();
      cam.removeBounds();
      const zoom = Math.max(0.35, Math.min(w / WORLD_W, (ui.bottom - ui.top) / WORLD_H));
      cam.setZoom(zoom);
      cam.centerOn(WORLD_W / 2, WORLD_H / 2 - ((ui.top + ui.bottom) / 2 - h / 2) / zoom);
    }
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
    if (this.activeInfighting) return;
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
    const collideDist = gameState.data.protectionMatches > 0 ? 34 : champAggro ? 44 : 38;

    for (let idx = 0; idx < this.rovingWrestlers.length; idx++) {
      const r = this.rovingWrestlers[idx];
      if (r.knockedOut) {
        r.recoverIn -= dt;
        if (r.recoverIn <= 0) {
          r.knockedOut = false;
          r.hostileTo = null;
          r.hp = Math.round(r.maxHp * 0.6);
          r.sprite.setAlpha(1).setFrame(0);
          this.showOverworldFloat(r.sprite.x, r.sprite.y - 98, 'BACK ON HIS FEET', '#cbd5e1');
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
          this.showOverworldFloat(r.sprite.x, r.sprite.y - 98, `GRABBED ${def?.name.toUpperCase() ?? 'WEAPON'}!`, '#ffd447');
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
          desiredX = Phaser.Math.Clamp(this.player.x + Math.cos(angleOffset) * 74, 64, WORLD_W - 64);
          desiredY = Phaser.Math.Clamp(this.player.y + Math.sin(angleOffset) * 44, 240, WORLD_H - 48);
          moveSpeed = 175;
        }
      }

      // Real-time melee exchange if in combat range
      if (combatTargetIsPlayer) {
        const dPlayer = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, this.player.x, this.player.y);
        if (dPlayer <= 66 && r.attackCooldown <= 0) {
          r.attackCooldown = 1.15;
          const wpn = r.heldWeaponId ? WEAPON_CATALOG[r.heldWeaponId] : null;
          r.swingFor = BRAWL.swingSeconds;
          r.sprite.setFrame(wpn ? POSE.OVERHEAD : POSE.STRIKE).setFlipX(this.player.x < r.sprite.x);
          const dmg = npcBlowDamage(gameState.getWrestler(r.wrestlerId)?.strike ?? 20, wpn?.brutality);
          if (this.playerAttackAnimTimer <= 0) {
            this.playerAttackAnimTimer = BRAWL.swingSeconds;
            this.player.setFrame(POSE.HURT);
          }
          if (wpn) {
            r.heldWeaponId = null;
            gameState.setWrestlerEquippedWeapon(r.wrestlerId, null);
          }
          this.playerHp = Math.max(0, this.playerHp - dmg);
          sound.playSfx('sfx_hit');
          this.cameras.main.shake(100, 0.007);
          this.showOverworldFloat(this.player.x, this.player.y - 95, `-${dmg}${wpn ? ` ${wpn.name.toUpperCase()}!` : '!'}`, '#ff4757');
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
          r.swingFor = BRAWL.swingSeconds;
          r.sprite.setFrame(POSE.STRIKE).setFlipX(combatTargetEntity.sprite.x < r.sprite.x);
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
      } else if (dist > (r.isAlly && !r.hostileTo ? 22 : r.hostileTo ? 54 : 10)) {
        const nx = dx / dist;
        const ny = dy / dist;
        const minY = this.currentRoom === 'streets' ? 240 : 260;
        const nextX = Phaser.Math.Clamp(r.sprite.x + nx * moveSpeed * dt, 62, WORLD_W - 62);
        const nextY = Phaser.Math.Clamp(r.sprite.y + ny * moveSpeed * dt, minY, WORLD_H - 48);
        r.sprite.setPosition(nextX, nextY);
        r.shadow.setPosition(nextX, nextY - 4);
        r.label.setPosition(nextX, nextY - 124);
        r.sprite.setDepth(nextY);
        r.shadow.setDepth(nextY - 1);

        if (nx < -0.06) r.sprite.setFlipX(true);
        else if (nx > 0.06) r.sprite.setFlipX(false);

        r.walkPhase += dt * 7.5;
        const stepIdx = Math.floor(r.walkPhase) % 4;
        r.sprite.setFrame(stepIdx === 1 ? 1 : stepIdx === 3 ? 2 : 0);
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

    const speed = 265;
    if (vx !== 0 || vy !== 0) {
      // A gentle push on the stick walks slowly; diagonals are no faster than straight lines
      const len = Math.max(1, Math.hypot(vx, vy));
      const nx = vx / len;
      const ny = vy / len;
      const trappedInCell = this.currentRoom === 'jail' && gameState.data.inJail;
      const minX = trappedInCell ? 392 : 52;
      const maxX = trappedInCell ? 568 : WORLD_W - 52;
      const minY = trappedInCell
        ? 135
        : this.currentRoom === 'dojo'
        ? 112
        : this.currentRoom === 'jail'
        ? 245
        : 196;
      const maxY = trappedInCell ? 212 : WORLD_H - 36;
      let nextX = Phaser.Math.Clamp(this.player.x + nx * speed * dt, minX, maxX);
      let nextY = Phaser.Math.Clamp(this.player.y + ny * speed * dt, minY, maxY);

      // Slide along the ring instead of sticking to it
      const inRing = (x: number, y: number) =>
        this.currentRoom === 'dojo' && x > 345 && x < 615 && y > 130 && y < 285;
      if (inRing(nextX, nextY)) {
        if (!inRing(nextX, this.player.y)) nextY = this.player.y;
        else if (!inRing(this.player.x, nextY)) nextX = this.player.x;
        else {
          nextX = this.player.x;
          nextY = this.player.y;
        }
      }

      this.player.setPosition(nextX, nextY);
      this.playerShadow.setPosition(nextX, nextY - 4);
      this.player.setDepth(nextY);
      this.playerShadow.setDepth(nextY - 1);

      if (nx < -0.06) this.player.setFlipX(true);
      else if (nx > 0.06) this.player.setFlipX(false);

      if (this.playerAttackAnimTimer <= 0) {
        this.walkTimer += dt * 9;
        const stepIdx = Math.floor(this.walkTimer) % 4;
        const walkFrame = stepIdx === 1 ? 1 : stepIdx === 3 ? 2 : 0;
        this.player.setFrame(walkFrame);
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

    if (best) {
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
