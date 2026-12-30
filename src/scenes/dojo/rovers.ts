// What each person on the map does in a frame: recover, arm himself, pick a target, hit and walk.
import { solesY } from '../shadow';
import Phaser from 'phaser';
import { banter } from '../../data/banter';
import { WEAPON_CATALOG } from '../../data/roster';
import { sound } from '../../systems/audio';
import { BRAWL, npcBlowDamage } from '../../systems/brawl';
import { SWING_SECONDS } from '../heldOnMap';
import { gameState } from '../../systems/gameState';
import { injuryStrength } from '../../systems/injuries';
import { POSE, walkFrame } from '../../systems/paperDoll';
import { type RovingWrestlerEntity, WORLD_W, WORLD_H, type Heading } from './types';
import { startNpcSwing } from './mapWeapons';
import { applyOverworldDamageToEntity } from './mapFight';
import { updateEntityHpBar } from './hpBar';
import { showOverworldFloat } from './floatText';
import { countScuffleBlow } from './scuffle';
import { playerHittable, roverBodyReady, roverCombatReady, roverHittable } from './combatReady';
import { pickRovingWaypoint } from './crowd';
import { say, talkTo, triggerWrestlerAltercation } from './encounters';
import type { DojoScene } from '../DojoScene';
import type { CrowdDojo } from './crowd';
import type { EncountersDojo } from './encounters';
import type { MapFightDojo } from './mapFight';
import type { MapWeaponsDojo } from './mapWeapons';

/** All this module may touch of the scene. */
export type RoversDojo = Pick<DojoScene, 'pace' | 'playerHp' | 'playerMaxHp'> &
  CrowdDojo &
  EncountersDojo &
  MapFightDojo &
  MapWeaponsDojo;

/** One man's frame. True when it opened something that ends the frame for everybody. */
export function updateRover(dojo: RoversDojo, r: RovingWrestlerEntity, idx: number, dt: number): boolean {
  if (r.ready === false) return false;
  if (r.knockedOut) {
    tickKnockedOut(dojo, r, dt);
    return false;
  }
  if (r.isJailed) return visitInmate(dojo, r);

  if (r.attackCooldown > 0) r.attackCooldown = Math.max(0, r.attackCooldown - dt);
  r.bracedFor = Math.max(0, r.bracedFor - dt);
  r.swingFor = Math.max(0, r.swingFor - dt);
  if (r.stunTimer > 0) {
    r.stunTimer = Math.max(0, r.stunTimer - dt);
    updateEntityHpBar(dojo, r);
    return false;
  }

  grabNearbyWeapon(dojo, r);
  const heading = chooseHeading(dojo, r, idx);
  if (heading.playerIsFoe) {
    if (tradeBlowsWithPlayer(dojo, r)) return true;
  } else if (heading.foeEntity) tradeBlows(dojo, r, heading.foeEntity);
  walkRover(dojo, r, heading, dt);

  updateEntityHpBar(dojo, r);

  if (dojo.targetWrestlerId === r.wrestlerId && !r.isAlly) {
    dojo.moveTarget = { x: r.sprite.x, y: r.sprite.y };
  }

  if (!r.isAlly && (!r.hostileTo || r.hostileTo === 'player')) {
    const pDist = Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, r.sprite.x, r.sprite.y);
    // Only open altercation modal when the player explicitly clicked/targeted this NPC (never force-interrupt menus or standing players!)
    if (dojo.targetWrestlerId === r.wrestlerId && pDist < 78) {
      talkTo(dojo, r);
      return true;
    }
  }
  return false;
}

export function tickKnockedOut(dojo: RoversDojo, r: RovingWrestlerEntity, dt: number): void {
  r.recoverIn -= dt;
  if (r.recoverIn <= 0) {
    r.knockedOut = false;
    r.hostileTo = null;
    r.hp = Math.round(r.maxHp * 0.6);
    r.sprite.setAlpha(1).setFrame(0);
    showOverworldFloat(dojo, r.sprite.x, r.sprite.y - 98 * dojo.people, 'BACK ON HIS FEET', '#cbd5e1');
  }
}

/** A man in a cell only talks, when the player walks up to the bars for him. */
export function visitInmate(dojo: RoversDojo, r: RovingWrestlerEntity): boolean {
  const pDist = Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, r.sprite.x, r.sprite.y + 42);
  if (dojo.targetWrestlerId === r.wrestlerId && pDist < 70) {
    triggerWrestlerAltercation(dojo, r);
    return true;
  }
  return false;
}

