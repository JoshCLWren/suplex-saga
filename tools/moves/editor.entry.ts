import pool from "../../src/data/openPool.json";
import { readMove } from "../../src/data/moveFile/check";
import type { Move, Result } from "../../src/data/moveFile/move";
import {
  lengthOf,
  momentAt,
  type Role,
  type Size,
} from "../../src/data/moveFile/sample";
import { add, sub, type Vec } from "../../src/data/moveFile/vec";
import { poseAt, type Men } from "../../src/scenes/three/fromFile/pose";
import { Skeleton } from "../../src/scenes/three/fromFile/skeleton";
import { partAt, sizeOf } from "../../src/scenes/three/fromFile/parts";
import { light } from "../../src/scenes/three/style";
import { drawing } from "./drawing.entry";
import {
  dragPoint,
  exportMove,
  HANDLES,
  locked,
  selectionAt,
  type Handle,
  type Selection,
} from "./editorEdit";
import { cameraAxes, dragWorld, project, type View } from "./editorView";

function element<T extends HTMLElement>(id: string, kind: { new (): T }): T {
  const node = document.getElementById(id);
  if (!(node instanceof kind)) throw new Error("Missing " + id);
  return node;
}
const sel = (id: string) => element(id, HTMLSelectElement);
const input = (id: string) => element(id, HTMLInputElement);
const button = (id: string) => element(id, HTMLButtonElement);
const stage = element("stage", HTMLDivElement);
const status = element("status", HTMLParagraphElement);
const handles = element("handles", HTMLDivElement);
const report = (message: string) => (status.textContent = message);
const addOption = (s: HTMLSelectElement, value: string, title = value) =>
  s.add(new Option(title, value));
const outcome = sel("outcome"),
  key = sel("key"),
  timeline = input("timeline");
const rosterA = sel("attacker"),
  rosterB = sel("defender");
const sizeClass = (s: Skeleton): Size =>
  s.height() < 1.7 ? "small" : s.height() > 2 ? "huge" : "medium";

