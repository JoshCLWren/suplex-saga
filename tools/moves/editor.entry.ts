import { referencePanel } from './reference/panel';
import { editorMoveSource } from './editorMoveSource';
import { authorPanel } from './editorCreatePanel';
import { timelinePanel } from './editorTimelinePanel';
import { localVersions } from './editorVersionStore';
import { clipOverlay } from './editorClipping';
import { detailPanel, type DetailPanelOptions } from './editorDetailPanel';
import { overlays } from './editorStageOverlay';
import pool from '../../src/data/openPool.json';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import { lengthOf, momentAt, type Role, type Size } from '../../src/data/moveFile/sample';
import { add, sub, type Vec } from '../../src/data/moveFile/vec';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { partAt, sizeOf } from '../../src/scenes/three/fromFile/parts';
import { light } from '../../src/scenes/three/style';
import { drawing } from './drawing.entry';
import { dragPoint, exportMove, HANDLES, locked, selectionAt, type Handle, type Selection } from './editorEdit';
import { cameraAxes, dragWorld, fitView, project, separateDots, type View } from './editorView';
import { Envelope, meshMeasure, resultBounds } from './editorBounds';
import { blendPointEdit, type BlendRange } from './editorBlend';
import { blendNotice, blendRange, turnPanel } from './editorTurnPanel';

import { element, sel, input, button, stage, handles, report, addOption, bindMovePicker } from './editorDom';
const outcome = sel('outcome'),
  key = sel('key'),
  timeline = input('timeline');
const rosterA = sel('attacker'),
  rosterB = sel('defender');
const sizeClass = (s: Skeleton): Size => (s.height() < 1.7 ? 'small' : s.height() > 2 ? 'huge' : 'medium');

