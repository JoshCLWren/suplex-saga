// Moves that have been built in Blender and exported as 3D clips (tools/blender/export_gltf.py).
// Everything else is 2D-only and never offered in a match.

export const THREE_D_MOVE_IDS = [
  'quick_jabs',
  'knife_edge_chop',
  'blaze_chop',
  'big_boot',
  'elbow_smash',
  'european_uppercut',
  'haymaker',
  'iron_forearm',
  'running_lariat',
  'body_slam',
  'snap_suplex',
  'vertical_suplex',
  'kneeling_side_slam',
  'belly_to_belly',
  'exploder_suplex',
  'german_suplex',
  'anvil_press_slam',
  'titan_pile_slam',
  'camel_clutch',
] as const;

// Built and editor-ready but not offered in matches: no match clips exported, or (the splash) bad framing.
export const HELD_BACK_MOVE_IDS: readonly string[] = [
  'fist_drop',
  'forearm_to_the_back',
  'body_kick',
  'frog_splash',
  'top_rope_splash',
  'running_big_boot',
  'superkick',
  'leg_drop',
  'stomp',
  'sidewalk_slam',
];

export const THREE_D_MOVES: ReadonlySet<string> = new Set(THREE_D_MOVE_IDS);

export function is3DMove(id: string): boolean {
  return THREE_D_MOVES.has(id);
}
