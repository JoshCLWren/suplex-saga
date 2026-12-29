// three.js and its loaders arrive from the CDN module script in index.html; this waits for them.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ThreeApi {
  THREE: any;
  GLTFLoader: any;
  clone: (object: any) => any;
  DRACOLoader?: any;
}

declare global {
  interface Window {
    THREE?: any;
    GLTFLoader?: any;
    DRACOLoader?: any;
    SkeletonUtils?: { clone: (object: any) => any };
  }
}

let pending: Promise<ThreeApi> | null = null;

export function loadThree(): Promise<ThreeApi> {
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    const ready = () => {
      const api = {
        THREE: window.THREE,
        GLTFLoader: window.GLTFLoader,
        clone: window.SkeletonUtils?.clone,
        DRACOLoader: window.DRACOLoader,
      };
      if (!api.THREE || !api.GLTFLoader || !api.clone) {
        reject(new Error('three.js did not load'));
        return;
      }
      resolve(api as ThreeApi);
    };
    if (window.THREE && window.GLTFLoader && window.SkeletonUtils) {
      ready();
      return;
    }
    const timer = window.setTimeout(() => reject(new Error('three.js did not load')), 15000);
    window.addEventListener(
      'three-ready',
      () => {
        window.clearTimeout(timer);
        ready();
      },
      { once: true }
    );
  });
  return pending;
}
