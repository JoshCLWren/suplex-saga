// The pinned Three runtime ships with the game bundle, avoiding a separate CDN module graph.
/* eslint-disable @typescript-eslint/no-explicit-any */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface ThreeApi {
  THREE: any;
  GLTFLoader: any;
  clone: (object: any) => any;
  DRACOLoader?: any;
}

export function loadThree(): Promise<ThreeApi> {
  return Promise.resolve({ THREE, GLTFLoader, DRACOLoader, clone });
}
