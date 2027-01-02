// Authored training challenges data, separate from the live match renderer.
export type PracticeMoveId = string;
export type PracticeOutcome = 'active' | 'success' | 'defeat' | 'timeout';

export type PracticeObjective =
  | { kind: 'landDistinct'; moves: readonly PracticeMoveId[]; count: number }
  | { kind: 'land'; move: PracticeMoveId; count: number }
  | { kind: 'knockDown'; count: number; by: readonly PracticeMoveId[] }
  | { kind: 'dealDamage'; coachHpRatioAtMost: number }
  | { kind: 'surviveExchanges'; exchanges: number; heroHpRatioAtLeast: number };

export interface PracticePhase {
  id: string;
  coachSays: string;
  suggest: readonly PracticeMoveId[];
  objective: PracticeObjective;
  phaseExchangeCap?: number;
}
export interface PracticeChallenge {
  id: string;
  title: string;
  allowedMoves: readonly PracticeMoveId[];
  phases: readonly PracticePhase[];
  exchangeCap: number;
}
export interface PracticeSnapshot {
  heroHpRatio: number;
  coachHpRatio: number;
}
export type PracticeEvent =
  | (PracticeSnapshot & { type: 'landed'; move: PracticeMoveId; coachDown: boolean })
  | (PracticeSnapshot & { type: 'missed'; move: PracticeMoveId })
  | (PracticeSnapshot & { type: 'exchangeEnded'; exchange: number });

export interface PracticeProgress {
  challengeId: string;
  phaseIndex: number;
  phaseStartedAt: number;
  exchange: number;
  distinct: readonly PracticeMoveId[];
  count: number;
  outcome: PracticeOutcome;
}
