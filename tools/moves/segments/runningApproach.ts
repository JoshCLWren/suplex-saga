import type { Man, Target } from '../../../src/data/moveFile/body';
import type { Move, Pose } from '../../../src/data/moveFile/move';
import { assembleTracks } from '../../choreography/tracks';
import { actorTracks, type ActorTrack } from '../actorTracks';
import type { MoveLibrary } from '../treeSpec';

type Placement = { hips: Man['hips']; facing: number };

/** Reuse the approved approach as an independent actor track. Stop before the striking sweep. */
export function runningApproach(source: Move, entry: Placement, actor: ActorTrack['actor'] = 'attacker'): ActorTrack {
  if (source.id !== 'running_lariat' || source.status !== 'ready') throw Error('Approved running reference required');
  const hit = source.results.find((r) => r.id === 'hit');
  if (!hit) throw Error('Missing running reference hit');
  const track = actorTracks(hit).find((t) => t.actor === 'attacker');
  const end = track?.keys.findIndex((k) => k.id === 'load');
  if (!track || end === undefined || end < 1 || track.keys[0].id !== 'start')
    throw Error('Missing running reference boundaries');
  const anchor = track.keys[0].value;
  const angle = ((entry.facing - anchor.facing) * Math.PI) / 180;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  function place(p: Man['hips']): Man['hips'] {
    if (p.from !== anchor.hips.from) throw Error('Running approach crosses an origin');
    const forward = p.forward - anchor.hips.forward;
    const right = p.right - anchor.hips.right;
    return {
      from: entry.hips.from,
      forward: entry.hips.forward + cosine * forward - sine * right,
      right: entry.hips.right + sine * forward + cosine * right,
      up: p.up,
    };
  }
  // The authored sole height is absolute, not body-relative. Reuse on the same mat only.
  if (Math.abs(entry.hips.up - anchor.hips.up) > 1e-9)
    throw Error('Running approach requires its authored entry height');
  function target(t: Target): Target {
    if (t.kind !== 'space') throw Error('Running approach is not a free actor trajectory');
    return { kind: 'space', ...place(t) };
  }
  function man(m: Man): Man {
    return {
      ...m,
      hips: place(m.hips),
      facing: m.facing + entry.facing - anchor.facing,
      leftHand: { ...m.leftHand, target: target(m.leftHand.target) },
      rightHand: { ...m.rightHand, target: target(m.rightHand.target) },
      leftFoot: { ...m.leftFoot, target: target(m.leftFoot.target) },
      rightFoot: { ...m.rightFoot, target: target(m.rightFoot.target) },
    };
  }
  const approach: ActorTrack = {
    id: 'running_approach_' + actor,
    actor,
    channel: 'pose',
    keys: track.keys.slice(0, end + 1).map((key) => ({
      ...key,
      source: source.id + '/' + key.source,
      value: man(key.value),
    })),
  };
  return assembleTracks([approach], [{ actor, channel: 'pose' }], { maxSeconds: 30, maxKeys: 10000 })[0];
}

/** Produce a named segment that can be included in multiple outcome timelines. The other actor is
 * explicitly stationary; the caller must check entry and exit contracts and actual geometry.
 * No implicit join to a contact-bearing strike and no write into the game catalogue. */
export function stationaryPartnerLibrary(track: ActorTrack, partner: Man, id: string): MoveLibrary {
  const poses: MoveLibrary['poses'] = [];
  const timeline: MoveLibrary['segments'][number]['timeline'] = [];
  for (const key of track.keys) {
    const name = id + '_' + key.id;
    const actors: Pick<Pose, 'attacker' | 'defender'> =
      track.actor === 'attacker'
        ? { attacker: key.value, defender: partner }
        : { attacker: partner, defender: key.value };
    poses.push({ kind: 'pose', id: name, ...structuredClone(actors) });
    timeline.push({ kind: 'key', id: key.id, seconds: key.seconds, ease: key.ease, pose: name });
  }
  return { format: 'move-library/1', poses, segments: [{ id, timeline }] };
}
