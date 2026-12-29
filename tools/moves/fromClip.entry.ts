// Runs in the page: reads a reviewed Blender clip pair pose by pose and writes it in move-file terms. With `compare`,
// draws the clip and the move file side by side instead.
import type { BODY_POINTS, Man, Target } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import { momentAt } from '../../src/data/moveFile/sample';
import {
  about,
  dot,
  frame,
  inverse,
  mix,
  scale,
  stance,
  sub,
  times,
  turn,
  type Quat,
  type Vec,
  unit,
} from '../../src/data/moveFile/vec';
import { partAt, sizeOf } from '../../src/scenes/three/fromFile/parts';
import { poseAt, type Men } from '../../src/scenes/three/fromFile/pose';
import { Skeleton } from '../../src/scenes/three/fromFile/skeleton';
import { drawing } from './drawing.entry';
import { Envelope, meshMeasure } from './editorBounds';
import { fitView } from './editorView';
import { clipPlace, ringTarget, ringSpanAt, hipsOrigin, originX, type RingSpan } from './fromClipCorner';
import { light } from '../../src/scenes/three/style';

type Role = 'attacker' | 'defender';
export interface Hold {
  who: Role;
  limb: 'leftHand' | 'rightHand';
  part: (typeof BODY_POINTS)[number];
  from: number;
  to: number;
}
export interface Request {
  id: string;
  moments: [name: string, seconds: number][];
  holds: Hold[];
  attacker: string;
  defender: string;
  /** Where the middle of the start mark is in the clip, along the ring. */
  middle: number;
  category: string;
  corner?: number;
  ringSpans?: RingSpan[];
  compare?: Move;
}

const loaded = async (request: Request) => {
  const { models, three: THREE, clone, clip } = await drawing();
  const man = async (model: string, side: 'A' | 'B') => {
    const root = clone(await models.model(model));
    const skeleton = new Skeleton(THREE, root);
    const mixer = new THREE.AnimationMixer(root);
    const animation = clip(`${request.id}_${side}`);
    const action = mixer.clipAction(animation);
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    const at = (seconds: number) => {
      action.time = Math.min(seconds, animation.duration - 0.001);
      mixer.update(0);
      skeleton.holder.updateMatrixWorld(true);
    };
    return { skeleton, at };
  };
  return { THREE, attacker: await man(request.attacker, 'A'), defender: await man(request.defender, 'B') };
};

/** Degrees that make `build` come closest to `want`, staying near `start` where more than one answer works. */
function fit(build: (v: number[]) => Quat, want: Quat, start: number[]): number[] {
  const cost = (v: number[]) => {
    const got = build(v);
    const same = Math.abs(got[0] * want[0] + got[1] * want[1] + got[2] * want[2] + got[3] * want[3]);
    return 1 - same + v.reduce((sum, x, i) => sum + (x - start[i]) ** 2, 0) * 2e-8;
  };
  let best = [...start];
  let low = cost(best);
  for (let step = 45; step > 0.2; step /= 2) {
    for (let moved = true; moved;) {
      moved = false;
      for (let i = 0; i < best.length; i++) {
        for (const by of [step, -step]) {
          const next = best.map((x, j) => (j === i ? x + by : x));
          const c = cost(next);
          if (c < low - 1e-9) [best, low, moved] = [next, c, true];
        }
      }
    }
  }
  return best.map((x) => Math.round(x));
}

const cm = (x: number) => Math.round(x * 100) / 100;
const spot = (v: Vec) => ({ forward: cm(v[0]), up: cm(v[1]), right: cm(v[2]) });

/** A foot that stays down is held on one spot; one that really travels along the mat is marked as sliding. */
function plant(poses: readonly Record<Role, Man>[]): void {
  for (const who of ['attacker', 'defender'] as const) {
    for (const name of ['leftFoot', 'rightFoot'] as const) {
      let held: Target | null = null;
      for (const pose of poses) {
        const foot = pose[who][name];
        const target = foot.target;
        if (target.kind !== 'space' || target.up > 0) {
          held = null;
        } else if (
          held?.kind === 'space' &&
          Math.hypot(target.forward - held.forward, target.right - held.right) < 0.12
        ) {
          foot.target = { ...held };
        } else {
          if (held) foot.slides = 'yes';
          held = target;
        }
      }
    }
  }
}

