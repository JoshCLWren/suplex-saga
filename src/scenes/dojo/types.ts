// What is on the map, and the sizes of it.
import Phaser from 'phaser';
import type { OverworldRoomId } from '../../types';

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
    | 'teller'
    | 'loan_shark'
    | 'grocery_checkout';
  label: string;
  sublabel: string;
  targetRoom?: OverworldRoomId;
  x: number;
  y: number;
  radius: number;
}

export interface RovingWrestlerEntity {
  wrestlerId: string;
  stableId: string | null;
  isAlly?: boolean;
  isFan?: boolean;
  isJailed?: boolean;
  /** False while his 3D pictures are still being painted: he must not move, show or take taps yet. */
  ready: boolean;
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
  blows?: number; // blows traded with you or your men since the last break-up
  knockedOut: boolean;
  targetX: number;
  targetY: number;
  speed: number;
  pauseTimer: number;
  walkPhase: number;
}

export interface GroundWeaponEntity {
  id: string;
  weaponId: string;
  x: number;
  y: number;
  container: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
}

export const WORLD_W = 960;

export const WORLD_H = 640;

export const SIGN_MARGIN = 6;

/** How close you must be to read a man's name, unless you are pointing at him. */
export const NAME_TAG_RANGE = 115;

/** How close to a door counts as going through it, and how far outside one you come out. */
export const DOORWAY = 34;

export const DOORSTEP = 56;

/** Where a man on the map is heading this frame, and whom he means to hit. */
export interface Heading {
  desiredX: number;
  desiredY: number;
  moveSpeed: number;
  foeEntity: RovingWrestlerEntity | null;
  playerIsFoe: boolean;
}