async function start() {
  const { models, three, clone } = await drawing();
  const renderer = new three.WebGLRenderer({ antialias: true });
  renderer.setClearColor(0x334455);
  stage.prepend(renderer.domElement);
  let scene = new three.Scene(),
    men: Men | undefined;
  let doc: Move | undefined, result: Result | undefined;
  let view: View = "side",
    yaw = 0.45,
    pitch = 0.22,
    time = 0;
  const undo: Move[] = [];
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
        axes: ReturnType<typeof cameraAxes>;
      }
    | undefined;
  let orbit: { x: number; y: number; yaw: number; pitch: number } | undefined;
  const bones: Record<Handle, Parameters<typeof partAt>[1]> = {
    hips: "hips",
    leftHand: "left_hand",
    rightHand: "right_hand",
    leftFoot: "left_foot",
    rightFoot: "right_foot",
  };
  const sizes = (): [Size, Size] =>
    men
      ? [sizeClass(men.attacker), sizeClass(men.defender)]
      : ["medium", "medium"];
  const select = (who: Role, handle: Handle): Selection | undefined =>
    result && key.value
      ? {
          result: result.id,
          pose: key.value,
          who,
          handle,
          sizes: sizes(),
          pairingOnly: input("pairing").checked,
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
      result.poses.find((p) => p.id === result?.impact?.pose)?.seconds,
    );
    const w = Math.max(1, stage.clientWidth),
      h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h);
    const axes = cameraAxes(view, yaw, pitch);
    const camera = new three.OrthographicCamera(
      (-axes.half * w) / h,
      (axes.half * w) / h,
      axes.half,
      -axes.half,
      0.1,
      40,
    );
    camera.position.set(...axes.position);
    camera.lookAt(...axes.center);
    renderer.render(scene, camera);
    handles.replaceChildren();
    if (result.poses.find((p) => p.id === key.value)?.seconds !== time && !drag)
      return;
    for (const who of ["attacker", "defender"] as const)
      for (const handle of HANDLES) {
        const s = select(who, handle);
        if (!s) continue;
        const world = partAt(men[who], bones[handle], [0, 0, 0]);
        const [x, y] = project(world, axes, w, h);
        const marker = document.createElement("button");
        const anchor = locked(selectionAt(doc, s).man, handle);
        marker.className = "marker " + who;
        marker.style.left = x + "px";
        marker.style.top = y + "px";
        marker.textContent =
          (who === "attacker" ? "A" : "B") +
          " " +
          handle +
          (anchor ? " 🔒" : "");
        marker.addEventListener("pointerdown", (e) => {
          if (!doc || !result) return;
          if (anchor && !input("release").checked) {
            report(
              "Locked anchor: enable Release anchor before dragging this limb.",
            );
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          const man = selectionAt(doc, s).man;
          const target = handle === "hips" ? man.hips : man[handle].target;
          const a = sizeOf(men!.attacker),
            d = sizeOf(men!.defender);
          const spread = (a + d) / 2,
            height = who === "attacker" ? a : d;
          const spot = target && "from" in target ? target : undefined;
          const targetWorld: Vec = spot
            ? [
                (spot.from === "corner"
                  ? doc.category === "toprope"
                    ? 1.5
                    : -1.5
                  : 0) +
                  spot.forward * spread,
                spot.up * (spot.from === "corner" ? 1 : height),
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
            release: input("release").checked,
            axes,
          };
          stage.setPointerCapture(e.pointerId);
        });
        handles.append(marker);
      }
  }
  async function loadMen() {
    const seq = ++loadSequence;
    report("Loading both roster men…");
    const [a, d] = await Promise.all([
      models.model(rosterA.value),
      models.model(rosterB.value),
    ]);
    if (seq !== loadSequence) return;
    men = {
      attacker: new Skeleton(three, clone(a)),
      defender: new Skeleton(three, clone(d)),
    };
    scene = new three.Scene();
    light(three, scene);
    scene.add(men.attacker.holder);
    scene.add(men.defender.holder);
    scene.add(new three.GridHelper(6, 12));
    report("Ready; select a key to drag.");
    draw();
  }
  function chooseResult() {
    result = doc?.results.find((r) => r.id === outcome.value);
    key.replaceChildren();
    for (const p of result?.poses ?? [])
      addOption(key, p.id, p.id + " (" + p.seconds + "s)");
    timeline.max = String(result ? lengthOf(result) : 0);
    time = 0;
    timeline.value = "0";
    draw();
  }
  function open(value: unknown) {
    const checked = readMove(value);
    if (!checked.ok) throw new Error(checked.problems.join("\n"));
    doc = checked.move;
    undo.length = 0;
    outcome.replaceChildren();
    for (const r of doc.results) addOption(outcome, r.id);
    chooseResult();
    report(doc.name + " · draft edits export as JSON");
  }
  stage.addEventListener("pointerdown", (e) => {
    if (view !== "orbit" || e.target !== renderer.domElement) return;
    orbit = { x: e.clientX, y: e.clientY, yaw, pitch };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (drag && men) {
      const world = dragWorld(
        drag.world,
        drag.axes,
        e.clientX - drag.x,
        e.clientY - drag.y,
        stage.clientHeight,
      );
      const [a, d] = [sizeOf(men.attacker), sizeOf(men.defender)];
      doc = dragPoint(
        drag.original,
        drag.selected,
        add(drag.targetWorld, sub(world, drag.world)),
        {
          spread: (a + d) / 2,
          height: drag.selected.who === "attacker" ? a : d,
          corner: doc?.category === "toprope" ? 1.5 : -1.5,
        },
        drag.release,
      );
      result = doc.results.find((r) => r.id === outcome.value);
      draw();
    } else if (orbit) {
      yaw = orbit.yaw + (e.clientX - orbit.x) / 180;
      pitch = Math.max(
        -1.4,
        Math.min(1.4, orbit.pitch + (e.clientY - orbit.y) / 180),
      );
      draw();
    }
  });
  const finish = (cancel: boolean) => {
    if (drag) {
      if (cancel) {
        doc = drag.original;
        result = doc.results.find((r) => r.id === outcome.value);
      } else if (doc !== drag.original) undo.push(drag.original);
      drag = undefined;
      input("release").checked = false;
      draw();
    }
    orbit = undefined;
  };
  stage.addEventListener("pointerup", () => finish(false));
  stage.addEventListener("pointercancel", () => finish(true));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") finish(true);
  });
  button("undo").onclick = () => {
    const before = undo.pop();
    if (before) {
      doc = before;
      result = doc.results.find((r) => r.id === outcome.value);
      draw();
    }
  };
  button("export").onclick = () => {
    try {
      if (!doc) return;
      const blob = new Blob([exportMove(doc)], { type: "application/json" });
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = doc.id + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (e) {
      report(String(e));
    }
  };
  input("file").onchange = async () => {
    try {
      const file = input("file").files?.[0];
      if (file) open(JSON.parse(await file.text()));
    } catch (e) {
      report(String(e));
    }
  };
  timeline.oninput = () => {
    time = Number(timeline.value);
    draw();
  };
  key.onchange = () => {
    time = result?.poses.find((p) => p.id === key.value)?.seconds ?? 0;
    timeline.value = String(time);
    draw();
  };
  outcome.onchange = chooseResult;
  for (const v of ["front", "side", "top", "behind", "orbit"] as const)
    button(v).onclick = () => {
      view = v;
      draw();
    };
  for (const row of pool) {
    const [id, name] = row;
    if (typeof id === "string" && typeof name === "string") {
      addOption(rosterA, id, name);
      addOption(rosterB, id, name);
    }
  }
  rosterB.selectedIndex = 1;
  const reload = () => {
    void loadMen().catch((e) => report(String(e)));
  };
  rosterA.onchange = reload;
  rosterB.onchange = reload;
  new ResizeObserver(() => draw()).observe(stage);
  const response = await fetch("/moves/body_slam.json");
  if (!response.ok) throw new Error("Default example unavailable");
  open(await response.json());
  await loadMen();
}
void start().catch((e) => report(String(e)));
