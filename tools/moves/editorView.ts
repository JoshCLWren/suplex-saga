import { MATCH_VIEW_DIRECTION } from '../../src/scenes/three/matchAngle';
import { add, cross, dot, scale, sub, unit, type Vec } from '../../src/data/moveFile/vec';
export type View = 'front' | 'side' | 'top' | 'behind' | 'orbit' | 'match';
const CENTER: Vec = [0, 1.05, 0];
const HALF = 1.2;
export function cameraAxes(view: View, yaw: number, pitch: number, center: Vec = CENTER, half = HALF) {
  const back: Vec =
    view === 'match'
      ? MATCH_VIEW_DIRECTION
      : view === 'front'
        ? [1, 0.18, 0]
        : view === 'behind'
          ? [-7, 2, 5]
          : view === 'side'
            ? [0, 0.18, 1]
            : view === 'top'
              ? [0, 1, 0.00001]
              : [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
  const normal = unit(back);
  const right = unit(cross([0, 1, 0], normal));
  const up = cross(normal, right);
  return {
    right,
    up,
    position: add(center, scale(normal, 40)),
    center,
    half,
  };
}
export function project(point: Vec, axes: ReturnType<typeof cameraAxes>, width: number, height: number) {
  const local = sub(point, axes.center),
    pixels = height / (2 * axes.half);
  return [width / 2 + dot(local, axes.right) * pixels, height / 2 - dot(local, axes.up) * pixels];
}
export function dragWorld(
  start: Vec,
  axes: ReturnType<typeof cameraAxes>,
  dx: number,
  dy: number,
  height: number
): Vec {
  const metres = (2 * axes.half) / height;
  return add(start, add(scale(axes.right, dx * metres), scale(axes.up, -dy * metres)));
}

/** Fit the whole posed result, not the arena. Use one framing for the whole playback. */
export function fitView(view: View, yaw: number, pitch: number, points: readonly Vec[], width: number, height: number) {
  const axes = cameraAxes(view, yaw, pitch);
  if (!points.length) return axes;
  const x = points.map((p) => dot(p, axes.right));
  const y = points.map((p) => dot(p, axes.up));
  const bounds = (values: number[]) => [Math.min(...values), Math.max(...values)];
  const [xmin, xmax] = bounds(x),
    [ymin, ymax] = bounds(y);
  const normal = cross(axes.right, axes.up);
  const depths = points.map((p) => dot(p, normal));
  const [zmin, zmax] = bounds(depths);
  const center = add(
    add(scale(axes.right, (xmin + xmax) / 2), scale(axes.up, (ymin + ymax) / 2)),
    scale(normal, (zmin + zmax) / 2)
  );
  const half = Math.max(0.4, ((ymax - ymin) / 2 + 0.15) * 1.12, ((((xmax - xmin) / 2 + 0.15) * height) / width) * 1.12);
  return cameraAxes(view, yaw, pitch, center, half);
}

/** Offset coincident pointer targets deterministically. Their real target positions do not change. */
export function separateDots(points: readonly (readonly number[])[], gap = 19): number[][] {
  const placed: number[][] = [];
  for (const [x, y] of points) {
    let candidate = [x, y];
    for (let i = 0; placed.some((p) => Math.hypot(p[0] - candidate[0], p[1] - candidate[1]) < gap) && i < 100; i++) {
      const angle = i * 2.3999632297;
      const radius = gap * Math.sqrt(i + 1);
      candidate = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
    }
    placed.push(candidate);
  }
  return placed;
}
