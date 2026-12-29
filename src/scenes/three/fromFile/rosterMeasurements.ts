import { setSurfaceProfile } from './modelFit';
import type { SkinnedMesh, Vector3 } from 'three';
import { measureBody, measuredProfile } from './measureRadii';
import type { Skeleton, Node } from './skeleton';

interface SkinApi {
  SkinnedMesh: typeof SkinnedMesh;
  Vector3: typeof Vector3;
}
function hasSkinApi(value: unknown): value is SkinApi {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'SkinnedMesh') === 'function' &&
    typeof Reflect.get(value, 'Vector3') === 'function'
  );
}
const nonBody =
  /^(?:hair(?:style|cap|piece|line|cards?|strands?)?|beards?|moustaches?|costumes?|accessor(?:y|ies)|weapons?|capes?|hats?|jackets?|t?shirts?|shorts|pants|boots?|gloves?|gear)(?:mesh|group|object|model|geo(?:metry)?|part|layer)?\d*$/i;
function accessoryName(name: string): boolean {
  // Tokenise named model parts, rather than matching substrings of a wrestler's name
  // (e.g. Gearhart, Hatfield, or a HairlessBody hierarchy).
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^a-z0-9]+/i)
    .some((part) => nonBody.test(part));
}

/** Three's visible flag is inherited at render time. A generic/named body mesh under a hidden
 * variant or an accessory group is not part of the wrestler's visible skin. */
function visibleBody(node: Node, holder: Node): boolean {
  for (let current: Node | null = node; current; current = current.parent) {
    if ('visible' in current && current.visible === false) return false;
    if (current === holder) return true;
    if (accessoryName(current.name)) return false;
  }
  return false;
}

/** Sample once on the freshly cloned bind pose. Do not include clothes or hair in body envelopes. */
export function rosterMeasurements(man: Skeleton, api: unknown) {
  const meshes: SkinnedMesh[] = [];
  if (hasSkinApi(api)) {
    man.holder.traverse((node: Node) => {
      if (node instanceof api.SkinnedMesh && visibleBody(node, man.holder)) meshes.push(node);
    });
  }
  const body = meshes.filter((m) => /body|superhero|wrestler|torso|skin/i.test(m.name));
  const rows = hasSkinApi(api) ? measureBody(man, body.length ? body : meshes, () => new api.Vector3()) : [];
  const radii = measuredProfile(rows);
  setSurfaceProfile(man, radii);
  return { radii, measured: rows.filter((r) => r.source === 'mesh').length };
}
