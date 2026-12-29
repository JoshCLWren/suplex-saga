import { describe, expect, test } from 'vitest';
import { boundedMarkers, paneScissor } from '../tools/moves/editorViewport';
import { dragWorld, fitView, project } from '../tools/moves/editorView';
import type { Vec } from '../src/data/moveFile/vec';

const points: Vec[] = [
  [-1, 0, -0.6],
  [1, 3.2, 0.6],
  [-1, 3.2, 0.6],
  [1, 0, -0.6],
];
describe('the shared editor scene in independent viewports', () => {
  test('scissor rectangles follow CSS panels side by side or stacked without overlapping', () => {
    const stage = { left: 50, top: 320, width: 804, height: 400 };
    expect(paneScissor(stage, { left: 50, top: 320, width: 400, height: 400 })).toEqual([0, 0, 400, 400]);
    expect(paneScissor(stage, { left: 454, top: 320, width: 400, height: 400 })).toEqual([404, 0, 400, 400]);
    const phone = { left: 9, top: 300, width: 372, height: 424 };
    expect(paneScissor(phone, { left: 9, top: 300, width: 372, height: 210 })).toEqual([0, 214, 372, 210]);
    expect(paneScissor(phone, { left: 9, top: 514, width: 372, height: 210 })).toEqual([0, 0, 372, 210]);
  });
  test('both aspect ratios fit the complete lift and horizontal drags edit different world axes', () => {
    for (const [w, h] of [
      [620, 420],
      [372, 210],
    ]) {
      const start: Vec = [0, 1.1, 0];
      for (const view of ['front', 'side'] as const) {
        const axes = fitView(view, 0, 0, points, w, h);
        for (const p of points) {
          const [x, y] = project(p, axes, w, h);
          expect(x).toBeGreaterThan(0);
          expect(x).toBeLessThan(w);
          expect(y).toBeGreaterThan(0);
          expect(y).toBeLessThan(h);
        }
        const moved = dragWorld(start, axes, 35, 0, h);
        expect(project(moved, axes, w, h)[0] - project(start, axes, w, h)[0]).toBeCloseTo(35);
        if (view === 'front') {
          expect(moved[0]).toBeCloseTo(start[0]);
          expect(moved[2]).not.toBeCloseTo(start[2]);
        } else {
          expect(moved[2]).toBeCloseTo(start[2]);
          expect(moved[0]).not.toBeCloseTo(start[0]);
        }
      }
    }
  });
  test('an empty posed result keeps the default camera instead of framing Infinity', () => {
    const axes = fitView('side', 0, 0, [], 400, 300);
    expect(axes.center).toEqual([0, 1.05, 0]);
    expect(axes.half).toBe(1.2);
    expect(axes.position.every(Number.isFinite)).toBe(true);
  });
  test('coincident dots at a pane edge still fit and remain separately pickable', () => {
    const placed = boundedMarkers(
      Array.from({ length: 10 }, () => [1, 1]),
      180,
      170
    );
    for (const [i, p] of placed.entries()) {
      expect(p[0]).toBeGreaterThanOrEqual(8);
      expect(p[1]).toBeGreaterThanOrEqual(8);
      expect(p[0]).toBeLessThanOrEqual(172);
      expect(p[1]).toBeLessThanOrEqual(162);
      for (const earlier of placed.slice(0, i))
        expect(Math.hypot(p[0] - earlier[0], p[1] - earlier[1])).toBeGreaterThanOrEqual(19);
    }
  });
});
