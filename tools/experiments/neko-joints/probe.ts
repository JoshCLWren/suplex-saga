// Offline rig-selection experiment. See README.md; no dependency on the game runtime.
import { Bone, Group, Object3D, Matrix4, Vector3, Quaternion } from "three";
import { readFileSync } from "node:fs";
import { buildRig } from "@neko/rig";
import { Limits } from "@neko/limits";
import { turnInWorld, worldPos } from "@neko/ik";
if (!process.argv[2]) throw new Error("Pass at least one wrestler GLB path");
for (const path of process.argv.slice(2)) {
  const b = readFileSync(path);
  const g = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  const ids = new Set(g.skins.flatMap((s: any) => s.joints));
  const ns = g.nodes.map((a: any, i: number) => {
    const o = ids.has(i) ? new Bone() : new Object3D();
    o.name = a.name ?? "";
    if (a.matrix)
      new Matrix4()
        .fromArray(a.matrix)
        .decompose(o.position, o.quaternion, o.scale);
    else {
      if (a.translation) o.position.fromArray(a.translation);
      if (a.rotation) o.quaternion.fromArray(a.rotation);
      if (a.scale) o.scale.fromArray(a.scale);
    }
    return o;
  });
  g.nodes.forEach((a: any, i: number) =>
    a.children?.forEach((c: number) => ns[i].add(ns[c])),
  );
  const root = new Group();
  for (const i of g.scenes[g.scene ?? 0].nodes) root.add(ns[i]);
  root.updateMatrixWorld(true);
  const r = buildRig(root);
  const l = new Limits(r);
  console.log(path, [...r.human.keys()].length);
  for (const side of ["left", "right"])
    for (const [upper, lower, sign] of [
      ["upperLeg", "lowerLeg", -1],
      ["upperArm", "lowerArm", 1],
    ] as const) {
      const u = r.human.get(side + ":" + upper),
        n = r.human.get(side + ":" + lower);
      if (u == null || n == null) {
        throw new Error("Unmapped " + side + " " + lower);
      }
      const obj = r.nodes[n].object;
      const o = obj.quaternion.clone();
      const limb = worldPos(obj).sub(worldPos(r.nodes[u].object)).normalize();
      let bend = r.forward.clone().multiplyScalar(sign).projectOnPlane(limb);
      if (bend.length() < 0.4) bend = new Vector3(0, 1, 0).projectOnPlane(limb);
      const axis = limb.clone().cross(bend.normalize()).normalize();
      const result = [];
      for (const a of [0, 40, -40, -40]) {
        obj.quaternion.copy(o);
        obj.updateMatrixWorld(true);
        turnInWorld(
          obj,
          new Quaternion().setFromAxisAngle(axis, (a * Math.PI) / 180),
        );
        const x = l.tooFar(n);
        result.push(x ? [x.says, +x.by.toFixed(4)] : null);
      }
      obj.quaternion.copy(o);
      obj.updateMatrixWorld(true);
      console.log(side, lower, JSON.stringify(result));
      if (
        result[0] !== null ||
        result[2]?.[0] !== "bends backwards" ||
        JSON.stringify(result[2]) !== JSON.stringify(result[3])
      )
        process.exitCode = 1;
    }
}
