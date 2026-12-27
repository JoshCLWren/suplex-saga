// Arrests, the record they leave and the sentence being served.

export interface CriminalRecord {
  offenses: number;
  inJail: boolean;
  sentence: JailSentenceState | null;
  totalArrests: number;
  lastCrime?: string;
}

export interface JailSentenceState {
  wrestlerId: string;
  offenseNumber: number; // 1=>3m, 2=>5m, 3=>8m, 4=>13m, 5=>21m...
  baseMinutes: number;
  reductionPct: number; // morality/babyface sentence reduction %
  remainingSeconds: number;
  totalSeconds: number;
  reason: string;
  cellmateId: string;
  cellmateAffinity: number; // -100..100
  cellmateStatus: 'neutral' | 'friend' | 'enemy';
  copStipulation: null | 'attack_inmate';
}
