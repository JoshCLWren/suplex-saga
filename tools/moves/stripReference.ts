/** Offline pose pictures, using the same reference bodies as move:clips. Not mesh renders. */
import type { Capsule } from '../../src/data/moveFile/clipping';
import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt, type Size } from '../../src/data/moveFile/sample';
import type { Vec } from '../../src/data/moveFile/vec';
import { bodyCapsules } from '../../src/scenes/three/fromFile/capsules';
import { setSurfaceProfile } from '../../src/scenes/three/fromFile/modelFit';
import { poseSequence, type Men } from '../../src/scenes/three/fromFile/pose';
import { referenceSkeleton, REFERENCE_HEIGHTS } from './referenceRig';

interface Moment {
  at: number;
  name: string;
}
export interface StripFrame extends Moment {
  shapes: Capsule[];
}

/** Keep every named key, then split the longest intervals until the strip has useful in-betweens. */
export function stripMoments(result: Result, count = 12): Moment[] {
  const times = result.poses.map((p) => ({ at: p.seconds, name: p.id }));
  while (times.length > 1 && times.length < count) {
    let longest = 0;
    for (let i = 1; i + 1 < times.length; i++)
      if (times[i + 1].at - times[i].at > times[longest + 1].at - times[longest].at) longest = i;
    const at = (times[longest].at + times[longest + 1].at) / 2;
    if (at <= times[longest].at || at >= times[longest + 1].at) break;
    times.splice(longest + 1, 0, { at, name: '' });
  }
  return times;
}

export function referenceFrames(move: Move, result: Result, a: Size, d: Size, scaled = false): StripFrame[] {
  const men: Men = {
    attacker: referenceSkeleton(scaled ? a : 'medium'),
    defender: referenceSkeleton(scaled ? d : 'medium'),
  };
  setSurfaceProfile(men.attacker, {});
  setSurfaceProfile(men.defender, {});
  const draw = poseSequence(
    men,
    (seconds) => momentAt(move, result, seconds, a, d),
    move.category,
    result.poses.find((p) => p.id === result.impact?.pose)?.seconds
  );
  return stripMoments(result).map((time) => {
    draw(time.at);
    const shapes = [...bodyCapsules('attacker', men.attacker), ...bodyCapsules('defender', men.defender)];
    if (shapes.some((s) => ![...s.start, ...s.end, s.radius].every(Number.isFinite)))
      throw Error('Non-finite reference pose at ' + time.at + 's');
    return { ...time, shapes };
  });
}

const xml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const number = (n: number) => n.toFixed(2);
const VIEW = { w: 220, h: 202, pad: 10 };
const CELL = { w: VIEW.w * 2, h: VIEW.h + 52 };
const HEADER = 58;

type Axis = 0 | 1 | 2;
interface Extent {
  lo: number;
  hi: number;
}
function extent(frames: readonly StripFrame[], axis: Axis): Extent {
  let lo = axis === 1 ? 0 : Infinity,
    hi = axis === 1 ? 0 : -Infinity;
  for (const frame of frames)
    for (const s of frame.shapes) {
      lo = Math.min(lo, s.start[axis] - s.radius, s.end[axis] - s.radius);
      hi = Math.max(hi, s.start[axis] + s.radius, s.end[axis] + s.radius);
    }
  return { lo, hi };
}

/** Same scale and world-space framing in both orthographic views and every frame. */
function projection(frames: readonly StripFrame[]) {
  const x = extent(frames, 0),
    y = extent(frames, 1),
    z = extent(frames, 2);
  const scale = Math.min(
    (VIEW.w - 2 * VIEW.pad) / (x.hi - x.lo),
    (VIEW.w - 2 * VIEW.pad) / (z.hi - z.lo),
    (VIEW.h - 2 * VIEW.pad) / (y.hi - y.lo)
  );
  const fit = (axis: 0 | 2, v: Vec) => {
    const range = axis === 0 ? x : z;
    return {
      x: VIEW.w / 2 + (v[axis] - (range.lo + range.hi) / 2) * scale,
      y: VIEW.h / 2 - (v[1] - (y.lo + y.hi) / 2) * scale,
    };
  };
  return { fit, scale };
}

