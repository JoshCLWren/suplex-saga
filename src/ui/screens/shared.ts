// Values more than one screen needs.


export interface RhythmNote {
  id: number;
  lane: 0 | 1 | 2;
  targetTime: number; // seconds from start
  judged: boolean;
  result?: 'perfect' | 'good' | 'miss';
}
