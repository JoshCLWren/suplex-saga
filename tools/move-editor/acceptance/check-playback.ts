import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import {
  MoveCatalogue,
  matchSpec,
  resultOf,
} from "../../../src/data/moveFile/catalogue";
import { filePlayback } from "../../../src/scenes/three/fromFile/matchPlayback";
import { rig } from "../../../tests/support/rig";

/** Reads exactly the JSON files downloaded by the browser exercise, not constructed replacements. */
const paths = process.argv.slice(2);
assert.equal(paths.length, 2, "Provide polished and newly created exports.");
const catalogue = new MoveCatalogue();
for (const path of paths) {
  const read = catalogue.put(JSON.parse(readFileSync(path, "utf8")));
  assert(read.ok, read.ok ? "" : read.problems.join("; "));
  assert.equal(
    read.move.status,
    "ready",
    path + " must be Ready to enter matches",
  );
}
assert.equal(
  catalogue.ready().length,
  2,
  "Both exported move IDs must be independent and playable",
);
for (const move of catalogue.ready()) {
  const spec = matchSpec(move);
  assert.equal(spec.rules.power, move.rules.power);
  assert.equal(spec.name, move.name);
  assert.deepEqual(spec.keys, [], "File poser must not use old clip keys.");
  for (const outcome of ["land", "dodge", "block"] as const) {
    const result = resultOf(move, outcome);
    assert(result, move.id + " missing " + outcome);
    for (const [a, d] of [
      [0.86, 1.17],
      [1, 1],
      [1.17, 0.86],
    ]) {
      const men = { attacker: rig(a), defender: rig(d) };
      const playback = filePlayback(men, move, result);
      const first = playback.draw(0);
      const second = playback.draw(playback.length * 0.43);
      const third = playback.draw(playback.length);
      assert(
        [
          ...first.a,
          ...first.b,
          ...second.a,
          ...second.b,
          ...third.a,
          ...third.b,
        ].every(Number.isFinite),
      );
      const repeat = filePlayback(
        { attacker: rig(a), defender: rig(d) },
        move,
        result,
      );
      assert.deepEqual(
        repeat.draw(playback.length * 0.43),
        second,
        "Scrub and play must agree.",
      );
      if (result.impact) {
        const impact = result.poses.find((p) => p.id === result.impact?.pose);
        assert.ok(impact, "Impact must reference a named pose.");
        assert.equal(playback.impact, impact.seconds * 1000);
      }
    }
  }
  console.log(
    "PASS game catalogue and production filePlayback:",
    move.id,
    "(3 outcomes × 3 sizes).",
  );
}
