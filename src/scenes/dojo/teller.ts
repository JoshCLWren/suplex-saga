// The people you deal with in the bank: the teller who keeps savings and the loan shark in the corner.
import type { addStationLabel, RoomsDojo } from './rooms';
import type { DojoInteractable } from './types';

export const TELLER: DojoInteractable = {
  id: 'teller',
  kind: 'teller',
  label: 'TELLER WINDOW',
  sublabel: 'Put money away where muggings and bail cannot take it',
  x: 200,
  y: 320,
  radius: 80,
};

export const LOAN_SHARK: DojoInteractable = {
  id: 'loan_shark',
  kind: 'loan_shark',
  label: 'LOAN SHARK',
  sublabel: 'Cash now. Pay it back or his men find you',
  x: 780,
  y: 430,
  radius: 80,
};

/** The stations, with a sign over the corner, where nothing painted says who stands there. */
export function bankCounters(dojo: RoomsDojo, label: typeof addStationLabel): DojoInteractable[] {
  label(dojo, LOAN_SHARK.x, LOAN_SHARK.y - 60, 'LOAN SHARK', '#ff7675');
  return [TELLER, LOAN_SHARK];
}
