/**
 * The heavy bag. It swings away when hit and comes back. Hit it with the called hand as it arrives.
 * Too early and you punch air; too late and it hits you. Both cost breath, and with no breath you are done.
 */
export type Hand = 'left' | 'right';
export type BagEvent = 'clean' | 'air' | 'wrong_hand' | 'bagged' | 'saved' | 'gassed' | 'done';

export const BAG = {
  baseTarget: 12,
  targetPerLevel: 2,
  maxTarget: 28,
  /** Seconds for the bag to swing out and back. */
  period: 1.05,
  periodPerLevel: 0.025,
  minPeriod: 0.72,
  /** Each clean punch makes the next swing this much shorter. */
  quicken: 0.985,
  fastest: 0.56,
  /** Seconds either side of its arrival when a punch lands clean. */
  window: 0.15,
  breath: 100,
  punchCost: 1.5,
  airCost: 16,
  baggedCost: 24,
  /** What a spotter gives back, once, when you are about to drop. */
  saveBreath: 35,
} as const;

export interface BagSpot {
  hasSpotter: boolean;
  windowMult: number;
  breathMult: number;
}

export interface BagState {
  landed: number;
  target: number;
  breath: number;
  period: number;
  window: number;
  breathMult: number;
  /** Seconds since the bag was last hit. */
  swing: number;
  hand: Hand;
  savesLeft: number;
  over: boolean;
}

type Rand = () => number;
const callHand = (rand: Rand): Hand => (rand() < 0.5 ? 'left' : 'right');

export function bagTarget(level: number): number {
  return Math.min(BAG.maxTarget, BAG.baseTarget + level * BAG.targetPerLevel);
}

export function startBag(level: number, spot: BagSpot, rand: Rand = Math.random): BagState {
  return {
    landed: 0,
    target: bagTarget(level),
    breath: BAG.breath,
    period: Math.max(BAG.minPeriod, BAG.period - level * BAG.periodPerLevel),
    window: BAG.window * spot.windowMult,
    breathMult: spot.breathMult,
    swing: 0,
    hand: callHand(rand),
    savesLeft: spot.hasSpotter ? 1 : 0,
    over: false,
  };
}

/** How far away the bag is: 0 at your fists, 1 at the end of its swing. */
export function bagDistance(s: BagState): number {
  return Math.max(0, Math.sin((Math.PI * Math.min(s.swing, s.period)) / s.period));
}

export function bagIsReady(s: BagState): boolean {
  return Math.abs(s.swing - s.period) <= s.window;
}

function tire(s: BagState, cost: number, why: BagEvent): BagEvent {
  s.breath -= cost * s.breathMult;
  if (s.breath > 0) return why;
  if (s.savesLeft > 0) {
    s.savesLeft -= 1;
    s.breath = BAG.saveBreath;
    return 'saved';
  }
  s.breath = 0;
  s.over = true;
  return 'gassed';
}

export function punchBag(s: BagState, hand: Hand, rand: Rand = Math.random): BagEvent | null {
  if (s.over) return null;
  if (!bagIsReady(s)) return tire(s, BAG.airCost, 'air');
  s.swing = 0;
  if (hand !== s.hand) {
    s.hand = callHand(rand);
    return tire(s, BAG.airCost, 'wrong_hand');
  }
  s.landed += 1;
  s.period = Math.max(BAG.fastest, s.period * BAG.quicken);
  s.hand = callHand(rand);
  if (s.landed >= s.target) {
    s.over = true;
    return 'done';
  }
  return tire(s, BAG.punchCost, 'clean');
}

/** Moves the bag on. Leave it too long and it swings into you. */
export function tickBag(s: BagState, dt: number, rand: Rand = Math.random): BagEvent | null {
  if (s.over) return null;
  s.swing += dt;
  if (s.swing <= s.period + s.window) return null;
  s.swing = 0;
  s.hand = callHand(rand);
  return tire(s, BAG.baggedCost, 'bagged');
}
