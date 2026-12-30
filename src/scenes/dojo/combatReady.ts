// Combat only involves actors whose painted bodies and required poses are ready.
import { wrestlerFramesReady } from '../../systems/characterRenderer';
import { POSE } from '../../systems/paperDoll';
import type { RovingWrestlerEntity } from './types';

const PLAYER_ATTACK_POSES = [POSE.STRIKE, POSE.KICK, POSE.WIND_UP, POSE.HURT];
const NPC_ATTACK_POSES = [POSE.STRIKE, POSE.WIND_UP, POSE.HURT];
const HURT_POSES = [POSE.HURT];

interface ActorLike {
  ready?: boolean;
  sprite?: { active?: boolean; texture?: { key?: string } };
}

interface PlayerLike {
  playerReady?: boolean;
  player?: { active?: boolean; texture?: { key?: string } };
}

function actorReady(actor: ActorLike | undefined, poses: number[]): boolean {
  if (!actor) return false;
  if (actor.ready === false || actor.sprite?.active === false) return false;
  return wrestlerFramesReady(actor.sprite?.texture?.key ?? '', poses);
}

function playerPosesReady(dojo: PlayerLike, poses: number[]): boolean {
  if (dojo.playerReady === false || dojo.player?.active === false) return false;
  return wrestlerFramesReady(dojo.player?.texture?.key ?? '', poses);
}

export function playerCombatReady(dojo: PlayerLike): boolean {
  return playerPosesReady(dojo, PLAYER_ATTACK_POSES);
}

export function playerHittable(dojo: PlayerLike): boolean {
  return playerPosesReady(dojo, HURT_POSES);
}

export function roverCombatReady(rover: RovingWrestlerEntity): boolean {
  return actorReady(rover, NPC_ATTACK_POSES);
}

export function roverHittable(rover: RovingWrestlerEntity): boolean {
  return actorReady(rover, HURT_POSES);
}

export function roverBodyReady(rover: RovingWrestlerEntity): boolean {
  return rover.ready !== false && rover.sprite?.active !== false;
}
