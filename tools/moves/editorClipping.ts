import { rosterMeasurements } from '../../src/scenes/three/fromFile/rosterMeasurements';
import {
  bindSelfOverlaps,
  clippingParts,
  clippingWarnings,
  describeOverlap,
  type Capsule,
} from '../../src/data/moveFile/clipping';
import { bodyCapsules, type WrestlerRadii } from '../../src/scenes/three/fromFile/capsules';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { project, type cameraAxes } from './editorView';
import type { ViewPane, ViewFrame } from './editorViewport';

function shapesFor(men: Men, radii: WrestlerRadii) {
  return [
    ...bodyCapsules('attacker', men.attacker, radii.attacker),
    ...bodyCapsules('defender', men.defender, radii.defender),
  ];
}
export function clipFrame(men: Men, radii: WrestlerRadii, label: string, bind?: ReadonlyMap<string, number>) {
  const shapes = shapesFor(men, radii);
  const warnings = clippingWarnings(label, shapes, 0.02, bind);
  const parts = new Set(clippingParts(warnings).map((p) => p.role + ':' + p.id));
  return { shapes: shapes.filter((p) => parts.has(p.who + ':' + p.part)), warnings };
}
export function clipOverlay(panes: readonly ViewPane[]) {
  const displays = new Map(
    panes.map((pane) => {
      const canvas = document.createElement('canvas');
      canvas.className = 'clip-overlay';
      canvas.setAttribute('aria-hidden', 'true');
      pane.element.insertBefore(canvas, pane.handles);
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Missing clipping canvas');
      return [pane, { canvas, ctx }];
    })
  );
  const text = document.getElementById('clip-summary');
  const detail = document.getElementById('clip-detail');
  const toggle = document.getElementById('clip-show');
  const raw = document.getElementById('clip-raw');
  if (!(raw instanceof HTMLInputElement)) throw new Error('Missing clipping baseline control.');
  if (!text || !detail || !(toggle instanceof HTMLInputElement)) throw new Error('Missing clipping display.');
  // Reset both the backing buffer and drawing state before each projection. A canvas resized by
  // a layout change can otherwise retain stale pixels on a software-rendered browser.
  function reset(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (typeof ctx.reset === 'function') ctx.reset();
    else canvas.width = w;
  }
  let bind: ReadonlyMap<string, number> = new Map();
  let radii: WrestlerRadii = {},
    source = '';
  function drawCapsule(
    ctx: CanvasRenderingContext2D,
    p: Capsule,
    axes: ReturnType<typeof cameraAxes>,
    w: number,
    h: number
  ) {
    const a = project(p.start, axes, w, h),
      b = project(p.end, axes, w, h);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    const x = (a[0] + b[0]) / 2,
      y = (a[1] + b[1]) / 2;
    ctx.moveTo(x + 3, y);
    ctx.arc(x, y, 3, 0, 2 * Math.PI);
    ctx.stroke();
  }
  return {
    bind(men: Men, api: unknown) {
      const a = rosterMeasurements(men.attacker, api),
        d = rosterMeasurements(men.defender, api);
      radii = { attacker: a.radii, defender: d.radii };
      bind = bindSelfOverlaps(shapesFor(men, radii));
      source =
        'Mesh-measured: attacker ' +
        a.measured +
        '/17, defender ' +
        d.measured +
        '/17. Other parts use reference thickness.';
    },
    draw(men: Men, label: string, frames: readonly ViewFrame[]) {
      for (const [pane, { canvas, ctx }] of displays) {
        const frame = frames.find((f) => f.pane === pane);
        reset(canvas, ctx, frame?.width ?? canvas.width, frame?.height ?? canvas.height);
        canvas.style.visibility = 'hidden';
      }
      if (!toggle.checked) {
        text.textContent = 'Clipping hidden';
        detail.textContent = '';
        return;
      }
      const frame = clipFrame(men, radii, label, raw.checked ? undefined : bind);
      for (const { pane, axes, width, height } of frames) {
        const display = displays.get(pane);
        if (!display) continue;
        const { canvas, ctx } = display;
        if (!frame.shapes.length) continue;
        canvas.style.visibility = 'visible';
        ctx.strokeStyle = 'rgba(255,40,58,0.58)';
        ctx.lineCap = 'round';
        for (const shape of frame.shapes) drawCapsule(ctx, shape, axes, width, height);
      }
      text.textContent = frame.warnings.length
        ? frame.warnings.length + ' overlaps · ' + describeOverlap(frame.warnings[0])
        : 'No clipping above 2 cm';
      detail.textContent = [
        source,
        raw.checked
          ? 'Raw capsule estimates.'
          : 'Self overlaps show penetration beyond this wrestler’s bind pose. Between wrestlers the estimate is absolute.',
        ...frame.warnings.map(describeOverlap),
      ].join('\n');
    },
    clear() {
      for (const { canvas, ctx } of displays.values()) {
        reset(canvas, ctx, canvas.width, canvas.height);
        canvas.style.visibility = 'hidden';
      }
      text.textContent = 'No posed result';
      detail.textContent = '';
    },
    onToggle(draw: () => void) {
      toggle.onchange = draw;
      raw.onchange = draw;
    },
  };
}
