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
/** Sample once on the freshly cloned bind pose. Do not include clothes or hair in body envelopes. */
export function rosterMeasurements(man: Skeleton, api: unknown) {
  const meshes: SkinnedMesh[] = [];
  if (hasSkinApi(api)) {
    man.holder.traverse((node: Node) => {
      if (
        node instanceof api.SkinnedMesh &&
        node.visible &&
        !/hair|beard|moustache|costume|accessory|weapon|cape|hat|jacket|shirt|shorts|pants|boots?|glove|gear/i.test(
          node.name
        )
      )
        meshes.push(node);
    });
  }
  const body = meshes.filter((m) => /body|superhero|wrestler|torso|skin/i.test(m.name));
  const rows = hasSkinApi(api) ? measureBody(man, body.length ? body : meshes, () => new api.Vector3()) : [];
  const radii = measuredProfile(rows);
  setSurfaceProfile(man, radii);
  return { radii, measured: rows.filter((r) => r.source === 'mesh').length };
}
