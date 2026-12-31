// Named generic standing support data. Same schema definition serves inference, validation and published JSON Schema.
import { matches, number, object, optional, problemsIn, tuple, toJsonSchema, type Infer } from './moveFile/schema';

const component = number('Direction component (not a distance).', { min: -1, max: 1 });
const direction = tuple('Model-space direction [forward, up, outward from this side].', [
  component,
  component,
  component,
]);
const limb = tuple('Upper bone direction then lower bone direction.', [direction, direction]);
const lean = number('Trunk forward lean in degrees.', { min: -90, max: 90 });
const support = object('One named neutral support pose, always planted with relaxed hands.', {
  lean,
  headWatch: number('Head counterturn as a share of body yaw.', { min: 0, max: 1 }),
  armL: limb,
  armR: limb,
  legL: limb,
  legR: limb,
  yaw: optional(number('Body yaw in degrees; omit to retain the solver default.', { min: -180, max: 180 })),
  nod: optional(number('Head nod in degrees; positive tips forward.', { min: -90, max: 90 })),
});
const breath = number('Add to idle lean, in degrees.', { min: -30, max: 30 });

export const neutralPoseSpec = object('Named standing support poses shared by all wrestler models.', {
  format: number('Neutral pose asset format version.', { min: 1, max: 1 }),
  stand: support,
  idle: support,
  exhausted: support,
  breathLeanOffsets: tuple('Four successive idle breathing lean offsets: rest, inhale, peak, exhale.', [
    breath,
    breath,
    breath,
    breath,
  ]),
});

export type NeutralPose = Infer<typeof support>;
export type NeutralPoseFile = Infer<typeof neutralPoseSpec>;

export function readNeutralPoses(
  value: unknown
): { ok: true; file: NeutralPoseFile } | { ok: false; problems: string[] } {
  if (!matches(neutralPoseSpec, value))
    return { ok: false, problems: problemsIn(neutralPoseSpec.spec, value, 'neutral') };
  const problems: string[] = [];
  for (const name of ['stand', 'idle', 'exhausted'] as const) {
    for (const part of ['armL', 'armR', 'legL', 'legR'] as const) {
      value[name][part].forEach((dir, i) => {
        if (Math.hypot(...dir) < 1e-6) problems.push(`neutral.${name}.${part}[${i}]: direction cannot be zero.`);
      });
    }
  }
  value.breathLeanOffsets.forEach((offset, i) => {
    if (Math.abs(value.idle.lean + offset) > 90)
      problems.push(`neutral.breathLeanOffsets[${i}]: idle lean plus offset must stay between -90 and 90 degrees.`);
  });
  return problems.length ? { ok: false, problems } : { ok: true, file: value };
}

export const neutralPoseJsonSchema = () => ({
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Suplex Saga neutral support poses',
  ...toJsonSchema(neutralPoseSpec.spec),
});
