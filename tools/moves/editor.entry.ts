import { bones } from './editorHandleBones';
import { playbackControls, fileControls } from './editorTransport';
import { referencePanel } from './reference/panel';
import { editorMoveSource } from './editorMoveSource';
import { authorPanel } from './editorCreatePanel';
import { dragMarker, dragTargetWorld } from './editorDragTarget';
import { dragKeyAt } from './editorTimeline';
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
import { dragWorld } from './editorView';
import { editorViewport, type ViewAxes, type ViewFrame, type ViewPane } from './editorViewport';
import { Envelope, meshMeasure, resultBounds } from './editorBounds';
import { blendPointEdit, type BlendRange } from './editorBlend';
import { blendNotice, blendRange, turnPanel } from './editorTurnPanel';
import {
  element,
  input,
  button,
  stage,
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
type LegacyMarker = { who: Role; handle: Handle; world: Vec; anchored: boolean };
async function start() {
  const { models, three, clone } = await drawing();
  const views = editorViewport(stage, three);
  const clipping = clipOverlay(views.panes);
  let scene = new three.Scene(),
    men: Men | undefined;
  let overlay: ReturnType<typeof overlays> | undefined;
  let doc: Move | undefined, result: Result | undefined;
  let time = 0;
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
        before: Move;
        timeBefore: number;
        selected: Selection;
        world: Vec;
        targetWorld: Vec;
        x: number;
        y: number;
        release: boolean;
        blend: BlendRange;
        axes: ViewAxes;
        pane: ViewPane;
        height: number;
        pointer: number;
      }
    | undefined;
  let orbit: { x: number; y: number; yaw: number; pitch: number; pane: ViewPane; pointer: number } | undefined;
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
      views.clear();
      clipping.clear();
      element('clock', HTMLSpanElement).textContent = '0.00s / 0.00s';
      refreshDetail();
      return;
    }
    const [a, d] = sizes();
    poseAt(
      men,
      (t) => momentAt(doc!, result!, t, a, d),
      time,
      doc.category,
      result.poses.find((p) => p.id === result?.impact?.pose)?.seconds
    );
    envelope.include(measure(men));
    overlay?.draw(men, doc, result, time, [a, d], drag?.original ?? undo.at(-1));
    const frames = views.draw(scene, envelope.corners(), drag);
    clipping.draw(men, result.poses.find((p) => p.seconds === time)?.id ?? time.toFixed(2) + 's', frames);
    if (!isPlaying() && !drag) refreshDetail();
    element('clock', HTMLSpanElement).textContent = time.toFixed(2) + 's / ' + lengthOf(result).toFixed(2) + 's';
    const targets: LegacyMarker[] = [];
    if (!isPlaying())
      for (const who of ['attacker', 'defender'] as const)
        for (const handle of HANDLES) {
          const selected = select(who, handle);
          if (!selected) continue;
          targets.push({
            who,
            handle,
            world: partAt(men[who], bones[handle], [0, 0, 0]),
            anchored: locked(selectionAt(doc, selected).man, handle),
          });
        }
    views.markers(
      frames,
      targets,
      ({ who, handle, anchored }, x, y) => dragMarker(who, handle, x, y, anchored),
      beginDrag
    );
  }
  function beginDrag(e: PointerEvent, { who, handle, world }: LegacyMarker, frame: ViewFrame) {
    if (!doc || !result || !men || drag || orbit || !e.isPrimary || e.button !== 0) return;
    const s = select(who, handle);
    if (!s) return;
    e.preventDefault();
    e.stopPropagation();
    const before = doc,
      timeBefore = time;
    const [a, d] = [sizeOf(men.attacker), sizeOf(men.defender)];
    const added = dragKeyAt(doc, result, time, [a, d]);
    doc = added.move;
    time = added.seconds;
    const at = { ...s, pose: added.key };
    const man = selectionAt(doc, at).man;
    drag = {
      original: doc,
      before,
      timeBefore,
      selected: at,
      world,
      targetWorld: dragTargetWorld(doc, man, handle, (a + d) / 2, who === 'attacker' ? a : d, world),
      x: e.clientX,
      y: e.clientY,
      release: locked(man, handle),
      blend: blendRange(),
      axes: frame.axes,
      pane: frame.pane,
      height: frame.height,
      pointer: e.pointerId,
    };
    frame.pane.element.setPointerCapture(e.pointerId);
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
    const pane = views.paneFor(e.target);
    if (!pane || drag || orbit || !e.isPrimary || e.button !== 0) return;
    views.activate(pane);
    if (pane.view !== 'orbit' || e.target !== pane.element) return;
    orbit = { x: e.clientX, y: e.clientY, yaw: pane.yaw, pitch: pane.pitch, pane, pointer: e.pointerId };
    pane.element.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag && men && drag.pointer === e.pointerId) {
      if (e.clientX === drag.x && e.clientY === drag.y && doc === drag.original) return;
      const world = dragWorld(drag.world, drag.axes, e.clientX - drag.x, e.clientY - drag.y, drag.height);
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
    } else if (orbit && orbit.pointer === e.pointerId) {
      orbit.pane.yaw = orbit.yaw + (e.clientX - orbit.x) / 180;
      orbit.pane.pitch = Math.max(-1.4, Math.min(1.4, orbit.pitch + (e.clientY - orbit.y) / 180));
      draw();
    }
  });
  const finish = (cancel: boolean, pointer?: number) => {
    const capture = drag ?? orbit;
    if (!capture || (pointer !== undefined && capture.pointer !== pointer)) return;
    if (drag) {
      const inserted = drag.before !== drag.original;
      const committed = !cancel && doc && doc !== drag.original;
      const selected = drag.selected.pose;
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
    if (capture.pane.element.hasPointerCapture(capture.pointer))
      capture.pane.element.releasePointerCapture(capture.pointer);
  };
  stage.addEventListener('pointerup', (e) => finish(false, e.pointerId));
  stage.addEventListener('pointercancel', (e) => finish(true, e.pointerId));
  stage.addEventListener('lostpointercapture', (e) => finish(true, e.pointerId));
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
      views.choose(v);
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
