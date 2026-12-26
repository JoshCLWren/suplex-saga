/**
 * Moves whose two-man painting plays instead of the older animation. Owner, December 26: the best version wins,
 * not the newest. A move goes in here only once its painting is judged better.
 */
export const PAINTED_WINS = new Set<string>([
  // the suplex the owner approved
  'snap_suplex',
  // holds stay locked across turns, and only the painting shows two men staying tangled
  'anchor_armbar',
  'camel_clutch',
  'eclipse_lock',
  'grindstone_leglock',
  'iron_vise_crab',
  'ironjaw_boston_crab',
  'keystone_ankle_lock',
  'midnight_sleeper',
  'undertow_crossface',
  'vortex_clutch',
]);
