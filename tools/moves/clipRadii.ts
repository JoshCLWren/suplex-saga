import {
  REFERENCE_RADII,
  type ProxyPart,
  type PartRadii,
  type WrestlerRadii,
} from '../../src/scenes/three/fromFile/capsules';
function record(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function part(k: string): k is ProxyPart {
  return Object.hasOwn(REFERENCE_RADII, k);
}
export function readRadii(data: unknown): WrestlerRadii {
  if (!record(data) || Object.keys(data).some((k) => k !== 'attacker' && k !== 'defender'))
    throw new Error('Radii file must be an object keyed by attacker or defender.');
  const radii = (who: 'attacker' | 'defender'): PartRadii => {
    const raw = data[who],
      out: Partial<Record<ProxyPart, number>> = {};
    if (raw === undefined) return out;
    if (!record(raw)) throw new Error(`Expected ${who} radius map.`);
    for (const [name, n] of Object.entries(raw)) {
      if (!part(name)) throw new Error(`Unknown capsule part: ${who}.${name}`);
      if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0)
        throw new Error(`Invalid ${who}.${name} radius; use positive metres.`);
      out[name] = n;
    }
    return out;
  };
  return { attacker: radii('attacker'), defender: radii('defender') };
}
