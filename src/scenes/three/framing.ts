// How the match camera frames the ring: the normal view, the wider tag view and special move views.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { STYLE } from './style';

export interface FrameView {
  top: number;
  bottom: number;
  width: number;
}

export const FOV = 32;
const VERTICAL_SPAN = 2.5;
const HORIZONTAL_SPAN = 2.85;
// Tag matches show the far corners too, so the partners on the apron fit beside the two men in the ring.
const TAG_HORIZONTAL_SPAN = 5.1;
// Top Rope Splash spans the turnbuckle, the dive and the lying target, so it needs a wider view.
const MOVE_FRAME: Record<string, { horizontal: number; vertical: number }> = {
  top_rope_splash: { horizontal: 5.3, vertical: 5.1 },
};

export function isFramedMove(moveId: string): boolean {
  return Boolean(MOVE_FRAME[moveId]);
}

export function fitMatchCamera(camera: any, view: FrameView, tag: boolean, frameMove: string | null): void {
  const w = window.innerWidth;
  const vh = Math.max(80, view.bottom - view.top);
  camera.aspect = w / vh;
  camera.updateProjectionMatrix();
  const frame = frameMove ? MOVE_FRAME[frameMove] : undefined;
  const vertical = frame?.vertical ?? VERTICAL_SPAN;
  const horizontal = frame?.horizontal ?? (tag ? TAG_HORIZONTAL_SPAN : HORIZONTAL_SPAN);
  const half = Math.tan((FOV * Math.PI) / 360);
  const dist = Math.max(vertical / (2 * half), horizontal / (2 * half * camera.aspect));
  camera.position.set(0, 1.65, dist);
  camera.lookAt(STYLE.lookAt[0], STYLE.lookAt[1], STYLE.lookAt[2]);
}
