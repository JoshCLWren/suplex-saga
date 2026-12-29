import { presetPanel, scrubControls } from './editorPresetPanel';
import { captureGesture, type ActiveDrag } from './editorGesture';
import { previewManipulation } from './editorManipulation';
import { bodyTargets, pointHandle, pickBody, type BodyTarget, type PickTarget } from './editorPicking';
import { playbackControls, fileControls, clearPreview } from './editorTransport';
import { referencePanel } from './reference/panel';
import { editorMoveSource } from './editorMoveSource';
import { authorPanel } from './editorCreatePanel';
import { rotationGrips } from './editorRotateGrip';
import { drawBodyMarkers } from './editorBodyMarkers';
import { timelinePanel } from './editorTimelinePanel';
import { localVersions } from './editorVersionStore';
import { clipOverlay } from './editorClipping';
import { detailPanel, type DetailPanelOptions } from './editorDetailPanel';
import { overlays } from './editorStageOverlay';
import { sizePanels, fillRoster } from './editorSizePanel';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Result } from '../../src/data/moveFile/move';
import { lengthOf, momentAt, type Role } from '../../src/data/moveFile/sample';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import { light } from '../../src/scenes/three/style';
import { drawing } from './drawing.entry';
import { type Handle, type Selection } from './editorEdit';
import { cameraAxes, fitView, type View } from './editorView';
import { Envelope, meshMeasure, resultBounds } from './editorBounds';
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
  let drag: ActiveDrag | undefined;
  let picking:
    { targets: PickTarget[]; axes: ReturnType<typeof cameraAxes>; width: number; height: number } | undefined;
  let selectedBody: BodyTarget | undefined;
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
  function beginBodyDrag(e: PointerEvent, target: BodyTarget, axes: ReturnType<typeof cameraAxes>, height: number) {
    if (!doc || !result || !men || isPlaying() || drag || !e.isPrimary || e.button !== 0) return;
    const s = select(target.who, pointHandle(target.part) ? target.part : 'hips');
    if (!s) return;
    e.preventDefault();
    e.stopPropagation();
    selectedBody = target;
    const mode = document.getElementById('manipulation-mode');
    drag = captureGesture(
      e,
      doc,
      result,
      time,
      men,
      s,
      target,
      axes,
      height,
      blendRange(),
      mode instanceof HTMLSelectElement && mode.value === 'turn'
    );
    stage.setPointerCapture(e.pointerId);
    report(target.who + ' ' + target.part + ' selected');
  }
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
    overlay?.draw(men, doc, result, time, [a, d], drag?.gesture.original ?? undo.at(-1));
    renderer.render(scene, camera);
    clipping.draw(men, result.poses.find((p) => p.seconds === time)?.id ?? time.toFixed(2) + 's', axes, w, h);
    if (!isPlaying() && !drag) refreshDetail();
    handles.replaceChildren();
    const clock = element('clock', HTMLSpanElement);
    clock.textContent = time.toFixed(2) + 's / ' + lengthOf(result).toFixed(2) + 's';
    if (isPlaying()) return void (picking = undefined);
    const picks = bodyTargets(men);
    picking = { targets: picks, axes, width: w, height: h };
    drawBodyMarkers(
      handles,
      picks,
      axes,
      w,
      h,
      selectedBody,
      (who, part) => {
        const s = select(who, pointHandle(part) ? part : 'hips');
        return s && doc ? { doc, s } : undefined;
      },
      beginBodyDrag,
      (target) => {
        selectedBody = target;
        report(target.who + ' ' + target.part + ' selected');
      }
    );
    rotationGrips(handles, men, axes, w, h, {
      current: () =>
        !drag && doc && result && men ? { doc, result, time, scales: [sizeOf(men.attacker), sizeOf(men.defender)] } : undefined,
      stop,
      report,
      preview: (next, seconds) => {
        doc = next;
        result = doc.results.find((r) => r.id === outcome.value);
        time = seconds;
        draw();
      },
      commit: (before, next, step) => {
        undo.push(before);
        versionPanel.saved(before, next);
        doc = next;
        rebuildTimeline();
        seek(step);
      },
    });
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
    scales: () => (men ? [sizeOf(men.attacker), sizeOf(men.defender)] : [1, 1]),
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
    if (history === 'record' && doc) undo.push(doc);
    if (history === 'record') versionPanel.saved(doc, checked.move);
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
    if (e.target !== renderer.domElement || !e.isPrimary || e.button !== 0) return;
    if (picking && !e.altKey) {
      const rect = stage.getBoundingClientRect();
      const hit = pickBody(
        picking.targets,
        picking.axes,
        picking.width,
        picking.height,
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      if (hit) {
        beginBodyDrag(e, hit, picking.axes, picking.height);
        return;
      }
    }
    if (view !== 'orbit') return;
    orbit = { x: e.clientX, y: e.clientY, yaw, pitch };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag && men && e.pointerId === drag.pointer) {
      const g = drag.gesture;
      const next = previewManipulation(g, e.clientX - drag.x, e.clientY - drag.y);
      if (next === g.original && doc === drag.before) return;
      doc = next;
      time =
        doc.results.find((r) => r.id === g.selected.result)?.poses.find((p) => p.id === g.selected.pose)?.seconds ??
        drag.timeBefore;
      report(blendNotice(g.original, doc, g.selected));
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
      const inserted = drag.before !== drag.gesture.original;
      const committed = !cancel && doc && doc !== drag.gesture.original && doc !== drag.before;
      const selected = drag.gesture.selected.pose;
      if (!committed) {
        doc = drag.before;
        time = drag.timeBefore;
      } else if (doc) {
        undo.push(drag.before);
        versionPanel.saved(drag.before, doc);
      }
      drag = undefined;
      if (inserted && committed) {
        rebuildTimeline();
        seek(selected);
      } else refresh();
    }
    orbit = undefined;
  };
  stage.addEventListener('pointerup', (e) => {
    if (!drag || drag.pointer === e.pointerId) finish(false);
  });
  stage.addEventListener('pointercancel', (e) => {
    if (!drag || drag.pointer === e.pointerId) finish(true);
  });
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
  presetPanel(
    () => (!doc || !result || !men || drag ? undefined : { doc, result, men, time, sizes: sizes() }),
    (next) => {
      stop();
      panel.commit(next.move);
      rebuildTimeline();
      seek(next.key);
    }
  );
  turnPanel(panel);
  const refreshDetail = detailPanel(panel);
  clipping.onToggle(draw);
  fileControls(
    () => doc,
    (value) => open(value, false, 'record')
  );
  scrubControls(seek, (seconds) => (time = seconds), stop, draw);
  outcome.onchange = chooseResult;
  for (const v of ['front', 'side', 'top', 'behind', 'orbit', 'match'] as const)
    button(v).onclick = () => {
      view = v;
      draw();
    };
  fillRoster(rosterA, rosterB);
  bindRosterReload(stop, loadMen);
  const source = editorMoveSource(store);
  const current = () => doc;
  const acceptDraft = (move: Move) => open(move, false, 'record');
  referencePanel(current, acceptDraft);
  authorPanel(current, acceptDraft, report, source);
  await bindMovePicker((value) => open(value, true), stop, store, source);
  await loadMen();
}
void start().catch((e) => report(String(e)));
