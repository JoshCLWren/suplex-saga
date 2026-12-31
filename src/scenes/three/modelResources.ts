import { BufferGeometry, Material, Mesh, Object3D, Texture } from 'three';

interface Resources {
  geometry: Set<BufferGeometry>;
  materials: Set<Material>;
  textures: Set<Texture>;
  images: Set<ImageBitmap>;
}

function collect(roots: Iterable<Object3D>): Resources {
  const resources: Resources = {
    geometry: new Set(),
    materials: new Set(),
    textures: new Set(),
    images: new Set(),
  };
  for (const root of roots) {
    root.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      resources.geometry.add(node.geometry);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (resources.materials.has(material)) continue;
        resources.materials.add(material);
        for (const value of Object.values(material)) {
          if (!(value instanceof Texture)) continue;
          resources.textures.add(value);
          const image: unknown = value.source.data;
          if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) resources.images.add(image);
        }
      }
    });
  }
  return resources;
}

/** Dispose shared source resources only when their last retained root/clone owner is gone.
 * Texture disposal releases GPU storage from every renderer; bitmap close releases decoded CPU storage. */
export function discardModelResources(source: Object3D, others: Iterable<Object3D>): void {
  const owned = collect([source]);
  const shared = collect(others);
  for (const geometry of owned.geometry) if (!shared.geometry.has(geometry)) geometry.dispose();
  for (const material of owned.materials) if (!shared.materials.has(material)) material.dispose();
  for (const texture of owned.textures) if (!shared.textures.has(texture)) texture.dispose();
  for (const image of owned.images) if (!shared.images.has(image)) image.close();
}
