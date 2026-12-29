import type { Vec } from '../../src/data/moveFile/vec';
import type { Drawing } from './drawing.entry';
import { fitView, project, type cameraAxes, type View } from './editorView';

type Renderer = InstanceType<Drawing['WebGLRenderer']>;
type Scene = InstanceType<Drawing['Scene']>;
export type ViewAxes = ReturnType<typeof cameraAxes>;
export interface ViewPane {
  element: HTMLDivElement;
  handles: HTMLDivElement;
  label: HTMLButtonElement;
  view: View;
  yaw: number;
  pitch: number;
}
export interface ViewFrame {
  pane: ViewPane;
  axes: ViewAxes;
  width: number;
  height: number;
}
type PixelBox = { left: number; top: number; width: number; height: number };
interface Clips {
  setViewport(x: number, y: number, w: number, h: number): void;
  setScissor(x: number, y: number, w: number, h: number): void;
  setScissorTest(enabled: boolean): void;
  clear(): void;
}
function clips(renderer: Renderer): renderer is Renderer & Clips {
  return ['setViewport', 'setScissor', 'setScissorTest', 'clear'].every(
    (name) => typeof Reflect.get(renderer, name) === 'function'
  );
}
const views: Record<View, string> = {
  front: 'Front',
  side: 'Side',
  top: 'Top',
  behind: 'Behind lifter',
  orbit: 'Orbit',
  match: 'Match camera',
};

/** WebGL's viewport starts at the bottom; each DOM pane starts at its top. */
export function paneScissor(stage: PixelBox, pane: PixelBox): [number, number, number, number] {
  const x = Math.round(pane.left - stage.left);
  const top = Math.round(pane.top - stage.top);
  const width = Math.round(pane.left - stage.left + pane.width) - x;
  const height = Math.round(pane.top - stage.top + pane.height) - top;
  return [x, Math.round(stage.height) - top - height, width, height];
}

/** Keep even coinciding handles pickable near a viewport edge. Offsets affect only the dot, not the drag point. */
export function boundedMarkers(points: readonly (readonly number[])[], w: number, h: number, gap = 19): number[][] {
  const placed: number[][] = [];
  const bound = (v: number, n: number) => Math.max(Math.min(8, n / 2), Math.min(n - Math.min(8, n / 2), v));
  for (const [x, y] of points) {
    let candidate = [bound(x, w), bound(y, h)];
    for (let i = 0; i < 180 && placed.some((p) => Math.hypot(p[0] - candidate[0], p[1] - candidate[1]) < gap); i++) {
      const angle = i * 2.3999632297;
      const radius = gap * Math.sqrt(i + 1);
      candidate = [bound(x + Math.cos(angle) * radius, w), bound(y + Math.sin(angle) * radius, h)];
    }
    placed.push(candidate);
  }
  return placed;
}

function pane(stage: HTMLElement, id: string, view: View): ViewPane {
  const element = stage.querySelector('#' + id);
  if (!(element instanceof HTMLDivElement)) throw Error('Missing viewport ' + id);
  const handles = element.querySelector('.view-handles');
  const label = element.querySelector('.view-label');
  if (!(handles instanceof HTMLDivElement) || !(label instanceof HTMLButtonElement)) throw Error('Incomplete viewport');
  return { element, handles, label, view, yaw: 0.45, pitch: 0.22 };
}

export function editorViewport(stage: HTMLElement, three: Drawing) {
  const raw = new three.WebGLRenderer({ antialias: true });
  if (!clips(raw)) throw Error('Renderer cannot draw split views');
  const renderer: Renderer & Clips = raw;
  renderer.setClearColor(0x334455);
  renderer.domElement.className = 'view-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.prepend(renderer.domElement);
  const panes = [pane(stage, 'view-first', 'front'), pane(stage, 'view-second', 'side')];
  let active = panes[0];
  let frames: ViewFrame[] = [];
  let lastSize: [number, number] | undefined;
  function activate(next: ViewPane) {
    active = next;
    for (const [i, p] of panes.entries()) {
      const selected = p === active;
      p.element.dataset.active = String(selected);
      p.element.dataset.view = p.view;
      p.label.textContent = views[p.view];
      p.label.setAttribute('aria-label', 'View ' + (i + 1) + ': ' + views[p.view]);
      p.label.setAttribute('aria-pressed', String(selected));
    }
    for (const view of Object.keys(views))
      document.getElementById(view)?.setAttribute('aria-pressed', String(view === active.view));
  }
  for (const p of panes) p.label.onclick = () => activate(p);
  activate(active);
  function draw(scene: Scene, points: readonly Vec[], frozen?: { pane: ViewPane; axes: ViewAxes }): ViewFrame[] {
    const area = stage.getBoundingClientRect();
    renderer.domElement.style.visibility = 'visible';
    const size: [number, number] = [Math.max(1, Math.round(area.width)), Math.max(1, Math.round(area.height))];
    if (!lastSize || lastSize[0] !== size[0] || lastSize[1] !== size[1]) {
      renderer.setSize(...size);
      lastSize = size;
    }
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    frames = [];
    for (const p of panes) {
      const rect = p.element.getBoundingClientRect();
      const [x, y, w, h] = paneScissor(area, rect);
      if (w <= 0 || h <= 0) continue;
      const axes = frozen?.pane === p ? frozen.axes : fitView(p.view, p.yaw, p.pitch, points, w, h);
      const camera = new three.OrthographicCamera(
        (-axes.half * w) / h,
        (axes.half * w) / h,
        axes.half,
        -axes.half,
        0.1,
        100
      );
      camera.position.set(...axes.position);
      camera.lookAt(...axes.center);
      renderer.setViewport(x, y, w, h);
      renderer.setScissor(x, y, w, h);
      renderer.render(scene, camera);
      frames.push({ pane: p, axes, width: w, height: h });
    }
    renderer.setScissorTest(false);
    return frames;
  }
  function markers<T extends { world: Vec }>(
    frames: readonly ViewFrame[],
    targets: readonly T[],
    make: (target: T, x: number, y: number) => HTMLButtonElement,
    begin: (e: PointerEvent, target: T, frame: ViewFrame) => void
  ) {
    for (const p of panes) p.handles.replaceChildren();
    for (const frame of frames) {
      const { pane: p, axes, width: w, height: h } = frame;
      const positions = boundedMarkers(
        targets.map((t) => project(t.world, axes, w, h)),
        w,
        h
      );
      for (const [i, target] of targets.entries()) {
        const [x, y] = positions[i];
        const marker = make(target, x, y);
        marker.addEventListener('pointerdown', (e) => {
          if (!e.isPrimary || e.button !== 0) return;
          activate(p);
          begin(e, target, frame);
        });
        p.handles.append(marker);
      }
    }
  }
  return {
    panes,
    activate,
    choose(view: View) {
      active.view = view;
      activate(active);
    },
    paneFor(target: EventTarget | null) {
      return target instanceof Node ? panes.find((p) => p.element.contains(target)) : undefined;
    },
    draw,
    frameFor(pane: ViewPane) {
      return frames.find((frame) => frame.pane === pane);
    },
    markers,
    clear() {
      renderer.domElement.style.visibility = 'hidden';
      frames = [];
      for (const p of panes) p.handles.replaceChildren();
    },
  };
}
