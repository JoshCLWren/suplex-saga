import { canSpendStamina, debitStamina } from './turnStamina';
import { sound } from '../../systems/audio';
import { CLIMB_POST_STAMINA } from '../../systems/moveRules';
import { POSE } from '../../systems/paperDoll';
import { MATCH_STAGE_TURN } from '../three/matchAngle';
import { stagePixelsPerMetre } from '../three/modelScale';
import { pairGraphicsAvailable, pairScene, PAIR_FLOOR, PAIR_H, PAIR_W, PX_PER_METRE } from '../three/pairRenderer';
import { cornerX } from '../three/fromFile/pose';
import { restingSpot, setIdleExpression } from './posing';
import { walk, tween } from './timing';
import { climbMotion, cornerRoute, projectCorner } from './climbMotion';
import type { BasicTurnsBout } from './basicTurns';
import type { CombatUnit } from './types';

// Owner approved the contact poses; play this exact transition at a brisker rate.
export const CORNER_CLIMB_PLAYBACK_RATE = 1.4;

/** The actual model walks on the mat first, then climbs the physically anchored corner alone. */
export async function climbNativePost(bout: BasicTurnsBout, u: CombatUnit): Promise<void> {
  const sprite = u.sprite;
  if (!sprite) return;
  const scene = bout.phaserScene;
  const inward = u.team === 'player' ? 1 : -1;
  const metre = () => stagePixelsPerMetre(u.unitScale);
  const hp = u.hp;
  let stopped = false;
  let paid = false;
  let didClimb = false;
  const active = () =>
    !stopped && scene.sys.isActive() && sprite.active && !u.ko && !u.down && u.stance === 'up' && u.hp === hp;
  let stop!: () => void;
  const shutdown = new Promise<void>(
    (resolve) =>
      (stop = () => {
        stopped = true;
        resolve();
      })
  );
  scene.events.once('shutdown', stop);
  const canvas = document.createElement('canvas');
  canvas.width = PAIR_W;
  canvas.height = PAIR_H;
  const textureKey = `native_corner_${u.uid}`;
  let model: Awaited<ReturnType<typeof pairScene>> = null;
  let picture: ReturnType<typeof scene.add.image> | undefined;
  try {
    const first = cornerRoute(bout.stage.ring, inward, sprite.x, sprite.y, metre(), 0.63);
    if (!first || !canSpendStamina(u, CLIMB_POST_STAMINA)) return;
    const file = climbMotion(first.padHeight);
    model = await pairScene(canvas, file.id, u.appearance.model, null, { move: file, result: file.results[0] });
    if (!model || !active() || !pairGraphicsAvailable()) return;
    const cameraX = cornerX(file.category) * Math.cos(MATCH_STAGE_TURN);
    const start = model.draw(0, [0, 0], cameraX);
    const route = cornerRoute(bout.stage.ring, inward, sprite.x, sprite.y, metre(), start.a - cameraX);
    if (!route || !pairGraphicsAvailable()) return;
    // Match the actually projected first pose instead of snapping at the end of the approach.
    route.padHeight = first.padHeight;
    const project = (share: number) => projectCorner(route, bout.stage.ring, metre(), share);
    const entry = project(1);
    debitStamina(u, CLIMB_POST_STAMINA);
    paid = true;
    bout.logText = `${u.name} heads to the turnbuckle!`;
    bout.emitSnapshot();
    await Promise.race([
      walk(bout, u, entry.x, entry.y, undefined, false, (progress) =>
        active() ? project(progress) : { x: sprite.x, y: sprite.y }
      ),
      shutdown,
    ]);
    if (!active()) return;

    // A short, real-model typed solo motion uses planted feet and grips, not a sprite dragged into the air.
    const texture = scene.textures.addCanvas(textureKey, canvas);
    if (!texture) return;
    picture = scene.add
      .image(0, 0, textureKey)
      .setOrigin(0.5, 1 - (PAIR_FLOOR * PX_PER_METRE) / PAIR_H)
      .setDepth(1202);
    bout.logText = `${u.name} climbs the turnbuckle!`;
    bout.emitSnapshot();
    let lastDraw = -1;
    let hips = start.a;
    const draw = (share: number) => {
      if (!active() || !model || !picture || !pairGraphicsAvailable()) return;
      const at = project(1);
      const m = metre();
      const sample = share === 1 ? model.length : Math.floor((share * model.length) / 33) * 33;
      if (sample !== lastDraw) {
        hips = model.draw(sample, [0, 0], cameraX).a;
        if (!pairGraphicsAvailable()) return;
        texture.refresh();
        lastDraw = sample;
      }
      picture
        .setPosition(at.post, at.floor)
        .setScale(m / PX_PER_METRE)
        .setFlipX(inward < 0);
      sprite.setPosition(at.post + inward * (hips - cameraX) * m, at.floor).setVisible(false);
      u.shadow?.setPosition(sprite.x, at.floor);
      const ring = bout.stage.ring;
      const high = ring.postY - u.visibleHeight * 1.1;
      bout.stage.focus({
        x: (ring.left + ring.right) / 2,
        y: (high + at.floor) / 2,
        height: at.floor - high,
        minZoom: 0.5,
        fitX: [
          Math.min(ring.left, at.post - u.visibleHeight * 0.45),
          Math.max(ring.right, at.post + u.visibleHeight * 0.45),
        ],
      });
    };
    draw(0);
    await Promise.race([
      tween(bout, {
        targets: { share: 0 },
        share: 1,
        duration: model.length / CORNER_CLIMB_PLAYBACK_RATE,
        onUpdate: (t) => draw(t.progress),
      }),
      shutdown,
    ]);
    if (!active()) return;
    draw(1);
    if (lastDraw !== model.length) return;
    // Commit the perch only after the actual last native frame. Inward facing is shared with the dive.
    u.stance = 'top';
    sprite
      .setVisible(true)
      .setFlipX(inward < 0)
      .setFrame(POSE.IDLE);
    const rest = restingSpot(bout, u);
    sprite.setPosition(rest.x, rest.y);
    // Copy that exact authored final frame. The transient native scene can be disposed; only its pixels remain.
    const staticPose = document.createElement('canvas');
    staticPose.width = PAIR_W;
    staticPose.height = PAIR_H;
    const ctx = staticPose.getContext('2d');
    if (ctx) {
      ctx.drawImage(canvas, 0, 0);
      bout.stage.retainPerch(u, staticPose, inward, route.padHeight);
    }
    didClimb = true;
    sound.playSfx('sfx_crowd_pop', { volume: 0.5 });
  } catch (error) {
    console.error('Could not play corner climb:', error);
  } finally {
    scene.events.off('shutdown', stop);
    picture?.destroy();
    if (picture && scene.textures.exists(textureKey)) scene.textures.remove(textureKey);
    model?.dispose();
    if (!stopped && scene.sys.isActive() && sprite.active) {
      sprite.setVisible(true);
      bout.stage.focus(null);
      setIdleExpression(u);
      if (!didClimb) bout.logText = paid ? `${u.name}'s climb is interrupted.` : 'Could not prepare the corner climb.';
      bout.emitSnapshot();
      if (paid || u.team === 'rival') bout.time.delayedCall(260, () => bout.advanceTurn());
      else {
        bout.phase = 'player_menu';
        bout.emitSnapshot();
      }
    }
  }
}
