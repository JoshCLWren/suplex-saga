// Cops on your heels after a jailbreak: they are not part of the crowd, so there is nothing to talk to or hit.
import Phaser from 'phaser';
import { ALL_WRESTLER_LIST } from '../../data/roster';
import { sound } from '../../systems/audio';
import { ensureWrestlerTexture, WRESTLER_SPRITE_UNIT } from '../../systems/characterRenderer';
import { gameState } from '../../systems/gameState';
import { CHASE_ROOMS, chaseStep, MANHUNT, settleManhunt } from '../../systems/manhunt';
import { dressedAsCop, walkFrame } from '../../systems/paperDoll';
import type { OverworldRoomId } from '../../types';
import { addShadow, solesY } from '../shadow';
import { showOverworldFloat, type FloatTextDojo } from './floatText';
import { WORLD_W, WORLD_H } from './types';
import type { DojoScene } from '../DojoScene';

/** All this module may touch of the scene. */
export type CopChaseDojo = Pick<
  DojoScene,
  'currentRoom' | 'fit' | 'game' | 'pace' | 'people' | 'phaserScene' | 'player' | 'switchRoom'
> &
  FloatTextDojo;

interface Cop {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  phase: number;
}
interface Chase {
  room: OverworldRoomId;
  cops: Cop[];
  wait: number;
}

const chases = new WeakMap<CopChaseDojo, Chase>();

/** Where they come from: the foot of the room and one side, so the way to the doors along a street stays open. */
const SPOTS = [
  { x: 70, y: WORLD_H - 60 },
  { x: WORLD_W - 70, y: WORLD_H - 60 },
  { x: WORLD_W - 70, y: 400 },
];

export function tickCopChase(dojo: CopChaseDojo, dt: number): void {
  const ended = settleManhunt(gameState.data, dojo.currentRoom);
  if (ended === 'home') {
    dojo.game.events.emit('dojo-news', 'You made it back to the gym. The cops have lost you.');
    void gameState.saveNow();
  }
  let chase = chases.get(dojo);
  const here = Boolean(gameState.data.manhunt) && CHASE_ROOMS.includes(dojo.currentRoom);
  // A scene restart destroys the sprites under us
  if (chase && (!here || chase.room !== dojo.currentRoom || !chase.cops[0]?.sprite.active)) {
    for (const c of chase.cops) {
      c.sprite.destroy();
      c.shadow.destroy();
      c.label.destroy();
    }
    chases.delete(dojo);
    chase = undefined;
  }
  if (!here) return;
  if (!chase) {
    chase = { room: dojo.currentRoom, cops: spawnCops(dojo), wait: MANHUNT.noticeSeconds };
    chases.set(dojo, chase);
    const first = chase.cops[0]?.sprite;
    if (first) showOverworldFloat(dojo, first.x, first.y - 112 * dojo.people, 'STOP! POLICE!', '#38d9ff');
    sound.playSfx('sfx_bell');
  }
  if (chase.wait > 0) {
    chase.wait -= dt;
    return;
  }
  for (const c of chase.cops) {
    const s = c.sprite;
    const step = chaseStep(s, dojo.player, MANHUNT.speed * dojo.pace * dt, MANHUNT.reach * dojo.fit);
    if (Math.abs(step.x - s.x) > 0.1) s.setFlipX(step.x < s.x);
    c.phase += dt * 7.5;
    s.setPosition(step.x, step.y).setFrame(walkFrame(c.phase)).setDepth(step.y);
    c.shadow.setPosition(step.x, solesY(s, step.y)).setDepth(step.y - 1);
    c.label.setPosition(step.x, step.y - 124 * dojo.people);
    if (step.caught) {
      arrest(dojo);
      return;
    }
  }
}

function arrest(dojo: CopChaseDojo): void {
  gameState.imprisonPlayer('Caught after a jailbreak');
  dojo.switchRoom('jail');
  dojo.game.events.emit('dojo-news', 'CAUGHT! The cops hauled you back to a cell.');
  dojo.game.events.emit('dojo-hud-refresh');
}

function spawnCops(dojo: CopChaseDojo): Cop[] {
  // Men who are not in your stable, in the uniform the desk officers wear
  const men = ALL_WRESTLER_LIST.filter((w) => !gameState.data.rosterIds.includes(w.id)).slice(40, 40 + SPOTS.length);
  return men.map((man, i) => {
    const key = `cop_${man.id}`;
    const uniform = dressedAsCop({ ...man.appearance, primaryColor: '#1d4ed8', secondaryColor: '#0f172a' });
    ensureWrestlerTexture(dojo.phaserScene, key, uniform, undefined, true, false);
    const at = SPOTS[i];
    const sprite = dojo.add
      .sprite(at.x, at.y, key, 0)
      .setOrigin(0.5, 1)
      .setScale(Phaser.Math.Clamp(0.82 * (man.heightScale ?? 1), 0.7, 1.02) * WRESTLER_SPRITE_UNIT * dojo.people)
      .setFlipX(at.x >= WORLD_W / 2)
      .setDepth(at.y);
    const shadow = addShadow(dojo.phaserScene, at.x, at.y)
      .setDisplaySize(56 * dojo.people, 17 * dojo.people)
      .setDepth(at.y - 1);
    shadow.setY(solesY(sprite, at.y));
    const label = dojo.add
      .text(at.x, at.y - 124 * dojo.people, 'POLICE', {
        fontFamily: 'ChakraPetch, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        backgroundColor: '#1d4ed8e8',
        padding: { x: 7, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(905);
    return { sprite, shadow, label, phase: i * 1.1 };
  });
}
