// Blows on the map: the player's attacks, damage, and going down.
import { solesY } from '../shadow';
import Phaser from 'phaser';
import { banter } from '../../data/banter';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { BRAWL, fightsAllowed, recordBlow } from '../../systems/brawl';
import { SWING_SECONDS } from '../heldOnMap';
import { gameState } from '../../systems/gameState';
import { injuryStrength } from '../../systems/injuries';
import { POSE } from '../../systems/paperDoll';
import { recordOverworldAssist } from '../../systems/relationships';
import { evaluateNpcDecision } from '../../systems/worldSimulation';
import type { OverworldPostFightData, OverworldRoomId } from '../../types';
import { type RovingWrestlerEntity, WORLD_W } from './types';
import { pickupGroundWeaponEntity } from './mapWeapons';
import { say } from './encounters';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type MapFightDojo = Pick<
  DojoScene,
  | 'activeInfighting'
  | 'add'
  | 'balloon'
  | 'cameras'
  | 'celebrateEffect'
  | 'currentRoom'
  | 'encounterCooldown'
  | 'fit'
  | 'game'
  | 'groundWeapons'
  | 'infightingTimer'
  | 'mapManager'
  | 'modalOpen'
  | 'moveTarget'
  | 'nearestTarget'
  | 'npcWeapons'
  | 'people'
  | 'phaserScene'
  | 'player'
  | 'playerAttackAnimTimer'
  | 'playerAttackCooldown'
  | 'playerDownFor'
  | 'playerHp'
  | 'playerMaxHp'
  | 'playerSwing'
  | 'playerWeapon'
  | 'rovingWrestlers'
  | 'switchRoom'
  | 'talkTargetId'
  | 'targetWrestlerId'
  | 'time'
  | 'tweens'
>;

export function showOverworldFloat(dojo: MapFightDojo, x: number, y: number, text: string, color: string): void {
  const txt = dojo.add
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
  dojo.tweens.add({
    targets: txt,
    y: y - 34,
    alpha: 0,
    duration: 850,
    ease: 'Cubic.easeOut',
    onComplete: () => txt.destroy(),
  });
}

/** You lost the brawl: you go down where you stood, he robs you and says so, and then you get up. */
export function knockOutPlayer(dojo: MapFightDojo, by: RovingWrestlerEntity): void {
  const lost = Math.min(gameState.data.cash, BRAWL.robbed);
  gameState.data.cash -= lost;
  dojo.playerHp = Math.round(dojo.playerMaxHp * BRAWL.wakeHealth);
  dojo.playerDownFor = BRAWL.floorSeconds;
  dojo.moveTarget = null;
  dojo.targetWrestlerId = null;
  dojo.player.setFrame(POSE.FLAT);
  by.sprite.setFrame(POSE.TAUNT);
  sound.playSfx('sfx_slam');
  // The fight is over for everybody
  for (const r of dojo.rovingWrestlers) {
    r.hostileTo = null;
    r.owes = 0;
  }
  const name = WRESTLER_TEMPLATES[by.wrestlerId]?.name ?? 'He';
  say(dojo, by.sprite, banter('standover'), BRAWL.floorSeconds * 1000);
  if (lost > 0) showOverworldFloat(dojo, dojo.player.x, dojo.player.y - 40 * dojo.people, `-$${lost}`, '#ff4757');
  dojo.game.events.emit('dojo-news', `${name} knocked you out${lost > 0 ? ` and took $${lost}` : ''}!`);
  dojo.game.events.emit('dojo-hud-refresh');
}

/**
 * Direct Overworld Combat: Punch (J), Kick (K), or Wield/Swing Weapon (L)!
 */
