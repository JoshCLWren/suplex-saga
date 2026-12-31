import { matches, problemsIn } from '../moveFile/schema';
import { arena, type Arena } from './arena';
import { solveProjection } from './projection';

export type ReadArena = { ok: true; arena: Arena } | { ok: false; problems: string[] };
export function readArena(value: unknown): ReadArena {
  if (!matches(arena, value)) return { ok: false, problems: problemsIn(arena.spec, value, 'arena') };
  const { view, model, camera, layout, art, authoring, materials, details, lighting, backdrop } = value;
  const problems: string[] = [];
  const need = (condition: boolean, message: string) => {
    if (!condition) problems.push('arena.' + message);
  };
  need(
    Number.isInteger(view.width) && Number.isInteger(view.height) && Number.isInteger(camera.renderScale),
    'view: image dimensions and renderScale must be integer pixels.'
  );
  need(
    view.matCentreY - view.matDepth / 2 >= 0 && view.matCentreY + view.matDepth / 2 <= 1,
    'view: reference mat depth must fit the normalized image.'
  );
  need(
    view.matHalf <= Math.min(model.postX, model.postZ),
    'view.matHalf: the reference mat must fit inside the ring posts.'
  );
  need(
    model.platformWidth > 2 * model.postX && model.platformDepth > 2 * model.postZ,
    'model: platform must extend beyond all four posts.'
  );
  const h = model.ropeHeights;
  need(
    h.bottom < h.middle && h.middle < h.top && h.top < model.postHeight,
    'model.ropeHeights: bottom < middle < top < postHeight.'
  );
  need(
    h.top + model.padTrimOffset + model.padTrimHeight / 2 <= model.postHeight,
    'model.padTrimHeight: the highest trim must not exceed the post height.'
  );
  need(
    model.padInset < Math.min(model.postX, model.postZ),
    'model.padInset: the corner pad must remain inside the post span.'
  );
  need(
    camera.nearPlane + Math.hypot(model.postZ, model.postHeight) < camera.matDistance &&
      camera.matDistance + Math.hypot(model.postZ, model.postHeight) < camera.farPlane,
    'camera: clip planes must contain the entire ring at the authored mat distance.'
  );
  const projection = solveProjection(view, camera.matDistance);
  need(
    Object.values(projection).every(Number.isFinite) &&
      projection.cameraFov > 0 &&
      projection.cameraFov < 180 &&
      projection.cameraDistance > camera.nearPlane,
    'camera: reference mat anchors must admit a finite perspective projection.'
  );
  need(
    layout.nearRopeOpacity.active <= layout.nearRopeOpacity.idle,
    'layout.nearRopeOpacity: active ropes must not obscure the action more than idle ropes.'
  );
  need(new Set(Object.values(art).map((v) => v.key)).size === 3, 'art: layer keys must be unique.');
  need(
    authoring.cornerOffset < authoring.ropeHalf &&
      authoring.middleRope < authoring.topRope &&
      authoring.topRope < authoring.padTop &&
      authoring.padTop <= authoring.postHeight,
    'authoring: corner and ascending rope/pad/post heights must fit the reference ring.'
  );
  const p = details.platform;
  need(
    p.canvas.subtract < Math.min(model.platformWidth, model.platformDepth) &&
      p.hem.subtract < model.platformWidth &&
      p.stitching.heightSubtract < model.platformHeight,
    'details.platform: canvas, hem and stitch dimensions must remain positive.'
  );
  need(
    p.stitching.positions.every((x, i, a) => Math.abs(x) <= model.platformWidth / 2 && (i === 0 || x > a[i - 1])),
    'details.platform.stitching.positions: ordered, unique positions within platform width.'
  );
  need(
    details.ties.fractions.length > 0 && details.ties.fractions.every((x, i, a) => i === 0 || x > a[i - 1]),
    'details.ties.fractions: nonempty, ordered unique ties.'
  );
  const canvas = materials.canvas;
  need(
    Number.isInteger(canvas.size) &&
      Number.isInteger(canvas.seed) &&
      Number.isInteger(canvas.threadSize) &&
      canvas.threadSize % 2 === 0 &&
      canvas.threadSize <= canvas.size,
    'materials.canvas: size and seed must be integers; threadSize must be even and <= size.'
  );
  const amplitude = canvas.alternatingAmplitude + canvas.grainAmplitude;
  need(
    Object.values(canvas.base).every((v) => Number.isInteger(v) && v >= amplitude && v <= 255 - amplitude),
    'materials.canvas.base: integer channels must leave room for weave and grain.'
  );
  const shadow = lighting.key.shadow;
  need(
    Number.isInteger(shadow.size) && shadow.left < shadow.right && shadow.bottom < shadow.top,
    'lighting.key.shadow: positive integer map size and ordered bounds.'
  );
  need(
    new Set(backdrop.boxes.map((b) => b.id)).size === backdrop.boxes.length,
    'backdrop.boxes: decorative fixture IDs must be unique.'
  );
  return problems.length ? { ok: false, problems } : { ok: true, arena: value };
}
