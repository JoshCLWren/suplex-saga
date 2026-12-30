// SkeletonUtils clones a skin's skeleton but shares geometry/material/texture with the loaded model.
// Release only the clone-owned bone textures, never the shared source assets.
interface Traversable {
  traverse(visit: (node: object) => void): void;
}

export function releaseClonedSkins(root: Traversable): void {
  const released = new Set<object>();
  root.traverse((node) => {
    const skin: unknown = Reflect.get(node, 'skeleton');
    if (Reflect.get(node, 'isSkinnedMesh') !== true || typeof skin !== 'object' || skin === null || released.has(skin))
      return;
    const dispose: unknown = Reflect.get(skin, 'dispose');
    if (typeof dispose !== 'function') return;
    released.add(skin);
    Reflect.apply(dispose, skin, []);
  });
}