export function performOverworldAttack(dojo: MapFightDojo, mode: 'punch' | 'kick' | 'weapon'): void {
  if (!fightsAllowed(dojo.currentRoom)) return;
  if (dojo.modalOpen || gameState.screen !== 'playing' || !dojo.player || dojo.playerDownFor > 0) return;
  if (dojo.playerAttackCooldown > 0) return;

  // If pressing Weapon (L) near a ground weapon while unarmed, pick it up!
  if (mode === 'weapon' && !gameState.getEquippedWeapon()) {
    const nearGw = dojo.groundWeapons.find(
      (gw) => Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, gw.x, gw.y) <= 85
    );
    if (nearGw) {
      pickupGroundWeaponEntity(dojo, nearGw);
      return;
    }
    showOverworldFloat(
      dojo,
      dojo.player.x,
      dojo.player.y - 95 * dojo.people,
      'NO WEAPON! PICK ONE UP OR BUY!',
      '#ff8a47'
    );
    return;
  }

  const equipped = mode === 'weapon' ? gameState.getEquippedWeapon() : null;
  if (mode === 'weapon' && !equipped) return;

  dojo.playerAttackCooldown = mode === 'kick' ? 0.42 : mode === 'weapon' ? 0.5 : 0.3;
  dojo.playerSwing = equipped?.def.name ?? null;
  dojo.playerAttackAnimTimer = equipped ? SWING_SECONDS : 0.22;
  dojo.player.setFrame(equipped ? POSE.WIND_UP : mode === 'kick' ? POSE.KICK : POSE.STRIKE);

  const dir = dojo.player.flipX ? -1 : 1;
  const reach = (mode === 'weapon' ? 105 : mode === 'kick' ? 92 : 78) * dojo.fit;
  const lead = gameState.getLeadWrestler();
  const strength = lead.strike * injuryStrength(lead);

  // Find closest non-jailed, non-KO'd target in range (preferring enemies over allies, but two-way street!)
  let bestTarget: RovingWrestlerEntity | null = null;
  let bestDist = Infinity;
  for (const r of dojo.rovingWrestlers) {
    if (r.isJailed || r.knockedOut) continue;
    const d = Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, r.sprite.x, r.sprite.y);
    if (d > reach) continue;
    // Your own men are only hit when nobody else is in reach
    const better =
      !bestTarget ||
      (bestTarget.isAlly && !r.isAlly) ||
      (Boolean(bestTarget.isAlly) === Boolean(r.isAlly) && d < bestDist);
    if (better) {
      bestTarget = r;
      bestDist = d;
    }
  }

  if (!bestTarget) {
    sound.playSfx('sfx_menu_move');
    showOverworldFloat(
      dojo,
      dojo.player.x + dir * 24,
      dojo.player.y - 72 * dojo.people,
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
      showOverworldFloat(
        dojo,
        dojo.player.x,
        dojo.player.y - 110,
        `${equipped.def.name.toUpperCase()} BROKE!`,
        '#ff8a47'
      );
    }
    dojo.game.events.emit('dojo-hud-refresh');
  }

  const wasUnprovoked = !bestTarget.hostileTo;
  if (wasUnprovoked) {
    gameState.adjustMorality(mode === 'weapon' ? -6 : -4);
    dojo.game.events.emit('dojo-hud-refresh');
  }

  if (bestTarget.isAlly) {
    if (wasUnprovoked) bestTarget.owes = BRAWL.stablemateGetsBack;
    gameState.adjustMorality(
      -8,
      `Struck your own stablemate ${WRESTLER_TEMPLATES[bestTarget.wrestlerId]?.name ?? ''}!`
    );
  }

  applyOverworldDamageToEntity(dojo, bestTarget, dmg, label, color, dojo.player.x, 'player');

  // Roaming stablemates evaluate their morality before joining an unprovoked attack!
  if (!bestTarget.isAlly && !bestTarget.knockedOut) {
    const leadId = gameState.data.rosterIds[0];
    for (const ally of dojo.rovingWrestlers) {
      if (ally.isAlly && !ally.knockedOut && !ally.hostileTo) {
        const allyState = gameState.getWrestler(ally.wrestlerId);
        if (wasUnprovoked && allyState) {
          const decision = evaluateNpcDecision(allyState, 'join_unprovoked_attack');
          if (!decision.willing) {
            showOverworldFloat(dojo, ally.sprite.x, ally.sprite.y - 102, "I WON'T JUMP THEM!", '#38d9ff');
            continue;
          }
        }
        ally.hostileTo = bestTarget.wrestlerId;
        recordOverworldAssist(gameState.data, ally.wrestlerId, leadId, 'Assisted captain in overworld brawl');
      }
    }
    // Two-way street: rival stablemates also rally to defend their attacked teammate!
    if (bestTarget.stableId) {
      for (const rival of dojo.rovingWrestlers) {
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
          showOverworldFloat(dojo, rival.sprite.x, rival.sprite.y - 102, 'BACK OFF MY CREW!', '#ff6b6b');
        }
      }
    }
  }
}

