/** Stateless scalar track sampling. The caller owns validated limits, units and easing vocabulary. */
export interface ScalarKey<Ease> {
  seconds: number;
  ease: Ease;
  value: number;
}
export function sampleScalar<Ease>(
  keys: readonly ScalarKey<Ease>[],
  time: number,
  ease: (kind: Ease, share: number) => number
): number {
  if (!keys.length || !Number.isFinite(time)) throw Error('Invalid scalar sample');
  if (time <= keys[0].seconds) return keys[0].value;
  const last = keys[keys.length - 1];
  if (time >= last.seconds) return last.value;
  let low = 0,
    high = keys.length - 1;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (keys[mid].seconds <= time) low = mid;
    else high = mid;
  }
  const from = keys[low],
    to = keys[high];
  const share = ease(to.ease, (time - from.seconds) / (to.seconds - from.seconds));
  return from.value + (to.value - from.value) * share;
}
