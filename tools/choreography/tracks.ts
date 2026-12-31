/** Typed, author-time tracks. No rig or body-role names, interpolators or arbitrary paths. */
export type TrackKey<Value, Ease> = {
  id: string;
  seconds: number;
  ease: Ease;
  value: Value;
  /** Stable source definition/segment identity, not a derived array index. */
  source: string;
};
export type Track<Actor extends string, Channel extends string, Value, Ease> = {
  id: string;
  actor: Actor;
  channel: Channel;
  keys: readonly TrackKey<Value, Ease>[];
};
export type Tracks<Actor extends string, Channels, Ease> = {
  [C in keyof Channels & string]: Track<Actor, C, Channels[C], Ease>;
}[keyof Channels & string];
export type Ownership<Actor extends string, Channel extends string> = { actor: Actor; channel: Channel };

/** Every actor/channel is exclusively owned by one explicit track. Independent timings remain untouched.
 * Policies for layering, constraints and interpolation belong to the consumer, not the registry. */
export function assembleTracks<T extends Track<string, string, unknown, unknown>>(
  tracks: readonly T[],
  owners: readonly Ownership<T['actor'], T['channel']>[],
  limits: { maxSeconds: number; maxKeys: number }
) {
  if (
    !Number.isFinite(limits.maxSeconds) ||
    limits.maxSeconds < 0 ||
    !Number.isSafeInteger(limits.maxKeys) ||
    limits.maxKeys < 1
  )
    throw Error('invalid track limits');
  const identity = (actor: string, channel: string) => JSON.stringify([actor, channel]);
  const expected = new Set<string>();
  for (const owner of owners) {
    if (!owner.actor.trim() || !owner.channel.trim()) throw Error('empty actor or channel owner');
    const key = identity(owner.actor, owner.channel);
    if (expected.has(key)) throw Error('duplicate owner: ' + key);
    expected.add(key);
  }
  const byOwner = new Map<string, T>();
  const ids = new Set<string>();
  for (const track of tracks) {
    const owner = identity(track.actor, track.channel);
    if (!expected.has(owner)) throw Error('unknown track owner: ' + owner);
    if (byOwner.has(owner)) throw Error('conflicting tracks: ' + owner);
    if (!track.id.trim() || ids.has(track.id)) throw Error('duplicate or empty track id: ' + track.id);
    if (!track.keys.length || track.keys.length > limits.maxKeys) throw Error('invalid track length: ' + track.id);
    ids.add(track.id);
    let previous = -Infinity;
    const keyIds = new Set<string>();
    for (const key of track.keys) {
      if (!key.id.trim() || !key.source.trim() || keyIds.has(key.id))
        throw Error('missing source or duplicate key: ' + track.id + '/' + key.id);
      if (
        !Number.isFinite(key.seconds) ||
        key.seconds < 0 ||
        key.seconds > limits.maxSeconds ||
        key.seconds <= previous
      )
        throw Error('invalid key time: ' + track.id + '/' + key.id);
      keyIds.add(key.id);
      previous = key.seconds;
    }
    byOwner.set(owner, structuredClone(track));
  }
  for (const owner of expected) if (!byOwner.has(owner)) throw Error('missing track: ' + owner);
  return [...byOwner.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** An exact shared-timeline adapter is stricter than independent author-time tracks.
 * No interpolation, dropped keys, or synthesized bridge is allowed here. */
export function requireAlignment<E extends string | number | boolean>(
  tracks: readonly { id: string; keys: readonly TrackKey<unknown, E>[] }[]
) {
  const first = tracks[0];
  if (!first) throw Error('empty shared timeline');
  for (const track of tracks.slice(1)) {
    if (track.keys.length !== first.keys.length) throw Error('misaligned track length: ' + track.id);
    track.keys.forEach((key, i) => {
      const baseline = first.keys[i];
      if (key.id !== baseline.id || key.seconds !== baseline.seconds || key.ease !== baseline.ease)
        throw Error('unaligned key identity, time or easing: ' + track.id + '/' + key.id);
    });
  }
}
