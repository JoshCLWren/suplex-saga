import { requireSharedPoseClock } from '../../../src/data/moveFile/headTracks';
// Curated starts of major hit phases. Contacts, sound, held pose and props are never inferred from these labels.
import type { Pose, Result } from '../../../src/data/moveFile/move';

const hit: Record<string, string> = {
  anvil_press_slam: 'lift:b_air drop:release',
  belly_to_belly: 'throw:b_air descent:release',
  blaze_powerbomb: 'load:fold lift:lift drive:drive recovery:settle',
  body_kick: 'chamber:chamber strike:drive recovery:retract',
  body_slam: 'grip:arm_over load:scoop turn:turn drop:release recovery:bounce',
  camel_clutch: 'mount:lower wrench:wrench_relaxed release:release',
  ddt_spike: 'grip:lock lift:load drop:fall release:unhook',
  dropkick: 'gather:gather launch:drive strike:extend fall:descend recovery:rock_forward',
  elbow_drop: 'load:draw_elbow launch:push descent:fall recovery:release',
  frog_splash: 'load:coil flight:launch landing:impact cover:cover',
  german_suplex: 'lock:locked load:load throw:b_air bridge:bridge release:release',
  headbutt: 'approach:step_in grip:grip windup:load strike:drive recovery:separate',
  heavy_forearm: 'approach:gather strike:drive recovery:turn',
  iron_forearm: 'strike:impact recovery:forearm_end',
  iron_spinebuster: 'load:crouch lift:lift drive:drive recovery:release',
  ironjaw_boston_crab: 'collect:collect turn:turn_start wrench:bite release:release',
  keystone_ankle_lock: 'grip:catch turn:turn_side wrench:draw release:release',
  knife_edge_chop: 'windup:load strike:sweep recovery:release',
  leg_drop: 'load:dip launch:push descent:fall recovery:release',
  midnight_sleeper: 'grip:catch wrench:seated release:open_grip',
  moonsault: 'load:coil launch:launch rotation:throw landing:impact cover:cover',
  quick_jabs: 'strike:jab_start recovery:jab_end',
  roll_up: 'grip:thread roll:roll cover:cover release:release',
  running_big_boot: 'chamber:chamber strike:impact',
  running_lariat: 'approach:gather strike:sweep_500 landing:upper_back recovery:settle',
  senton_bomb: 'load:coil launch:launch rotation:fold landing:impact recovery:sit',
  sidewalk_slam: 'lift:b_air drop:release',
  snap_suplex: 'grip:waist_grip_start throw:a_falls descent:release landing:impact',
  spear: 'approach:push drive:drive carry:fold landing:back_landing recovery:knee',
  standing_spanish_fly: 'grip:hook load:load launch:spring rotation:arch landing:impact recovery:push_up',
  stomp: 'strike:impact',
  superkick: 'strike:impact',
  top_rope_shooting_star_press: 'load:coil launch:launch rotation:throw landing:impact cover:cover',
  top_rope_splash: 'load:coil launch:flight landing:landing recovery:roll_clear',
  undertow_crossface: 'collect:collect turn:roll_1 grip:thread wrench:pull release:open',
};
export function phases(move: string, r: Result) {
  requireSharedPoseClock(r);
  const cuts = new Map<string, string>();
  if (r.id === 'hit') {
    for (const token of (hit[move] ?? '').split(' ').filter(Boolean)) {
      const [name, id] = token.split(':');
      cuts.set(id, name);
    }
  }
  if (r.id !== 'hit') {
    const named: Record<string, string> =
      r.id === 'miss'
        ? {
            sidestep: 'evade',
            hop_back: 'evade',
            roll_aside: 'evade',
            miss_load: 'load',
            miss_drive: 'attempt',
            miss_pull: 'recovery',
            jab_start: 'attempt',
            jab_end: 'recovery',
            launch: 'launch',
            throw: 'rotation',
            impact: 'missed_contact_key',
            recoil: 'recovery',
            recover: 'recover',
          }
        : {
            check: 'counter',
            brace: 'brace',
            shove: 'counter',
            withdraw: 'withdraw',
            stall: 'stall',
            backoff: 'recovery',
            jab_start: 'attempt',
            jab_end: 'recovery',
            launch: 'launch',
            throw: 'rotation',
            impact: 'blocked_contact_key',
            recoil: 'recovery',
            recover: 'recover',
          };
    for (const p of r.poses) if (Object.hasOwn(named, p.id)) cuts.set(p.id, named[p.id]);
  }
  // Unknown moves and branches still retain their *authored* action events and every intervening sample.
  if (r.impact && !cuts.has(r.impact.pose)) cuts.set(r.impact.pose, 'impact');
  if (r.heldLoopFrom && !cuts.has(r.heldLoopFrom)) cuts.set(r.heldLoopFrom, 'loop');
  if (r.heldPose && !cuts.has(r.heldPose)) cuts.set(r.heldPose, 'hold');
  const groups: { name: string; keys: Pose[] }[] = [];
  for (const key of r.poses) {
    const name = cuts.get(key.id);
    if (!groups.length || name) groups.push({ name: name ?? 'entry', keys: [] });
    groups[groups.length - 1].keys.push(key);
  }
  return groups;
}