async function start() {
  const { models, three, clone } = await drawing();
  const renderer = new three.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0x334455);
  stage.prepend(renderer.domElement);
  const clipping = clipOverlay(stage);
  let scene = new three.Scene(),
    men: Men | undefined;
  let overlay: ReturnType<typeof overlays> | undefined;
  let doc: Move | undefined, result: Result | undefined;
  let view: View = 'side',
    yaw = 0.45,
    pitch = 0.22,
    time = 0;
  const undo: Move[] = [];
  let playbackFrame = 0;
  let playing = false,
    lastTick: number | undefined;
  const measure = meshMeasure(three);
  let envelope = new Envelope();
  let speed = 0.5;
  const play = button('play');
  const speedButton = button('speed');
  speedButton.onclick = () => {
    speed = speed === 0.5 ? 1 : speed === 1 ? 0.25 : 0.5;
    speedButton.textContent = speed + '×';
  };
  const ticks = element('ticks', HTMLDivElement);
  const stop = () => {
    playing = false;
    cancelAnimationFrame(playbackFrame);
    lastTick = undefined;
    play.textContent = 'Play';
  };
  function tick(now: number) {
    if (!playing) return;
    const duration = result ? lengthOf(result) : 0;
    if (!duration) {
      stop();
      return;
    }
    const delta = lastTick === undefined ? 0 : ((now - lastTick) / 1000) * speed;
    lastTick = now;
    time = (time + Math.min(0.12, delta)) % duration;
    timeline.value = String(time);
    draw();
    playbackFrame = requestAnimationFrame(tick);
  }
  play.onclick = () => {
    if (playing) {
      stop();
      draw();
    } else {
      playing = true;
      lastTick = undefined;
      play.textContent = 'Pause';
      playbackFrame = requestAnimationFrame(tick);
    }
  };
  function reframe(reset = false) {
    if (reset) envelope = new Envelope();
    if (men && doc && result) envelope.include(resultBounds(men, doc, result, sizes(), measure));
  }
  function refresh() {
    result = doc?.results.find((r) => r.id === outcome.value);
    reframe();
    draw();
  }
  let loadSequence = 0;
  let drag:
    | {
        original: Move;
        selected: Selection;
        world: Vec;
        targetWorld: Vec;
        x: number;
        y: number;
        release: boolean;
        blend: BlendRange;
        axes: ReturnType<typeof cameraAxes>;
      }
    | undefined;
  let orbit: { x: number; y: number; yaw: number; pitch: number } | undefined;
  const bones: Record<Handle, Parameters<typeof partAt>[1]> = {
    hips: 'hips',
    leftHand: 'left_hand',
    rightHand: 'right_hand',
    leftFoot: 'left_foot',
    rightFoot: 'right_foot',
  };
  const sizes = (): [Size, Size] => (men ? [sizeClass(men.attacker), sizeClass(men.defender)] : ['medium', 'medium']);
  const select = (who: Role, handle: Handle): Selection | undefined =>
    result && key.value
      ? {
          result: result.id,
          pose: key.value,
          who,
          handle,
          sizes: sizes(),
          pairingOnly: input('pairing').checked,
        }
      : undefined;
  function draw() {
    if (!men || !doc || !result || !result.poses.length) return;
    const [a, d] = sizes();
    poseAt(
      men,
      (t) => momentAt(doc!, result!, t, a, d),
      time,
      doc.category,
      result.poses.find((p) => p.id === result?.impact?.pose)?.seconds
    );
    const w = Math.max(1, stage.clientWidth),
      h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h);
    envelope.include(measure(men));
    const axes = fitView(view, yaw, pitch, envelope.corners(), w, h);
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
    overlay?.draw(men, doc, result, time, [a, d], drag?.original ?? undo.at(-1));
    renderer.render(scene, camera);
    clipping.draw(men, result.poses.find((p) => p.seconds === time)?.id ?? time.toFixed(2) + 's', axes, w, h);
    if (!playing && !drag) refreshDetail();
    handles.replaceChildren();
    const clock = element('clock', HTMLSpanElement);
    clock.textContent = time.toFixed(2) + 's / ' + lengthOf(result).toFixed(2) + 's';
    if (playing || (result.poses.find((p) => p.id === key.value)?.seconds !== time && !drag)) return;
    const targets = (['attacker', 'defender'] as const).flatMap((who) =>
      HANDLES.map((handle) => ({ who, handle, world: partAt(men![who], bones[handle], [0, 0, 0]) }))
    );
    const positions = separateDots(targets.map((t) => project(t.world, axes, w, h)));
    for (const [index, { who, handle, world }] of targets.entries()) {
      const s = select(who, handle);
      if (!s) continue;
      const [x, y] = positions[index];
      const marker = document.createElement('button');
      const anchor = locked(selectionAt(doc, s).man, handle);
      marker.className = 'marker ' + who;
      marker.style.left = x + 'px';
      marker.style.top = y + 'px';
      marker.title = who + ' ' + handle + (anchor ? ' (locked)' : '');
      marker.setAttribute('aria-label', marker.title);
      marker.classList.toggle('locked', anchor);
      marker.addEventListener('pointerdown', (e) => {
        if (!doc || !result) return;
        if (anchor && !input('release').checked) {
          report('Locked anchor: enable Release anchor before dragging this limb.');
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const man = selectionAt(doc, s).man;
        const target = handle === 'hips' ? man.hips : man[handle].target;
        const a = sizeOf(men!.attacker),
          d = sizeOf(men!.defender);
        const spread = (a + d) / 2,
          height = who === 'attacker' ? a : d;
        const spot = target && 'from' in target ? target : undefined;
        const targetWorld: Vec = spot
          ? [
              (spot.from === 'corner' ? (doc.category === 'toprope' ? 1.5 : -1.5) : 0) + spot.forward * spread,
              spot.up * (spot.from === 'corner' ? 1 : height),
              spot.right * spread,
            ]
          : world;
        drag = {
          original: doc,
          selected: s,
          world,
          targetWorld,
          x: e.clientX,
          y: e.clientY,
          release: input('release').checked,
          blend: blendRange(),
          axes,
        };
        stage.setPointerCapture(e.pointerId);
      });
      handles.append(marker);
    }
  }
  async function loadMen() {
    const seq = ++loadSequence;
    report('Loading both roster men…');
    const [a, d] = await Promise.all([models.model(rosterA.value), models.model(rosterB.value)]);
    if (seq !== loadSequence) return;
    men = {
      attacker: new Skeleton(three, clone(a)),
      defender: new Skeleton(three, clone(d)),
    };
    clipping.bind(men, three);
    overlay?.dispose();
    scene = new three.Scene();
    overlay = overlays(three, scene, clone, a, d, draw);
    light(three, scene);
    scene.add(men.attacker.holder);
    scene.add(men.defender.holder);
    scene.add(new three.GridHelper(6, 12));
    reframe(true);
    report('Ready; select a key to drag.');
    draw();
  }
  const store = localVersions();
  const versionPanel = timelinePanel(store, button('export').parentElement!, {
    current: () => doc,
    selected: () => ({ result: outcome.value, key: key.value }),
    stop,
    report,
    commit: (next) => {
      if (!doc || doc === next) return;
      versionPanel.saved(doc, next);
      undo.push(doc);
      doc = next;
      rebuildTimeline();
    },
    seek,
  });
  function seek(id: string) {
    stop();
    key.value = id;
    time = result?.poses.find((p) => p.id === id)?.seconds ?? 0;
    timeline.value = String(time);
    draw();
  }
  function rebuildTimeline() {
    const priorKey = key.value;
    chooseResult();
    if (result?.poses.some((p) => p.id === priorKey)) seek(priorKey);
  }
  function chooseResult() {
    stop();
    result = doc?.results.find((r) => r.id === outcome.value);
    key.replaceChildren();
    for (const p of result?.poses ?? []) addOption(key, p.id, p.id + ' (' + p.seconds + 's)');
    timeline.max = String(result ? lengthOf(result) : 0);
    time = 0;
    timeline.value = '0';
    ticks.replaceChildren();
    for (const p of result?.poses ?? []) {
      const tick = document.createElement('button');
      tick.textContent = p.id;
      tick.title = p.id + ' (' + p.seconds + 's)';
      tick.style.left = (lengthOf(result!) ? (p.seconds / lengthOf(result!)) * 100 : 0) + '%';
      versionPanel.tick(tick, ticks, result!, p.id, p.seconds);
      ticks.append(tick);
    }
    reframe(true);
    draw();
  }
  function open(value: unknown, catalog = false, history: 'clear' | 'record' | 'keep' = 'clear') {
    const checked = readMove(value);
    if (!checked.ok) throw new Error(checked.problems.join('\n'));
    if (history === 'clear') undo.length = 0;
    if (history === 'record' && doc) {
      undo.push(doc);
      versionPanel.saved(doc, checked.move);
    }
    doc = checked.move;
    if (history === 'record') {
      const picker = sel('move');
      if (![...picker.options].some((o) => o.value === doc?.id)) addOption(picker, doc.id, doc.name);
      picker.value = doc.id;
    }
    outcome.replaceChildren();
    for (const r of doc.results) addOption(outcome, r.id);
    chooseResult();
    if (history !== 'record')
      void versionPanel.opened(doc, catalog, (restored) => {
        doc = restored;
        outcome.replaceChildren();
        for (const r of doc.results) addOption(outcome, r.id);
        chooseResult();
      });
    report(doc.name);
  }
  stage.addEventListener('pointerdown', (e) => {
    if (view !== 'orbit' || e.target !== renderer.domElement) return;
    orbit = { x: e.clientX, y: e.clientY, yaw, pitch };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag && men) {
      const world = dragWorld(drag.world, drag.axes, e.clientX - drag.x, e.clientY - drag.y, stage.clientHeight);
      const [a, d] = [sizeOf(men.attacker), sizeOf(men.defender)];
      const direct = dragPoint(
        drag.original,
        drag.selected,
        add(drag.targetWorld, sub(world, drag.world)),
        {
          spread: (a + d) / 2,
          height: drag.selected.who === 'attacker' ? a : d,
          corner: doc?.category === 'toprope' ? 1.5 : -1.5,
        },
        drag.release
      );
      doc = blendPointEdit(drag.original, direct, drag.selected, drag.blend);
      if (!drag.release) report(blendNotice(drag.original, doc, drag.selected));
      result = doc.results.find((r) => r.id === outcome.value);
      draw();
    } else if (orbit) {
      yaw = orbit.yaw + (e.clientX - orbit.x) / 180;
      pitch = Math.max(-1.4, Math.min(1.4, orbit.pitch + (e.clientY - orbit.y) / 180));
      draw();
    }
  });
  const finish = (cancel: boolean) => {
    if (drag) {
      if (cancel) {
        doc = drag.original;
      } else if (doc && doc !== drag.original) {
        undo.push(drag.original);
        versionPanel.saved(drag.original, doc);
      }
      drag = undefined;
      input('release').checked = false;
      refresh();
    }
    orbit = undefined;
  };
  stage.addEventListener('pointerup', () => finish(false));
  stage.addEventListener('pointercancel', () => finish(true));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') finish(true);
  });
  button('undo').onclick = () => {
    const before = undo.pop();
    if (before) {
      stop();
      if (doc && doc.id === before.id) versionPanel.saved(doc, before);
      if (before.id !== doc?.id || before.results.length !== doc.results.length) open(before, false, 'keep');
      else {
        doc = before;
        rebuildTimeline();
      }
    }
  };
  const panel: DetailPanelOptions = {
    current: () => doc,
    select: (who) =>
      !playing && !drag && result?.poses.find((p) => p.id === key.value)?.seconds === time
        ? select(who, 'hips')
        : undefined,
    commit: (next) => {
      if (doc && doc !== next) {
        versionPanel.saved(doc, next);
        undo.push(doc);
        doc = next;
        refresh();
      }
    },
    report,
  };
  turnPanel(panel);
  const refreshDetail = detailPanel(panel);
  clipping.onToggle(draw);
  button('export').onclick = () => {
    try {
      if (!doc) return;
      const checked = exportMove(doc);
      const blob = new Blob([doc.status === 'ready' ? JSON.stringify(doc, null, 2) + '\n' : checked], {
        type: 'application/json',
      });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = doc.id + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      report(String(e));
    }
  };
  input('file').onchange = async () => {
    try {
      const file = input('file').files?.[0];
      if (file) open(JSON.parse(await file.text()));
    } catch (e) {
      report(String(e));
    }
  };
  timeline.oninput = () => {
    stop();
    time = Number(timeline.value);
    draw();
  };
  key.onchange = () => {
    stop();
    time = result?.poses.find((p) => p.id === key.value)?.seconds ?? 0;
    timeline.value = String(time);
    draw();
  };
  outcome.onchange = chooseResult;
  for (const v of ['front', 'side', 'top', 'behind', 'orbit', 'match'] as const)
    button(v).onclick = () => {
      view = v;
      draw();
    };
  for (const row of pool) {
    const [id, name] = row;
    if (typeof id === 'string' && typeof name === 'string') {
      addOption(rosterA, id, name);
      addOption(rosterB, id, name);
    }
  }
  rosterB.selectedIndex = 1;
  const reload = () => {
    stop();
    void loadMen().catch((e) => report(String(e)));
  };
  rosterA.onchange = reload;
  rosterB.onchange = reload;
  new ResizeObserver(() => draw()).observe(stage);
  const source = editorMoveSource(store);
  const current = () => doc;
  const acceptDraft = (move: Move) => open(move, false, 'record');
  referencePanel(current, acceptDraft);
  authorPanel(current, acceptDraft, report, source);
  await bindMovePicker((value) => open(value, true), stop, store, source);
  await loadMen();
}
void start().catch((e) => report(String(e)));