export function grabNearbyWeapon(dojo: RoversDojo, r: RovingWrestlerEntity): void {
  // Pick up nearby ground weapon if unarmed and ally or hostile!
  if (!r.heldWeaponId && (r.isAlly || r.hostileTo) && dojo.groundWeapons.length > 0) {
    const nearGw = dojo.groundWeapons.find(
      (gw) => Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, gw.x, gw.y) <= 46
    );
    if (nearGw) {
      r.heldWeaponId = nearGw.weaponId;
      gameState.setWrestlerEquippedWeapon(r.wrestlerId, nearGw.weaponId);
      const def = WEAPON_CATALOG[nearGw.weaponId];
      showOverworldFloat(
        dojo,
        r.sprite.x,
        r.sprite.y - 98 * dojo.people,
        `GRABBED ${def?.name.toUpperCase() ?? 'WEAPON'}!`,
        '#ffd447'
      );
      nearGw.container.destroy();
      nearGw.label.destroy();
      dojo.groundWeapons = dojo.groundWeapons.filter((item) => item.id !== nearGw.id);
    }
  }
}

/** Where he is heading and how fast, and whom he means to hit when he gets there. */
export function chooseHeading(dojo: RoversDojo, r: RovingWrestlerEntity, idx: number): Heading {
  const champAggro = gameState.data.champion && gameState.data.protectionMatches <= 0;
  const speedMult = champAggro ? 1.15 : 1.0;
  // Determine movement target:
  let desiredX = r.targetX;
  let desiredY = r.targetY;
  let moveSpeed = r.speed * speedMult;
  let foeEntity: RovingWrestlerEntity | null = null;
  let playerIsFoe = false;

  if (r.hostileTo === 'player') {
    if (roverCombatReady(r) && playerHittable(dojo)) {
      desiredX = dojo.player.x;
      desiredY = dojo.player.y;
      moveSpeed = Math.max(115, r.speed * 1.45);
      playerIsFoe = true;
    }
  } else if (r.hostileTo) {
    const foe = dojo.rovingWrestlers.find((u) => u.wrestlerId === r.hostileTo && !u.knockedOut);
    if (foe) {
      if (roverCombatReady(r) && roverHittable(foe)) {
        desiredX = foe.sprite.x;
        desiredY = foe.sprite.y;
        moveSpeed = Math.max(115, r.speed * 1.35);
        foeEntity = foe;
      }
    } else {
      r.hostileTo = null;
    }
  } else if (r.isAlly) {
    // Check if anyone is attacking the player -> rush to defend!
    const attacker = dojo.rovingWrestlers.find(
      (u) => !u.isAlly && !u.knockedOut && u.hostileTo === 'player' && roverBodyReady(u)
    );
    if (attacker && roverCombatReady(r) && roverHittable(attacker)) {
      r.hostileTo = attacker.wrestlerId;
      desiredX = attacker.sprite.x;
      desiredY = attacker.sprite.y;
      foeEntity = attacker;
    } else {
      // Follow player in loose formation!
      const angleOffset = idx * 2.1 + 2.2;
      desiredX = Phaser.Math.Clamp(dojo.player.x + Math.cos(angleOffset) * 74 * dojo.fit, 64, WORLD_W - 64);
      desiredY = Phaser.Math.Clamp(dojo.player.y + Math.sin(angleOffset) * 44 * dojo.fit, 240, WORLD_H - 48);
      moveSpeed = 175;
    }
  }
  return { desiredX, desiredY, moveSpeed, foeEntity, playerIsFoe };
}

/** A man after the player takes his swing. True when it broke the scuffle up. */
export function tradeBlowsWithPlayer(dojo: RoversDojo, r: RovingWrestlerEntity): boolean {
  if (!roverCombatReady(r) || !playerHittable(dojo)) return false;
  const dPlayer = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, dojo.player.x, dojo.player.y);
  if (dPlayer <= 66 * dojo.fit && r.attackCooldown <= 0) {
    r.attackCooldown = 1.15;
    const wpn = r.heldWeaponId ? WEAPON_CATALOG[r.heldWeaponId] : null;
    r.swingFor = wpn ? SWING_SECONDS : BRAWL.swingSeconds;
    startNpcSwing(dojo, r, wpn?.name ?? null);
    r.sprite.setFrame(wpn ? POSE.WIND_UP : POSE.STRIKE).setFlipX(dojo.player.x < r.sprite.x);
    const hitter = gameState.getWrestler(r.wrestlerId);
    const dmg = npcBlowDamage(hitter ? hitter.strike * injuryStrength(hitter) : 20, wpn?.brutality);
    if (dojo.playerAttackAnimTimer <= 0) {
      dojo.playerAttackAnimTimer = BRAWL.swingSeconds;
      dojo.playerSwing = null;
      dojo.player.setFrame(POSE.HURT);
    }
    if (wpn) {
      r.heldWeaponId = null;
      gameState.setWrestlerEquippedWeapon(r.wrestlerId, null);
    }
    dojo.playerHp = Math.max(1, dojo.playerHp - dmg);
    sound.playSfx('sfx_hit');
    dojo.cameras.main.shake(100, 0.007);
    showOverworldFloat(
      dojo,
      dojo.player.x,
      dojo.player.y - 95 * dojo.people,
      `-${dmg}${wpn ? ` ${wpn.name.toUpperCase()}!` : '!'}`,
      '#ff4757'
    );
    dojo.game.events.emit('dojo-hud-refresh');

    // Allies jump in to protect the player!
    for (const ally of dojo.rovingWrestlers) {
      if (!r.isAlly && ally.isAlly && !ally.knockedOut && !ally.hostileTo) {
        ally.hostileTo = r.wrestlerId;
      }
    }

    if (!r.isAlly) return countScuffleBlow(dojo, r);
    if (r.isAlly && --r.owes <= 0) {
      r.owes = 0;
      r.hostileTo = null;
      say(dojo, r.sprite, banter('even'));
    }
  }
  return false;
}

