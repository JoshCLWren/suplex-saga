import { viewAxis } from './editorRotate';
import { rotateGrip, type GripActions } from './editorRotateGrip';
import { bones } from './editorHandleBones';
import { playbackControls, fileControls, clearPreview } from './editorTransport';
import { referencePanel } from './reference/panel';
import { editorMoveSource } from './editorMoveSource';
import { authorPanel } from './editorCreatePanel';
import { addKey } from './editorTimeline';
import { timelinePanel } from './editorTimelinePanel';
import { localVersions } from './editorVersionStore';
import { clipOverlay } from './editorClipping';
import { detailPanel, type DetailPanelOptions } from './editorDetailPanel';
import { overlays } from './editorStageOverlay';
import { sizePanels, fillRoster } from './editorSizePanel';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import { lengthOf, momentAt, type Role } from '../../src/data/moveFile/sample';
import { add, sub, type Vec } from '../../src/data/moveFile/vec';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { partAt, sizeOf } from '../../src/scenes/three/fromFile/parts';
import { light } from '../../src/scenes/three/style';
import { drawing } from './drawing.entry';
import { dragPoint, HANDLES, locked, selectionAt, type Handle, type Selection } from './editorEdit';
import { cameraAxes, dragWorld, fitView, project, separateDots, type View } from './editorView';
import { Envelope, meshMeasure, resultBounds } from './editorBounds';
import { blendPointEdit, type BlendRange } from './editorBlend';
import { blendNotice, blendRange, turnPanel } from './editorTurnPanel';
import {
  element,
  input,
  button,
  stage,
  handles,
  report,
  bindMovePicker,
  syncMovePicker,
  reconcileOutcomes,
  bindRosterReload,
  resetTimeline,
  outcome,
  key,
  timeline,
  rosterA,
  rosterB,
} from './editorDom';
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
  const measure = meshMeasure(three);
  let envelope = new Envelope();
  const { stop, isPlaying } = playbackControls(
    () => (result ? lengthOf(result) : 0),
    () => time,
    (next) => {
      time = next;
      timeline.value = String(next);
    },
    draw
  );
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
  const sizes = sizePanels(
    rosterA,
    rosterB,
    () => men,
    () => {
      stop();
      reframe(true);
      draw();
    }
  );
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
    if (!men || !doc || !result?.poses.length) {
      clearPreview(renderer, clipping, refreshDetail);
      return;
    }
    renderer.domElement.style.visibility = 'visible';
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
    if (!isPlaying() && !drag) refreshDetail();
    handles.replaceChildren();
    const clock = element('clock', HTMLSpanElement);
    clock.textContent = time.toFixed(2) + 's / ' + lengthOf(result).toFixed(2) + 's';
    if (isPlaying()) return;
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
      marker.title = who + ' ' + handle;
      marker.setAttribute('aria-label', marker.title);
      marker.classList.toggle('locked', anchor);
      marker.addEventListener('pointerdown', (e) => {
        if (!doc || !result) return;
        e.preventDefault();
        e.stopPropagation();
        // Grabbing a dot between two steps makes a step there first.
        const step = stepNow();
        const at = { ...s, pose: step };
        const man = selectionAt(doc, at).man;
        const release = locked(man, handle);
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
          selected: at,
          world,
          targetWorld,
          x: e.clientX,
          y: e.clientY,
          release,
          blend: blendRange(),
          axes,
        };
        stage.setPointerCapture(e.pointerId);
      });
      handles.append(marker);
    }
    const toViewer = sub(axes.position, axes.center);
    for (const who of ['attacker', 'defender'] as const) {
      const hips = project(partAt(men[who], bones.hips, [0, 0, 0]), axes, w, h);
      handles.append(rotateGrip(who, [hips[0], hips[1]], viewAxis(toViewer), handles, grips));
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
    time: () => time,
  });
  const stepNow = () => result?.poses.find((p) => p.seconds === time)?.id ?? newStep();
  const show = (next: Move) => {
    doc = next;
    result = doc.results.find((r) => r.id === outcome.value);
    draw();
  };
  const grips: GripActions = {
    begin: () => {
      stop();
      const step = stepNow();
      if (!doc) throw new Error('Open a move first');
      return { doc, outcome: outcome.value, key: step };
    },
    preview: show,
    commit: (original, next) => {
      if (original !== next) {
        versionPanel.saved(original, next);
        undo.push(original);
      }
      show(next);
    },
    report,
  };
  function newStep(): string {
    if (!doc) throw new Error('Open a move first');
    const added = addKey(doc, outcome.value, time);
    versionPanel.saved(doc, added.move);
    undo.push(doc);
    doc = added.move;
    rebuildTimeline();
    seek(added.key);
    return added.key;
  }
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
    result = reconcileOutcomes(doc);
    time = 0;
    resetTimeline(result, versionPanel.tick);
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
    const active = syncMovePicker(doc);
    chooseResult();
    if (history !== 'record')
      void versionPanel.opened(
        doc,
        catalog,
        (restored) => {
          if (!active()) return;
          doc = restored;
          chooseResult();
        },
        active
      );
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
        syncMovePicker(doc);
        rebuildTimeline();
      }
    }
  };
  const panel: DetailPanelOptions = {
    current: () => doc,
    select: (who) =>
      !isPlaying() && !drag && result?.poses.find((p) => p.id === key.value)?.seconds === time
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
  fileControls(() => doc, open);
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
  fillRoster(rosterA, rosterB);
  bindRosterReload(stop, loadMen);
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
