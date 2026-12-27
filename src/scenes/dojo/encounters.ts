// Speaking to people, using stations, and trouble that starts by itself.
import Phaser from 'phaser';
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { fightsAllowed } from '../../systems/brawl';
import { gameState } from '../../systems/gameState';
import { getRelationshipReadonly } from '../../systems/relationships';
import { makeBalloon } from '../../ui/balloon';
import type { DojoInteractable, RovingWrestlerEntity } from './types';
import { showOverworldFloat } from './mapFight';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type EncountersDojo = Pick<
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

/** A speech balloon over somebody on the map. */
export function say(dojo: EncountersDojo, who: Phaser.GameObjects.Sprite, words: string, ms = 1300): void {
  dojo.balloon?.destroy();
  const cam = dojo.cameras.main;
  const made = makeBalloon(dojo.phaserScene, words, cam.zoom, (w, h) => {
    const half = w / 2 / cam.zoom + 4;
    const view = cam.worldView;
    const x = Phaser.Math.Clamp(who.x, view.left + half, Math.max(view.left + half, view.right - half));
    return { x, y: who.y - 104 - h / 2 / cam.zoom, tail: (who.x - x) * cam.zoom };
  }).setDepth(980);
  dojo.balloon = made;
  dojo.time.delayedCall(ms, () => {
    if (dojo.balloon === made) dojo.balloon = undefined;
    made.destroy();
  });
}

export function clearInfighting(dojo: EncountersDojo): void {
  if (dojo.activeInfighting) {
    const { fighterAId, fighterBId } = dojo.activeInfighting;
    for (const r of dojo.rovingWrestlers) {
      if (r.wrestlerId === fighterAId || r.wrestlerId === fighterBId) {
        r.hostileTo = null;
      }
    }
    dojo.activeInfighting = null;
    dojo.infightingTimer = 16;
    dojo.game.events.emit('dojo-infighting-cleared');
  }
}

/** Nearest man the player could speak to, including one he has just been fighting. */
export function findTalkTarget(dojo: EncountersDojo): RovingWrestlerEntity | null {
  let nearest: RovingWrestlerEntity | null = null;
  let nearestDist = 96;
  for (const r of dojo.rovingWrestlers) {
    if (r.isAlly || r.knockedOut || (r.hostileTo && r.hostileTo !== 'player')) continue;
    const d = Phaser.Math.Distance.Between(dojo.player.x, dojo.player.y, r.sprite.x, r.sprite.y);
    if (d < nearestDist) {
      nearest = r;
      nearestDist = d;
    }
  }
  return nearest;
}

export function setTalkTarget(dojo: EncountersDojo, r: RovingWrestlerEntity | null): void {
  const id = r?.wrestlerId ?? null;
  if (id === dojo.talkTargetId) return;
  dojo.talkTargetId = id;
  dojo.game.events.emit(
    'dojo-talk-target',
    r ? { id: r.wrestlerId, name: WRESTLER_TEMPLATES[r.wrestlerId]?.name ?? 'Him' } : null
  );
}

export function talkToNearest(dojo: EncountersDojo): void {
  const r = findTalkTarget(dojo);
  if (r) talkTo(dojo, r);
}

/** Talking ends the brawl, though the conversation itself can still lead to a match. */
export function talkTo(dojo: EncountersDojo, r: RovingWrestlerEntity): void {
  if (r.hostileTo === 'player') {
    r.hostileTo = null;
    for (const other of dojo.rovingWrestlers) {
      if (other.hostileTo === r.wrestlerId) other.hostileTo = null;
    }
  }
  triggerWrestlerAltercation(dojo, r);
}

export function getNearestInteractable(dojo: EncountersDojo): DojoInteractable | null {
  return dojo.nearestTarget;
}

export function triggerNearestInteract(dojo: EncountersDojo): void {
  if (dojo.nearestTarget && !dojo.modalOpen) {
    triggerInteract(dojo, dojo.nearestTarget);
  }
}

export function triggerInteract(dojo: EncountersDojo, item: DojoInteractable): void {
  sound.playSfx('sfx_menu_confirm');
  dojo.moveTarget = null;
  dojo.targetWrestlerId = null;
  if (item.kind === 'door' && item.targetRoom) {
    dojo.switchRoom(item.targetRoom);
    return;
  }
  dojo.game.events.emit('dojo-interact', item);
}

export function triggerWrestlerAltercation(dojo: EncountersDojo, r: RovingWrestlerEntity): void {
  if (dojo.modalOpen || gameState.screen !== 'playing') return;
  dojo.encounterCooldown = 5.0;
  dojo.moveTarget = null;
  dojo.targetWrestlerId = null;
  r.sprite.setFlipX(dojo.player.x < r.sprite.x);
  sound.playSfx('sfx_bell');
  if (gameState.data.inJail && gameState.data.jailSentence?.cellmateId === r.wrestlerId) {
    dojo.game.events.emit('dojo-jail-cellmate');
    return;
  }
  const altercation = gameState.buildRoomEncounter(r.wrestlerId, r.stableId, dojo.currentRoom, {
    isFan: r.isFan,
    isJailed: r.isJailed,
  });
  dojo.game.events.emit('dojo-wrestler-altercation', altercation);
}

export function maybeTriggerTwoWayBrawl(dojo: EncountersDojo): void {
  if (dojo.activeInfighting || !fightsAllowed(dojo.currentRoom)) return;
  const allies = dojo.rovingWrestlers.filter((r) => r.isAlly && !r.knockedOut && !r.hostileTo);
  const npcs = dojo.rovingWrestlers.filter((r) => !r.isAlly && !r.isJailed && !r.knockedOut && !r.hostileTo);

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
      dojo.activeInfighting = {
        fighterAId: a.wrestlerId,
        fighterBId: b.wrestlerId,
        isStableInfighting: true,
      };
      showOverworldFloat(dojo, a.sprite.x, a.sprite.y - 115, 'INFIGHTING!!', '#ff4757');
      dojo.game.events.emit(
        'dojo-news',
        `STABLE INFIGHTING! ${WRESTLER_TEMPLATES[a.wrestlerId]?.name} & ${WRESTLER_TEMPLATES[b.wrestlerId]?.name} are brawling! Intervene!`
      );
      dojo.game.events.emit('dojo-hud-refresh');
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
      showOverworldFloat(dojo, a.sprite.x, a.sprite.y - 110, 'OVERWORLD BRAWL!', '#ff8a47');
    }
  }
}
