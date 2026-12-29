// When each 3D clip lands, in ms from its start: the blow connects or the man hits the mat.
// Taken from the contact and airborne windows in tools/blender/moves/<id>.rules.json.
export const IMPACT_MS: Record<string, number> = {
  quick_jabs: 190,
  knife_edge_chop: 490,
  blaze_chop: 355,
  big_boot: 510,
  elbow_smash: 370,
  european_uppercut: 705,
  haymaker: 620,
  iron_forearm: 805,
  running_lariat: 520,
  body_slam: 1233,
  snap_suplex: 950,
  vertical_suplex: 3933,
  kneeling_side_slam: 1233,
  belly_to_belly: 1100,
  exploder_suplex: 932,
  german_suplex: 1117,
  anvil_press_slam: 1767,
  titan_pile_slam: 1400,
  camel_clutch: 983,
};

/** Where a hold that stays on is frozen: the man is fully caught, before the clip lets go. */
export const HELD_MS: Record<string, number> = { camel_clutch: 2600 };