export function applyOverworldDamageToEntity(
  dojo: MapFightDojo,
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
    const blow = recordBlow(gameState.data, realAttackerId, target.wrestlerId, dojo.currentRoom);
    if (wasCalm && target.hp > 0) say(dojo, target.sprite, banter(blow.sameStable ? 'stablemate' : 'fightback'));
    if (blow.sameStable)
      showOverworldFloat(dojo, target.sprite.x, target.sprite.y - 70 * dojo.people, 'LOYALTY DOWN', '#ff8a47');
  }

  // Stablemates defend attacked teammates too!
  if (target.isAlly && attackerId !== 'player') {
    for (const ally of dojo.rovingWrestlers) {
      if (ally.isAlly && ally.wrestlerId !== target.wrestlerId && !ally.knockedOut && !ally.hostileTo) {
        ally.hostileTo = attackerId;
        recordOverworldAssist(gameState.data, ally.wrestlerId, target.wrestlerId, 'Defended teammate in overworld');
      }
    }
  }

  sound.playSfx(dmg >= 35 ? 'sfx_slam' : 'sfx_hit');
  dojo.cameras.main.shake(dmg >= 35 ? 160 : 90, dmg >= 35 ? 0.01 : 0.005);

  const knockDir = target.sprite.x >= attackerX ? 1 : -1;
  const nextX = Phaser.Math.Clamp(
    target.sprite.x + knockDir * (braced ? 0 : dmg >= 35 ? 30 : 16) * dojo.fit,
    62,
    WORLD_W - 62
  );
  target.sprite.setPosition(nextX, target.sprite.y);
  if (target.swingFor <= 0) target.sprite.setFrame(POSE.HURT);
  target.shadow.setPosition(nextX, solesY(target.sprite, target.sprite.y));
  target.label.setPosition(nextX, target.sprite.y - 124 * dojo.people);
  target.sprite.setTint(0xff8a8a);
  dojo.time.delayedCall(110, () => {
    if (target.sprite.active) {
      target.sprite.clearTint();
    }
  });

  dojo.celebrateEffect(target.sprite.x, target.sprite.y);
  showOverworldFloat(dojo, target.sprite.x, target.sprite.y - 95 * dojo.people, `-${dmg} ${label}`, color);
  updateEntityHpBar(dojo, target);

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
    for (const other of dojo.rovingWrestlers) {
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
        roomId: dojo.currentRoom,
        robCash: robCashMap[dojo.currentRoom] ?? 55,
        arrestRisk: Math.min(
          0.85,
          Math.max(
            0.12,
            (riskMap[dojo.currentRoom] ?? 0.3) +
              gameState.data.wantedLevel * 0.05 -
              gameState.data.ruleBreakerLevel * 0.04
          )
        ),
      };
      target.recoverIn = 8;
      dojo.game.events.emit('dojo-post-fight', postData);
    } else {
      target.recoverIn = 6;
    }
  }
}

export function updateEntityHpBar(dojo: MapFightDojo, r: RovingWrestlerEntity): void {
  const show = !r.isJailed && !r.knockedOut && (r.hp < r.maxHp || Boolean(r.hostileTo));
  r.hpBarBg
    .setVisible(show)
    .setPosition(r.sprite.x, r.sprite.y - 90 * dojo.people)
    .setDepth(904);
  const pct = Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
  r.hpBarFill
    .setVisible(show)
    .setPosition(r.sprite.x - 20, r.sprite.y - 90 * dojo.people)
    .setDisplaySize(Math.max(1, Math.round(40 * pct)), 5)
    .setFillStyle(r.isAlly ? 0x2ed573 : pct < 0.35 ? 0xff4757 : 0xffd447)
    .setDepth(905);
}
