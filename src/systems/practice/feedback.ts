import { matchFiles } from '../../data/moveFile/catalogue';

// Technique notes describe the game's authored move and the real outcome,
// not a second animation evaluator or invented anatomical scoring system.
const technique: Readonly<Record<string, string>> = {
  quick_jabs: 'Keep that jab short, with your other hand ready.',
  knife_edge_chop: 'Sweep the open-hand edge across the upper chest, not a grab.',
  body_kick: 'Turn through the hip and bring your kicking foot back under you.',
  heavy_forearm: 'The forearm makes contact, not the fist. Keep the wrist firm.',
  iron_forearm: 'Lead with the forearm and keep your elbow and wrist together.',
  sidewalk_slam: 'Support the lift, then carry the receiver into the mat.',
  gutwrench_throw: 'Hold the body through the lift and turn together.',
  iron_spinebuster: 'Keep the grip through the lift and finish with the mat landing.',
  northern_lights: 'Keep the body supported through the rotation and landing.',
};

export function movementFeedback(id: string, landed: boolean, damage?: number, first = false): string {
  const move = matchFiles.get(id);
  const name = move?.name ?? id.replaceAll('_', ' ');
  const result = landed
    ? damage === undefined
      ? `Good. Your ${name} landed.`
      : `Good. Your ${name} landed for ${Math.round(damage)} training damage.`
    : `${first ? 'I blocked' : 'Not good enough. I blocked'} your ${name}. Try again.`;
  return result + ' ' + (technique[id] ?? 'Return to a balanced stance before the next move.');
}
