/** The match uses the same deterministic sampler and poser as the editor, for the chosen result. */
import type { Move, Result } from '../../../data/moveFile/move';
import { momentAt, lengthOf, type Size } from '../../../data/moveFile/sample';
import { poseAt, poseClock, type Men } from './pose';
import type { Skeleton } from './skeleton';
const sizeOf = (man: Skeleton): Size => (man.height() < 1.7 ? 'small' : man.height() > 2 ? 'huge' : 'medium');

export function filePlayback(men: Men, file: Move, result: Result) {
  const [a, d] = [sizeOf(men.attacker), sizeOf(men.defender)];
  const time = (id?: string | null) => result.poses.find((p) => p.id === id)?.seconds;
  const impact = time(result.impact?.pose);
  const held = time(result.heldPose);
  const length = lengthOf(result);
  const sample = (seconds: number) => momentAt(file, result, seconds, a, d);
  const clock = poseClock();
  let last = -1;
  return {
    length: length * 1000,
    impact: impact === undefined ? undefined : impact * 1000,
    held: held === undefined ? undefined : held * 1000,
    sound: result.impact?.sound,
    draw(ms: number) {
      const seconds = Math.max(0, Math.min(ms / 1000, length));
      if (seconds !== last) {
        poseAt(men, sample, seconds, file.category, impact, clock);
        last = seconds;
      }
      return { a: men.attacker.at('pelvis'), b: men.defender.at('pelvis') };
    },
  };
}
