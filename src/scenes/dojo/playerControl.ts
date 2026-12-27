// The player's own frame: input, walking, and what he is standing next to.
import { solesY } from '../shadow';
import Phaser from 'phaser';
import { CELL_PEN, isSolid, ROOM_FLOORS } from '../../data/rooms';
import { gameState } from '../../systems/gameState';
import { walkFrame } from '../../systems/paperDoll';
import { type DojoInteractable, WORLD_W, WORLD_H, DOORWAY } from './types';
import { pickupGroundWeaponEntity } from './mapWeapons';
import { triggerInteract } from './encounters';
import type { DojoScene } from '../DojoScene';
import type { EncountersDojo } from './encounters';
import type { MapWeaponsDojo } from './mapWeapons';

/** All this module may touch of the scene. */
export type PlayerControlDojo = Pick<
  DojoScene,
  | 'cursors'
  | 'highlightRing'
  | 'interactables'
  | 'pace'
  | 'performOverworldAttack'
  | 'playerShadow'
  | 'talkToNearest'
  | 'virtualMoveX'
  | 'virtualMoveY'
  | 'walkTimer'
  | 'wasd'
> &
  EncountersDojo &
  MapWeaponsDojo;

export function readCombatKeys(dojo: PlayerControlDojo): void {
  // Direct Overworld Combat Hotkeys (J=Punch, K=Kick, L=Weapon)
  if (dojo.wasd?.j && Phaser.Input.Keyboard.JustDown(dojo.wasd.j)) {
    dojo.performOverworldAttack('punch');
  } else if (dojo.wasd?.k && Phaser.Input.Keyboard.JustDown(dojo.wasd.k)) {
    dojo.performOverworldAttack('kick');
  } else if (dojo.wasd?.l && Phaser.Input.Keyboard.JustDown(dojo.wasd.l)) {
    dojo.performOverworldAttack('weapon');
  }
}

/** Auto-pickup ground weapon if player clicked to walk to one. */
export function pickUpWalkedToWeapon(dojo: PlayerControlDojo): void {
  for (const gw of dojo.groundWeapons) {
    if (
      dojo.moveTarget &&
      Phaser.Math.Distance.Between(dojo.moveTarget.x, dojo.moveTarget.y, gw.x, gw.y) < 16 &&
      Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, gw.x, gw.y) <= 44
    ) {
      dojo.moveTarget = null;
      pickupGroundWeaponEntity(dojo, gw);
      break;
    }
  }
}

