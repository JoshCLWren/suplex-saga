import type { GameStateManager } from '../gameState';
import { purchaseInventoryItem } from './shop';
import { consumeTreatmentKit } from './training';

export type GymTreatmentAction = 'use' | 'treat';
type TreatmentState = Pick<GameStateManager, 'data' | 'screen' | 'saveNow'>;

/** Use the existing item or buy and immediately consume one kit. Guard the
 * booked lead and expected action, then save only the completed transaction. */
export function treatGymInjuries(gs: TreatmentState, id: string, action: GymTreatmentAction): boolean {
  const { data, screen } = gs;
  if (!data.gym || screen !== 'playing' || data.rosterIds[0] !== id) return false;
  const w = data.wrestlers[id];
  if (!w || (!w.neckInjury && !w.injuries.length)) return false;
  const owned = data.inventory.neck_brace;
  if (action !== (owned > 0 ? 'use' : 'treat')) return false;
  const cash = data.cash;
  if (action === 'treat' && !purchaseInventoryItem(data, 'neck_brace')) return false;
  if (!consumeTreatmentKit(data, id)) {
    data.cash = cash;
    data.inventory.neck_brace = owned;
    return false;
  }
  void gs.saveNow();
  return true;
}
