// Measurements belong to the immutable loaded bind model, not each animated clone or move.
import { rosterMeasurements } from './rosterMeasurements';
import { setSurfaceProfile } from './modelFit';
import type { Skeleton } from './skeleton';

type Profile = ReturnType<typeof rosterMeasurements>;
const profiles = new WeakMap<object, Profile>();

export function bindMatchProfile(sourceRoot: object, man: Skeleton, api: unknown): Profile {
  let profile = profiles.get(sourceRoot);
  if (!profile) {
    const measured = rosterMeasurements(man, api);
    profile = { measured: measured.measured, radii: { ...measured.radii } };
    profiles.set(sourceRoot, profile);
  }
  // Every clone owns its profile; edits cannot mutate the source cache or an opposing wrestler.
  const result = { measured: profile.measured, radii: { ...profile.radii } };
  setSurfaceProfile(man, result.radii);
  return result;
}
