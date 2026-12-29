import {
  add,
  cross,
  dot,
  scale,
  sub,
  unit,
  type Vec,
} from "../../src/data/moveFile/vec";
export type View = "front" | "side" | "top" | "behind" | "orbit";
const CENTER: Vec = [0, 1.05, 0];
const HALF = 2.2;
export function cameraAxes(view: View, yaw: number, pitch: number) {
  const back: Vec =
    view === "front"
      ? [1, 0, 0]
      : view === "behind"
        ? [-1, 0, 0]
        : view === "side"
          ? [0, 0, 1]
          : view === "top"
            ? [0, 1, 0.00001]
            : [
                Math.sin(yaw) * Math.cos(pitch),
                Math.sin(pitch),
                Math.cos(yaw) * Math.cos(pitch),
              ];
  const normal = unit(back);
  const right = unit(cross([0, 1, 0], normal));
  const up = cross(normal, right);
  return {
    right,
    up,
    position: add(CENTER, scale(normal, 9)),
    center: CENTER,
    half: HALF,
  };
}
export function project(
  point: Vec,
  axes: ReturnType<typeof cameraAxes>,
  width: number,
  height: number,
) {
  const local = sub(point, axes.center),
    pixels = height / (2 * axes.half);
  return [
    width / 2 + dot(local, axes.right) * pixels,
    height / 2 - dot(local, axes.up) * pixels,
  ];
}
export function dragWorld(
  start: Vec,
  axes: ReturnType<typeof cameraAxes>,
  dx: number,
  dy: number,
  height: number,
): Vec {
  const metres = (2 * axes.half) / height;
  return add(
    start,
    add(scale(axes.right, dx * metres), scale(axes.up, -dy * metres)),
  );
}