/** Stick, keys, gamepad or a tapped spot. Returns the direction he was pushed. */
export function movePlayer(dojo: PlayerControlDojo, dt: number): { vx: number; vy: number } {
  let vx = dojo.virtualMoveX;
  let vy = dojo.virtualMoveY;

  if (dojo.cursors?.left.isDown || dojo.wasd?.left.isDown) vx -= 1;
  if (dojo.cursors?.right.isDown || dojo.wasd?.right.isDown) vx += 1;
  if (dojo.cursors?.up.isDown || dojo.wasd?.up.isDown) vy -= 1;
  if (dojo.cursors?.down.isDown || dojo.wasd?.down.isDown) vy += 1;

  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  const pad = pads?.[0];
  if (pad) {
    if (Math.abs(pad.axes[0] ?? 0) > 0.25) vx = pad.axes[0];
    if (Math.abs(pad.axes[1] ?? 0) > 0.25) vy = pad.axes[1];
    if (pad.buttons[0]?.pressed && dojo.nearestTarget) {
      triggerInteract(dojo, dojo.nearestTarget);
    }
  }

  if (vx !== 0 || vy !== 0) {
    dojo.moveTarget = null;
    dojo.targetWrestlerId = null;
  } else if (dojo.moveTarget) {
    const dx = dojo.moveTarget.x - dojo.player.x;
    const dy = dojo.moveTarget.y - dojo.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      vx = dx / dist;
      vy = dy / dist;
    } else {
      dojo.moveTarget = null;
    }
  }

  const speed = 265 * dojo.pace;
  if (vx !== 0 || vy !== 0) {
    // A gentle push on the stick walks slowly; diagonals are no faster than straight lines
    const len = Math.max(1, Math.hypot(vx, vy));
    const nx = vx / len;
    const ny = vy / len;
    const trappedInCell = dojo.currentRoom === 'jail' && gameState.data.inJail;
    const minX = trappedInCell ? CELL_PEN.minX : 52;
    const maxX = trappedInCell ? CELL_PEN.maxX : WORLD_W - 52;
    const minY = trappedInCell ? CELL_PEN.minY : ROOM_FLOORS[dojo.currentRoom].minY;
    const maxY = trappedInCell ? CELL_PEN.maxY : WORLD_H - 36;
    let nextX = Phaser.Math.Clamp(dojo.player.x + nx * speed * dt, minX, maxX);
    let nextY = Phaser.Math.Clamp(dojo.player.y + ny * speed * dt, minY, maxY);

    // Slide along furniture instead of sticking to it
    const solid = (x: number, y: number) => isSolid(dojo.currentRoom, x, y);
    if (solid(nextX, nextY) && !solid(dojo.player.x, dojo.player.y)) {
      if (!solid(nextX, dojo.player.y)) nextY = dojo.player.y;
      else if (!solid(dojo.player.x, nextY)) nextX = dojo.player.x;
      else {
        nextX = dojo.player.x;
        nextY = dojo.player.y;
      }
    }

    dojo.player.setPosition(nextX, nextY);
    dojo.playerShadow.setPosition(nextX, solesY(dojo.player, nextY));
    dojo.player.setDepth(nextY);
    dojo.playerShadow.setDepth(nextY - 1);

    if (nx < -0.06) dojo.player.setFlipX(true);
    else if (nx > 0.06) dojo.player.setFlipX(false);

    if (dojo.playerAttackAnimTimer <= 0) {
      dojo.walkTimer += dt * 9;
      dojo.player.setFrame(walkFrame(dojo.walkTimer));
    }
    gameState.data.playerPos = { x: Math.round(nextX), y: Math.round(nextY) };
  } else if (dojo.playerAttackAnimTimer <= 0) {
    dojo.player.setFrame(0);
  }
  return { vx, vy };
}

/** The station he is standing at, if any, and how far off it is. */
export function findNearestStation(dojo: PlayerControlDojo): { best: DojoInteractable | null; bestDist: number } {
  let best: DojoInteractable | null = null;
  let bestDist = Infinity;
  for (const item of dojo.interactables) {
    const d = Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, item.x, item.y);
    if (d <= item.radius && d < bestDist) {
      best = item;
      bestDist = d;
    }
  }

  return { best, bestDist };
}

/** Doorways, the highlight under a station, and the action keys. */
export function useStation(
  dojo: PlayerControlDojo,
  best: DojoInteractable | null,
  bestDist: number,
  vx: number,
  vy: number
): void {
  // Walking into a doorway takes you through it
  if (best?.kind === 'door' && bestDist <= DOORWAY && (vx !== 0 || vy !== 0)) {
    triggerInteract(dojo, best);
    return;
  }

  if (best && best.kind !== 'door' && best.id !== 'cell_bars') {
    dojo.highlightRing.setPosition(best.x, best.y + 8).setVisible(true);
  } else {
    dojo.highlightRing.setVisible(false);
  }

  if (
    Phaser.Input.Keyboard.JustDown(dojo.wasd.z) ||
    Phaser.Input.Keyboard.JustDown(dojo.wasd.enter) ||
    Phaser.Input.Keyboard.JustDown(dojo.wasd.space)
  ) {
    // Check ground weapon pickup first if standing right on top of one
    const nearGw = dojo.groundWeapons.find(
      (gw) => Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, gw.x, gw.y) <= 58
    );
    if (nearGw) {
      pickupGroundWeaponEntity(dojo, nearGw);
    } else if (best) {
      triggerInteract(dojo, best);
    } else {
      dojo.talkToNearest();
    }
  }
}
