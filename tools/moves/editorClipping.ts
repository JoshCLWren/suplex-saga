import { rosterMeasurements } from '../../src/scenes/three/fromFile/rosterMeasurements';
import { clippingParts, clippingWarnings, describeOverlap, type Capsule } from '../../src/data/moveFile/clipping';
import { bodyCapsules, type WrestlerRadii } from '../../src/scenes/three/fromFile/capsules';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { project, type cameraAxes } from './editorView';

export function clipFrame(men: Men, radii: WrestlerRadii, label: string) {
  const shapes = [
    ...bodyCapsules('attacker', men.attacker, radii.attacker),
    ...bodyCapsules('defender', men.defender, radii.defender),
  ];
  const warnings = clippingWarnings(label, shapes);
  const parts = new Set(clippingParts(warnings).map((p) => p.role + ':' + p.id));
  return { shapes: shapes.filter((p) => parts.has(p.who + ':' + p.part)), warnings };
}
export function clipOverlay(stage: HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.className = 'clip-overlay';
  canvas.setAttribute('aria-hidden', 'true');
  stage.insertBefore(canvas, document.getElementById('handles'));
  const ctx = canvas.getContext('2d');
  const text = document.getElementById('clip-summary');
  const detail = document.getElementById('clip-detail');
  const toggle = document.getElementById('clip-show');
  if (!ctx || !text || !detail || !(toggle instanceof HTMLInputElement)) throw new Error('Missing clipping display.');
  let radii: WrestlerRadii = {},
    source = '';
  function drawCapsule(p: Capsule, axes: ReturnType<typeof cameraAxes>, w: number, h: number) {
    if (!ctx) return;
    const a = project(p.start, axes, w, h),
      b = project(p.end, axes, w, h);
    ctx.lineWidth = Math.max(2, (p.radius * h) / axes.half);
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0] + 0.001, b[1]);
    ctx.stroke();
  }
  return {
    bind(men: Men, api: unknown) {
      const a = rosterMeasurements(men.attacker, api),
        d = rosterMeasurements(men.defender, api);
      radii = { attacker: a.radii, defender: d.radii };
      source =
        'Mesh-measured: attacker ' +
        a.measured +
        '/17, defender ' +
        d.measured +
        '/17. Other parts use reference thickness.';
    },
    draw(men: Men, label: string, axes: ReturnType<typeof cameraAxes>, w: number, h: number) {
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      if (!toggle.checked) {
        text.textContent = 'Clipping hidden';
        detail.textContent = '';
        return;
      }
      const frame = clipFrame(men, radii, label);
      ctx.strokeStyle = 'rgba(255,40,58,0.58)';
      ctx.lineCap = 'round';
      for (const shape of frame.shapes) drawCapsule(shape, axes, w, h);
      text.textContent = frame.warnings.length
        ? frame.warnings.length + ' overlaps · ' + describeOverlap(frame.warnings[0])
        : 'No clipping above 2 cm';
      detail.textContent = [source, ...frame.warnings.map(describeOverlap)].join('\n');
    },
    onToggle(draw: () => void) {
      toggle.onchange = draw;
    },
  };
}