/** Two men on the map going at each other. */
export function tradeBlows(dojo: RoversDojo, r: RovingWrestlerEntity, foe: RovingWrestlerEntity): void {
  if (!roverCombatReady(r) || !roverHittable(foe)) return;
  const dFoe = Phaser.Math.Distance.Between(r.sprite.x, r.sprite.y, foe.sprite.x, foe.sprite.y);
  if (dFoe <= 64 && r.attackCooldown <= 0) {
    r.attackCooldown = 1.05;
    const swung = r.heldWeaponId ? (WEAPON_CATALOG[r.heldWeaponId]?.name ?? null) : null;
    r.swingFor = swung ? SWING_SECONDS : BRAWL.swingSeconds;
    startNpcSwing(dojo, r, swung);
    r.sprite.setFrame(swung ? POSE.WIND_UP : POSE.STRIKE).setFlipX(foe.sprite.x < r.sprite.x);
    const wpn = r.heldWeaponId ? WEAPON_CATALOG[r.heldWeaponId] : null;
    const dmg = wpn ? 22 + wpn.brutality * 3 : r.isAlly ? 16 : 12;
    if (wpn) {
      r.heldWeaponId = null;
      gameState.setWrestlerEquippedWeapon(r.wrestlerId, null);
    }
    applyOverworldDamageToEntity(
      dojo,
      foe,
      dmg,
      wpn ? wpn.name.toUpperCase() : r.isAlly ? 'ALLY HIT!' : 'BRAWL!',
      r.isAlly ? '#2ed573' : '#ff8a47',
      r.sprite.x,
      r.wrestlerId
    );
    if (r.isAlly && !foe.isAlly) countScuffleBlow(dojo, foe);
  }
}

export function walkRover(
  dojo: RoversDojo,
  r: RovingWrestlerEntity,
  { desiredX, desiredY, moveSpeed }: Heading,
  dt: number
): void {
  const dx = desiredX - r.sprite.x;
  const dy = desiredY - r.sprite.y;
  const dist = Math.hypot(dx, dy);

  if (!r.isAlly && !r.hostileTo && r.pauseTimer > 0) {
    r.pauseTimer -= dt;
    r.sprite.setFrame(0);
  } else if (r.swingFor > 0) {
    // Hold the punch long enough to see it
  } else if (dist > (r.isAlly && !r.hostileTo ? 22 * dojo.fit : r.hostileTo ? 54 * dojo.fit : 10)) {
    const nx = dx / dist;
    const ny = dy / dist;
    const minY = dojo.currentRoom === 'streets' ? 240 : 260;
    const nextX = Phaser.Math.Clamp(r.sprite.x + nx * moveSpeed * dojo.pace * dt, 62, WORLD_W - 62);
    const nextY = Phaser.Math.Clamp(r.sprite.y + ny * moveSpeed * dojo.pace * dt, minY, WORLD_H - 48);
    r.sprite.setPosition(nextX, nextY);
    r.shadow.setPosition(nextX, solesY(r.sprite, nextY));
    r.label.setPosition(nextX, nextY - 124 * dojo.people);
    r.sprite.setDepth(nextY);
    r.shadow.setDepth(nextY - 1);

    if (nx < -0.06) r.sprite.setFlipX(true);
    else if (nx > 0.06) r.sprite.setFlipX(false);

    r.walkPhase += dt * 7.5;
    r.sprite.setFrame(walkFrame(r.walkPhase));
  } else {
    if (!r.isAlly && !r.hostileTo) {
      const next = pickRovingWaypoint(dojo);
      r.targetX = next.x;
      r.targetY = next.y;
      r.pauseTimer = 0.6 + Math.random() * 1.2;
    }
    r.sprite.setFrame(0);
  }
}