function label(x: number, y: number, value: string, colour = '#e2e8f0', size = 13) {
  return `<text x="${number(x)}" y="${number(y)}" font-size="${size}" fill="${colour}">${xml(value)}</text>`;
}

function view(frame: StripFrame, axis: 0 | 2, p: ReturnType<typeof projection>, x: number, y: number) {
  const depth = axis === 0 ? 2 : 0;
  const { fit, scale } = p;
  const sorted = [...frame.shapes].sort((a, b) => a.start[depth] + a.end[depth] - b.start[depth] - b.end[depth]);
  const mat = number(fit(axis, [0, 0, 0]).y);
  const body = sorted.map((s) => {
    const a = fit(axis, s.start),
      b = fit(axis, s.end);
    const colour = s.who === 'attacker' ? '#499ee8' : '#f2ac57';
    const line = (stroke: string, width: number) =>
      `<line x1="${number(a.x)}" y1="${number(a.y)}" x2="${number(b.x)}" y2="${number(b.y)}" stroke="${stroke}" stroke-width="${number(width)}" stroke-linecap="round"/>`;
    // Both role and body part remain inspectable in the vector picture; use a rim to distinguish overlapping limbs.
    return `<g><title>${s.who} ${s.part}</title>${line('#172334', 2 * s.radius * scale + 1.5)}${line(colour, 2 * s.radius * scale)}</g>`;
  });
  const measure = scale * 0.5,
    rulerY = VIEW.h - 4;
  return `<g transform="translate(${x} ${y})"><rect width="${VIEW.w}" height="${VIEW.h}" fill="#263345" stroke="#49576a"/><line x1="0" x2="${VIEW.w}" y1="${mat}" y2="${mat}" stroke="#7890a6" stroke-dasharray="4 3"/>${body.join('')}<line x1="8" x2="${number(8 + measure)}" y1="${rulerY}" y2="${rulerY}" stroke="#e2e8f0" stroke-width="2"/>${label(8, rulerY - 5, '0.5 m', '#e2e8f0', 10)}</g>`;
}

export function referenceStrip(move: Move, result: Result, a: Size = 'medium', d: Size = 'medium', scaled = false) {
  const frames = referenceFrames(move, result, a, d, scaled);
  const rigLabel = scaled
    ? `scaled reference rigs: ${REFERENCE_HEIGHTS[a].toFixed(2)} m / ${REFERENCE_HEIGHTS[d].toFixed(2)} m`
    : '1.80 m reference rigs';
  if (!frames.length) throw Error(`${move.id} has no authored ${result.id} poses`);
  const p = projection(frames);
  const columns = Math.min(3, frames.length);
  const height = HEADER + CELL.h * Math.ceil(frames.length / columns);
  const width = CELL.w * Math.max(2, columns);
  const cells = frames.map((frame, i) => {
    const x = (i % columns) * CELL.w,
      y = HEADER + Math.floor(i / columns) * CELL.h;
    const timing = `${frame.at.toFixed(3)}s ${frame.name || '(between keys)'}`;
    const event = frame.name && frame.name === result.impact?.pose ? ' • IMPACT' : '';
    return `<g transform="translate(${x} ${y})">${label(8, 18, timing + event, '#ffffff', 15)}${label(8, 36, 'SIDE: +X horizontal')}${label(VIEW.w + 8, 36, 'FRONT: +Z horizontal')}${view(frame, 0, p, 0, 42)}${view(frame, 2, p, VIEW.w, 42)}</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>${xml(move.name + ' — ' + result.id + ' reference pose strip')}</title><rect width="100%" height="100%" fill="#16202e"/><g font-family="sans-serif">${label(8, 22, `${move.name} • ${result.id} • REFERENCE ONLY`, '#ffffff', 18)}${label(8, 43, 'Blue: attacker  /  Orange: defender  |  ' + rigLabel + '  |  size overrides: ' + a + '/' + d)}${cells.join('')}</g></svg>\n`;
}
