import { presetPanel, scrubControls } from './editorPresetPanel';
import { finishBodyDrag } from './editorSticky';
import { captureGesture, type ActiveDrag } from './editorGesture';
import { previewManipulation } from './editorManipulation';
import { bodyTargets, pointHandle, pickBody, type BodyTarget } from './editorPicking';
import { playbackControls, fileControls } from './editorTransport';
import { workspaceControls } from './editorWorkspace';
import { referencePanel } from './reference/panel';
import { editorMoveSource } from './editorMoveSource';
import { authorPanel } from './editorCreatePanel';
import { paneWidgets, bindViewportButtons } from './editorPaneWidgets';
import { timelinePanel } from './editorTimelinePanel';
import { localVersions } from './editorVersionStore';
import { clipOverlay } from './editorClipping';
import { commitWithSeparation, separatedPose } from './editorSeparation';
import { bodyCapsules, type PartRadii } from '../../src/scenes/three/fromFile/capsules';
import { rosterMeasurements } from '../../src/scenes/three/fromFile/rosterMeasurements';
import type { Capsule } from '../../src/data/moveFile/clipping';
import { detailPanel, type DetailPanelOptions } from './editorDetailPanel';
import { overlays } from './editorStageOverlay';
import { sizePanels, fillRoster } from './editorSizePanel';
import { editableOrThrow } from './editorDraftRead';
import type { Move, Result } from '../../src/data/moveFile/move';
import { lengthOf, momentAt, type Role } from '../../src/data/moveFile/sample';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { sizeOf } from '../../src/scenes/three/fromFile/parts';
import { light } from '../../src/scenes/three/style';
import { drawing } from './drawing.entry';
import { type Handle, type Selection } from './editorEdit';
import { editorViewport, type ViewFrame, type ViewPane } from './editorViewport';
import { Envelope, meshMeasure, resultBounds } from './editorBounds';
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
  outcome,
  key,
  timeline,
  rosterA,
  rosterB,
} from './editorDom';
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
  let drag: (ActiveDrag & { pane: ViewPane }) | undefined;
  let selectedBody: BodyTarget | undefined;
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
  const radiiCache = new WeakMap<Skeleton, PartRadii>();
  const radiiOf = (sk: Skeleton): PartRadii => {
    let radii = radiiCache.get(sk);
    if (!radii) {
      radii = rosterMeasurements(sk, three).radii;
      radiiCache.set(sk, radii);
    }
    return radii;
  };
  // Bodies should touch, not sink: after a commit, nudge the defender at the edited key
  // sideways until the measured shapes separate. Grips, planted feet and vertical stacks
  // (carries, a man down) are left exactly as authored by bodySeparation's guards.
  function separate(next: Move, poseId?: string): Move {
    if (!men) return next;
    const toggle = document.getElementById('separate-bodies');
    if (!(toggle instanceof HTMLInputElement) || !toggle.checked) return next;
    const resultId = outcome.value;
    const pose = poseId ?? resultIdOf(next, resultId, time);
    if (!pose) return next;
    const [a, d] = sizes();
    const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
    const capsulesAt = (candidate: Move): readonly Capsule[] => {
      const r = candidate.results.find((x) => x.id === resultId);
      const p = r?.poses.find((x) => x.id === pose);
      if (!r || !p || !men) return [];
      poseAt(
        men,
        (t) => momentAt(candidate, r, t, a, d),
        p.seconds,
        candidate.category,
        r.poses.find((x) => x.id === r.impact?.pose)?.seconds
      );
      return [
        ...bodyCapsules('attacker', men.attacker, radiiOf(men.attacker)),
        ...bodyCapsules('defender', men.defender, radiiOf(men.defender)),
      ];
    };
    const separated = separatedPose(next, resultId, pose, [a, d], spread, capsulesAt, input('pairing').checked);
    if (separated !== next) report('Bodies nudged apart at ' + pose + ' so they touch, not sink');
    return separated;
  }
  function resultIdOf(candidate: Move, resultId: string, seconds: number): string | undefined {
    return candidate.results.find((r) => r.id === resultId)?.poses.find((p) => Math.abs(p.seconds - seconds) < 1e-6)
      ?.id;
  }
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
  function beginBodyDrag(e: PointerEvent, target: BodyTarget, frame: ViewFrame) {
    if (!doc || !result || !men || isPlaying() || drag || orbit || !e.isPrimary || e.button !== 0) return;
    const s = select(target.who, pointHandle(target.part) ? target.part : 'hips');
    if (!s) return;
    e.preventDefault();
    e.stopPropagation();
    selectedBody = target;
    const mode = document.getElementById('manipulation-mode');
    views.activate(frame.pane);
    drag = {
      ...captureGesture(
        e,
        doc,
        result,
        time,
        men,
        s,
        target,
        frame.axes,
        frame.height,
        blendRange(),
        mode instanceof HTMLSelectElement && mode.value === 'turn'
      ),
      pane: frame.pane,
    };
    frame.pane.element.setPointerCapture(e.pointerId);
    report(target.who + ' ' + target.part + ' selected');
  }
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
    overlay?.draw(men, doc, result, time, [a, d], drag?.gesture.original ?? undo.at(-1));
    const frames = views.draw(scene, envelope.corners(), drag && { pane: drag.pane, axes: drag.gesture.axes });
    clipping.draw(men, result.poses.find((p) => p.seconds === time)?.id ?? time.toFixed(2) + 's', frames);
    if (!isPlaying() && !drag) refreshDetail();
    element('clock', HTMLSpanElement).textContent = time.toFixed(2) + 's / ' + lengthOf(result).toFixed(2) + 's';
    paneWidgets(
      frames,
      men,
      isPlaying(),
      selectedBody,
      (who, part) => {
        const s = select(who, pointHandle(part) ? part : 'hips');
        return s && doc ? { doc, s } : undefined;
      },
      beginBodyDrag,
      (target) => {
        selectedBody = target;
        report(target.who + ' ' + target.part + ' selected');
      },
      {
        current: () =>
          !drag && doc && result && men
            ? { doc, result, time, scales: [sizeOf(men.attacker), sizeOf(men.defender)], sizes: sizes() }
            : undefined,
        stop,
        report,
        preview: (next, seconds) => {
          doc = next;
          result = doc.results.find((r) => r.id === outcome.value);
          time = seconds;
          draw();
        },
        commit: (before, next, step) => {
          const done = commitWithSeparation(next, 'pose', separate);
          undo.push(before);
          versionPanel.saved(before, done);
          doc = done;
          rebuildTimeline();
          seek(step);
        },
      }
    );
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
      const done = commitWithSeparation(next, 'timeline', separate);
      versionPanel.saved(doc, done);
      undo.push(doc);
      doc = done;
      rebuildTimeline();
    },
    seek,
    time: () => time,
    scales: () => (men ? [sizeOf(men.attacker), sizeOf(men.defender)] : [1, 1]),
    sizes,
  });
  function seek(id: string) {
    stop();
    versionPanel.selectKey(id);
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
    versionPanel.reset(result);
    reframe(true);
    draw();
  }
  function open(value: unknown, catalog = false, history: 'clear' | 'record' | 'keep' = 'clear') {
    const checked = editableOrThrow(value);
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
          const next = editableOrThrow(restored);
          doc = next.move;
          chooseResult();
          report(next.move.name + (next.warnings.length ? ': ' + next.warnings.join('; ') : ''));
        },
        active
      );
    report(doc.name + (checked.warnings.length ? ': ' + checked.warnings.join('; ') : ''));
  }
  stage.addEventListener('pointerdown', (e) => {
    const pane = views.paneFor(e.target);
    if (!pane || drag || orbit || !e.isPrimary || e.button !== 0) return;
    views.activate(pane);
    if (e.target !== pane.element) return;
    const frame = views.frameFor(pane);
    if (men && frame && !e.altKey && !isPlaying()) {
      const rect = pane.element.getBoundingClientRect();
      const hit = pickBody(
        bodyTargets(men),
        frame.axes,
        frame.width,
        frame.height,
        e.clientX - rect.left,
        e.clientY - rect.top
      );
      if (hit) {
        beginBodyDrag(e, hit, frame);
        return;
      }
    }
    if (pane.view !== 'orbit') return;
    orbit = { x: e.clientX, y: e.clientY, yaw: pane.yaw, pitch: pane.pitch, pane, pointer: e.pointerId };
    pane.element.setPointerCapture(e.pointerId);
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
    } else if (orbit && orbit.pointer === e.pointerId) {
      orbit.pane.yaw = orbit.yaw + (e.clientX - orbit.x) / 180;
      orbit.pane.pitch = Math.max(-1.4, Math.min(1.4, orbit.pitch + (e.clientY - orbit.y) / 180));
      draw();
    }
  });
  const finish = (cancel: boolean, pointer?: number, point?: PointerEvent) => {
    const capture = drag ?? orbit;
    if (!capture || (pointer !== undefined && capture.pointer !== pointer)) return;
    if (drag) {
      const done = finishBodyDrag(drag, doc, cancel, point, men, views.frameFor(drag.pane));
      doc = done.committed
        ? commitWithSeparation(done.move, 'pose', (move) => separate(move, done.selected))
        : done.move;
      if (!done.committed) time = drag.timeBefore;
      else {
        undo.push(drag.before);
        versionPanel.saved(drag.before, doc);
      }
      drag = undefined;
      if (done.inserted && done.committed) {
        rebuildTimeline();
        seek(done.selected);
      } else refresh();
      if (done.message) report(done.message);
    }
    orbit = undefined;
    if (capture.pane.element.hasPointerCapture(capture.pointer))
      capture.pane.element.releasePointerCapture(capture.pointer);
  };
  stage.addEventListener('pointerup', (e) => finish(false, e.pointerId, e));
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
  const commitPanel = (next: Move, kind: 'pose' | 'timeline') => {
    if (!doc || doc === next) return;
    const done = commitWithSeparation(next, kind, separate);
    versionPanel.saved(doc, done);
    undo.push(doc);
    doc = done;
    refresh();
  };
  const panel: DetailPanelOptions = {
    current: () => doc,
    select: (who) =>
      !isPlaying() && !drag && result?.poses.find((p) => p.id === key.value)?.seconds === time
        ? select(who, 'hips')
        : undefined,
    commit: (next) => commitPanel(next, 'pose'),
    commitMetadata: (next) => commitPanel(next, 'timeline'),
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
  bindViewportButtons(views.choose, draw);
  fillRoster(rosterA, rosterB);
  bindRosterReload(stop, loadMen);
  const source = editorMoveSource(store);
  const acceptDraft = (move: Move) => open(move, false, 'record');
  referencePanel(() => doc, acceptDraft);
  authorPanel(() => doc, acceptDraft, report, source);
  workspaceControls();
  await bindMovePicker((value) => open(value, true), stop, store, source);
  await loadMen();
}
void start().catch((e) => report(String(e)));
