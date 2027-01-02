import type { NativeExitDepth } from './nativeExitDepth';
import type { PairScene } from '../three/pairRenderer';
import type { PairBoundsX, PairEnvelope } from '../three/pairBounds';
import type { divePlacement } from './divePlacement';
import type { Settle } from './settle';
import type { PlayOptions } from './types';
import type { GroundedTravel } from './groundedTravel';

export interface Leg {
  from: number;
  to: number;
  ms: number;
}
export interface Running {
  o: PlayOptions;
  scene: PairScene;
  dir: 1 | -1;
  liveEntry?: boolean;
  continuous?: boolean;
  metre: number;
  anchor: { attackerX: number; targetX: number; centreX?: number };
  origin: number;
  floor: number;
  fitX?: PairBoundsX;
  envelope?: PairEnvelope;
  groundedTravel?: GroundedTravel;
  exitDepth?: NativeExitDepth;
  heldMatSlope?: number;
  baseFloor?: number;
  entryFloor?: { attacker: number; defender: number };
  dive?: ReturnType<typeof divePlacement>;
  legs: Leg[];
  target: Leg;
  ms: number;
  clip: number;
  impact: number;
  landed: boolean;
  freeze: number;
  /** Post-draw authored hit-stop deadline; null reanchors its balance at the first restored frame. */
  freezeUntil?: number | null;
  blocked: number;
  hips: ReturnType<PairScene['draw']>;
  settle?: { who: Settle; ms: number };
  resolve: () => void;
}
