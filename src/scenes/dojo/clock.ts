// What runs down or comes round as time passes on the map.
import { gameState } from '../../systems/gameState';
import { inHospital } from '../../systems/hospital';
import { pitchToMake } from '../../systems/stablePitch';
import type { RovingAltercation } from '../../types';
import { tickCopChase, type CopChaseDojo } from './copChase';
import { maybeTriggerTwoWayBrawl, type EncountersDojo } from './encounters';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type ClockDojo = Pick<
  DojoScene,
  | 'encounterCooldown'
  | 'game'
  | 'infightingTimer'
  | 'jailHudTick'
  | 'overworldFluxTimer'
  | 'playerAttackAnimTimer'
  | 'playerAttackCooldown'
  | 'refreshRovingLabels'
  | 'releaseFromCell'
> &
  EncountersDojo &
  CopChaseDojo;

export function tickSentence(dojo: ClockDojo, dt: number): void {
  const released = gameState.tickJailSentence(dt);
  if (released) {
    dojo.releaseFromCell();
    dojo.game.events.emit('dojo-hud-refresh');
  } else if (gameState.data.inJail) {
    dojo.jailHudTick += dt;
    if (dojo.jailHudTick >= 1.0) {
      dojo.jailHudTick = 0;
      dojo.game.events.emit('dojo-hud-refresh');
    }
  } else if (gameState.data.pendingDoubleCrossId && gameState.canTriggerPendingDoubleCross()) {
    dojo.game.events.emit('dojo-hud-refresh');
  }
}

export function tickTimers(dojo: ClockDojo, dt: number): void {
  if (dojo.encounterCooldown > 0) {
    dojo.encounterCooldown = Math.max(0, dojo.encounterCooldown - dt);
  }
  if (dojo.playerAttackCooldown > 0) {
    dojo.playerAttackCooldown = Math.max(0, dojo.playerAttackCooldown - dt);
  }
  if (dojo.playerAttackAnimTimer > 0) {
    dojo.playerAttackAnimTimer = Math.max(0, dojo.playerAttackAnimTimer - dt);
  }
}

/** A stable whose man ran in for you comes to make its pitch. */
function hearPitch(dojo: ClockDojo): void {
  const isAway = (id: string) => gameState.isWrestlerJailed(id) || inHospital(gameState.data, id);
  const pitch = pitchToMake(gameState.data, isAway);
  if (!pitch) return;
  const altercation: RovingAltercation = { ...pitch, kind: 'stable_pitch' };
  dojo.game.events.emit('dojo-wrestler-altercation', altercation);
}

export function tickWorldEvents(dojo: ClockDojo, dt: number): void {
  tickCopChase(dojo, dt);
  hearPitch(dojo);

  // Periodic overworld rival clashes & two-way brawls / infighting
  dojo.overworldFluxTimer += dt;
  if (dojo.overworldFluxTimer >= 14) {
    dojo.overworldFluxTimer = 0;
    const headline = gameState.simulateOverworldRivalClash();
    dojo.refreshRovingLabels();
    if (headline) {
      dojo.game.events.emit('dojo-news', headline);
    }
  }

  dojo.infightingTimer -= dt;
  if (dojo.infightingTimer <= 0) {
    dojo.infightingTimer = 15 + Math.random() * 8;
    maybeTriggerTwoWayBrawl(dojo);
  }
}
