// Where a 3D man's near fist is in each sheet picture, so a weapon sits in it. All men share one skeleton, so one
// table serves them all.
const spots = new Map<number, { across: number; up: number }>();
const textures = new Set<string>();

export function noteHand(frame: number, across: number, up: number): void {
  spots.set(frame, { across, up });
}

/** Records whether the sprite sheet of this name is painted from a model. */
export function noteModelTexture(key: string, isModel: boolean): void {
  if (isModel) textures.add(key);
  else textures.delete(key);
}

/** In body heights from his feet, or undefined before any 3D man has been painted. */
export function modelHand(frame: number): { across: number; up: number } | undefined {
  return spots.get(frame);
}

export function isModelTexture(key: string): boolean {
  return textures.has(key);
}
