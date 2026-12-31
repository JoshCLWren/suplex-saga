import { requireSharedPoseClock } from '../../src/data/moveFile/headTracks';
import type { Man } from '../../src/data/moveFile/body';
import { readMove } from '../../src/data/moveFile/check';
import type { Move, Pose, Result } from '../../src/data/moveFile/move';
import { assembleTracks, requireAlignment, type Track, type Tracks } from '../choreography/tracks';

type Actor = 'attacker' | 'defender';
type Ease = Pose['ease'];
export type ActorTrack = Track<Actor, 'pose', Man, Ease>;
export function actorTracks(result: Result): ActorTrack[] {
  requireSharedPoseClock(result);
  if (!result.poses.length) return [];
  const roles: Actor[] = ['attacker', 'defender'];
  return roles.map((actor) => ({
    id: result.id + '_' + actor,
    actor,
    channel: 'pose',
    keys: result.poses.map((p) => ({
      id: p.id,
      seconds: p.seconds,
      ease: p.ease,
      value: structuredClone(p[actor]),
      source: result.id + '/' + p.id + '/' + actor,
    })),
  }));
}

/** This adapter can exactly represent the current runtime's aligned actor-pose channel.
 * The independent registry does not imply that momentAt supports arbitrary per-channel timing. */
export function alignedResult(template: Result, tracks: readonly ActorTrack[]): Result {
  requireSharedPoseClock(template);
  if (!tracks.length && !template.poses.length) return structuredClone(template);
  const rows = assembleTracks(
    tracks,
    [
      { actor: 'attacker', channel: 'pose' },
      { actor: 'defender', channel: 'pose' },
    ],
    { maxSeconds: 30, maxKeys: 10000 }
  );
  requireAlignment(rows);
  const a = rows.find((t) => t.actor === 'attacker')!,
    d = rows.find((t) => t.actor === 'defender')!;
  return {
    ...structuredClone(template),
    poses: a.keys.map((key, i) => ({
      id: key.id,
      seconds: key.seconds,
      ease: key.ease,
      attacker: key.value,
      defender: d.keys[i].value,
    })),
  };
}

export function compileActorTracks(file: Move, byOutcome: ReadonlyMap<Result['id'], readonly ActorTrack[]>) {
  for (const id of byOutcome.keys()) if (!file.results.some((r) => r.id === id)) throw Error('unknown outcome: ' + id);
  const results = file.results.map((r) =>
    byOutcome.has(r.id) ? alignedResult(r, byOutcome.get(r.id)!) : structuredClone(r)
  );
  return readMove({ ...structuredClone(file), results });
}

type Body = Omit<Man, 'leftHand' | 'rightHand'>;
type Channels = { body: Body; leftHand: Man['leftHand']; rightHand: Man['rightHand'] };
export type ArticulatedTrack = Tracks<Actor, Channels, Ease>;
/** Explicit typed whole-field channels, rather than dotted arbitrary edits. */
export function splitHandTracks(result: Result): ArticulatedTrack[] {
  const tracks: ArticulatedTrack[] = [];
  for (const poseTrack of actorTracks(result)) {
    const common = <C extends keyof Channels>(
      channel: C,
      value: (m: Man) => Channels[C]
    ): Track<Actor, C, Channels[C], Ease> => ({
      id: poseTrack.id + '_' + channel,
      actor: poseTrack.actor,
      channel,
      keys: poseTrack.keys.map((k) => ({ ...k, value: value(k.value), source: k.source + '/' + channel })),
    });
    tracks.push(
      common('body', ({ leftHand: _left, rightHand: _right, ...body }) => body),
      common('leftHand', (m) => m.leftHand),
      common('rightHand', (m) => m.rightHand)
    );
  }
  return tracks;
}
export function alignedHandResult(template: Result, tracks: readonly ArticulatedTrack[]): Result {
  requireSharedPoseClock(template);
  if (!template.poses.length && !tracks.length) return structuredClone(template);
  const actors: Actor[] = ['attacker', 'defender'];
  const channels: (keyof Channels)[] = ['body', 'leftHand', 'rightHand'];
  const aligned = assembleTracks(
    tracks,
    actors.flatMap((actor) => channels.map((channel) => ({ actor, channel }))),
    { maxSeconds: 30, maxKeys: 10000 }
  );
  requireAlignment(aligned);
  const poses: ActorTrack[] = actors.map((actor) => {
    const body = aligned.find((t) => t.actor === actor && t.channel === 'body');
    const left = aligned.find((t) => t.actor === actor && t.channel === 'leftHand');
    const right = aligned.find((t) => t.actor === actor && t.channel === 'rightHand');
    if (
      !body ||
      body.channel !== 'body' ||
      !left ||
      left.channel !== 'leftHand' ||
      !right ||
      right.channel !== 'rightHand'
    )
      throw Error('missing typed actor channels');
    return {
      id: actor + '_assembled',
      actor,
      channel: 'pose',
      keys: body.keys.map((key, i) => ({
        ...key,
        value: { ...key.value, leftHand: left.keys[i].value, rightHand: right.keys[i].value },
      })),
    };
  });
  return alignedResult(template, poses);
}

export function compileHandTracks(file: Move, byOutcome: ReadonlyMap<Result['id'], readonly ArticulatedTrack[]>) {
  for (const id of byOutcome.keys()) if (!file.results.some((r) => r.id === id)) throw Error('unknown outcome: ' + id);
  return readMove({
    ...structuredClone(file),
    results: file.results.map((r) =>
      byOutcome.has(r.id) ? alignedHandResult(r, byOutcome.get(r.id)!) : structuredClone(r)
    ),
  });
}