async function read(request: Request): Promise<string> {
  const { attacker, defender } = await loaded(request);
  const men: Men = { attacker: attacker.skeleton, defender: defender.skeleton };
  const spread = (sizeOf(men.attacker) + sizeOf(men.defender)) / 2;
  const last: Record<Role, number[]> = { attacker: [0, 0, 0], defender: [180, 0, 0] };
  const anchors = new Map<string, Target>();
  const poses = request.moments.map(([id, seconds]) => {
    attacker.at(seconds);
    defender.at(seconds);
    const one = (who: Role): Man => {
      const man = men[who];
      const size = sizeOf(man);
      const at = (bone: string) => man.at(bone);
      /** A world place in file terms. */
      const place = (p: Vec): Vec => [(p[0] - originX(request)) / spread, p[1] / size, p[2] / spread];
      const hipsTurn = frame(sub(at('spine_01'), at('pelvis')), sub(at('thigh_r'), at('thigh_l')));
      const stoodHips = frame(
        sub(man.stood('spine_01'), man.stood('pelvis')),
        sub(man.stood('thigh_r'), man.stood('thigh_l'))
      );
      const whole = times(hipsTurn, inverse(stoodHips));
      const [facing, pitch, roll] = fit((v) => stance(v[0], v[1], v[2]), whole, last[who]);
      last[who] = [facing, pitch, roll];
      const body = stance(facing, pitch, roll);
      const relative = (name: string) => times(inverse(body), man.turned(name));
      const chestTurn = (v: number[]): Quat => {
        let q: Quat = [0, 0, 0, 1];
        for (let i = 0; i < 3; i++) {
          q = times(times(about([0, 0, 1], -v[0] / 3), about([1, 0, 0], v[1] / 3)), q);
          q = times(about([0, 1, 0], -v[2] / 3), q);
        }
        return q;
      };
      const chest = fit(chestTurn, relative('spine_03'), [0, 0, 0]);
      const head = fit(
        (v) => times(about([0, 1, 0], -v[1]), about([0, 0, 1], -v[0])),
        times(inverse(man.turned('spine_03')), man.turned('Head')),
        [0, 0]
      );
      /** The way the middle joint points off the line from root to end, in the body's own directions. */
      const pole = (root: string, joint: string, end: string, turns: string) => {
        const line = unit(sub(at(end), at(root)));
        const out = sub(at(joint), at(root));
        const side = sub(out, scale(line, dot(out, line)));
        return spot(turn(inverse(man.turned(turns)), unit(side)));
      };
      const hand = (s: 'l' | 'r', limb: Hold['limb']): Man['leftHand'] => {
        const palm = mix(at(`hand_${s}`), at(`middle_01_${s}`), 0.6);
        const hold = request.holds.find(
          (h) => h.who === who && h.limb === limb && seconds >= h.from && seconds <= h.to
        );
        let target: Target = { kind: 'space', from: 'start', ...spot(place(palm)) };
        if (hold) {
          const other: Role = who === 'attacker' ? 'defender' : 'attacker';
          // where the palm is, measured in the held part's own directions
          const zero = partAt(men[other], hold.part, [0, 0, 0]);
          const axis = (v: Vec) => unit(sub(partAt(men[other], hold.part, v), zero));
          const gap = sub(palm, zero);
          const own = scale(
            [dot(gap, axis([1, 0, 0])), dot(gap, axis([0, 1, 0])), dot(gap, axis([0, 0, 1]))],
            1 / sizeOf(men[other])
          );
          target = { kind: 'body', who: other, part: hold.part, offset: spot(own) };
        }
        const ring = ringSpanAt(request.ringSpans ?? [], who, limb, seconds);
        if (ring) target = ringTarget(request, ring.part, palm);
        return {
          shape: hold || ring ? 'grip' : 'open',
          target,
          palm: null,
          elbow: pole(`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, 'spine_03'),
        };
      };
      const foot = (s: 'l' | 'r'): Man['leftFoot'] => {
        const ankle = at(`foot_${s}`);
        const height = man.stood(`foot_${s}`)[1];
        const lifted = ankle[1] - height > 0.05;
        const where = place(ankle);
        const ring = ringSpanAt(request.ringSpans ?? [], who, s === 'l' ? 'leftFoot' : 'rightFoot', seconds);
        const toes = ring?.touches === 'toes';
        const bone = toes ? `ball_${s}` : `foot_${s}`;
        const restHeight = man.stood(bone)[1];
        const measured = sub(at(bone), [0, restHeight, 0]);
        const contact: Vec = [measured[0], ring?.surfaceHeight ?? measured[1], measured[2]];
        if (ring && !anchors.has(ring.id)) anchors.set(ring.id, ringTarget(request, ring.part, contact));
        return {
          target: ring
            ? (anchors.get(ring.id) ?? ringTarget(request, ring.part, contact))
            : { kind: 'space', from: 'start', ...spot([where[0], lifted ? where[1] : 0, where[2]]) },
          touches: toes ? 'toes' : 'sole',
          slides: 'no',
          knee: pole(`thigh_${s}`, `calf_${s}`, `foot_${s}`, 'pelvis'),
        };
      };
      return {
        hips: clipPlace(
          request,
          at('pelvis'),
          spread,
          size,
          hipsOrigin(request, who, seconds, request.ringSpans ?? [])
        ),
        facing,
        pitch,
        roll,
        chest: { bend: chest[0], side: chest[1], twist: chest[2] },
        head: { nod: head[0] || 1, turn: head[1] },
        leftHand: hand('l', 'leftHand'),
        rightHand: hand('r', 'rightHand'),
        leftFoot: foot('l'),
        rightFoot: foot('r'),
      };
    };
    return { id, seconds, ease: 'steady' as const, attacker: one('attacker'), defender: one('defender') };
  });
  plant(poses);
  return JSON.stringify(poses);
}

/** Left: the reviewed clip as the game plays it. Right: the move file, on the same two men. */
async function compare(request: Request): Promise<string> {
  const clip = await loaded(request);
  const file = await loaded(request);
  const { THREE } = clip;
  const result: Result = request.compare!.results[0];
  const scene = (pair: typeof clip) => {
    const s = new THREE.Scene();
    light(THREE, s);
    s.add(pair.attacker.skeleton.holder);
    s.add(pair.defender.skeleton.holder);
    s.add(new THREE.GridHelper(6, 12));
    return s;
  };
  const [left, right] = [scene(clip), scene(file)];
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  const [w, h] = [520, 520];
  renderer.setSize(w, h);
  renderer.setClearColor(0x334455);
  const sheet = document.createElement('canvas');
  sheet.width = w * 2;
  sheet.height = h;
  const ctx = sheet.getContext('2d')!;
  const impact = result.poses.find((p) => p.id === result.impact?.pose)?.seconds;
  const end = result.poses[result.poses.length - 1].seconds;
  const frames: string[] = [];
  const men: Men = { attacker: file.attacker.skeleton, defender: file.defender.skeleton };
  const sample = (t: number) => {
    clip.attacker.at(t);
    clip.defender.at(t);
    // the clip stands the men about its own middle; bring it to the file's
    clip.attacker.skeleton.holder.position.set(-originX(request), 0, 0);
    clip.defender.skeleton.holder.position.set(-originX(request), 0, 0);
    poseAt(men, (s) => momentAt(request.compare!, result, s, 'medium', 'medium'), t, request.compare!.category, impact);
  };
  // Fit both complete performances in the same fixed camera, including skinned vertices and loose limbs.
  const bounds = new Envelope();
  const measure = meshMeasure(THREE);
  const original: Men = { attacker: clip.attacker.skeleton, defender: clip.defender.skeleton };
  for (let t = 0; t <= end + 1e-9; t += 1 / 20) {
    sample(t);
    bounds.include(measure(original));
    bounds.include(measure(men));
  }
  const view = fitView('orbit', Math.atan2(1.5, 9), Math.atan2(1.3, Math.hypot(1.5, 9)), bounds.corners(), w, h);
  const camera = new THREE.OrthographicCamera(-view.half, view.half, view.half, -view.half, 0.1, 100);
  camera.position.set(...view.position);
  camera.lookAt(...view.center);
  for (let t = 0; t <= end + 1e-9; t += 1 / 20) {
    sample(t);
    renderer.render(left, camera);
    ctx.drawImage(renderer.domElement, 0, 0);
    renderer.render(right, camera);
    ctx.drawImage(renderer.domElement, w, 0);
    ctx.fillStyle = '#fff';
    ctx.font = '22px sans-serif';
    ctx.fillText('original animation', 12, 30);
    ctx.fillText('from the move file', w + 12, 30);
    frames.push(sheet.toDataURL('image/png'));
  }
  return JSON.stringify(frames);
}

Object.assign(window, { run: (r: Request) => (r.compare ? compare(r) : read(r)) });
