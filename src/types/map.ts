// What can happen to you out on the map.
import type { WrestlerPromise } from './bonds';
import type { InventoryState } from './items';
import type { AreaMatchType } from './match';
import type { OverworldRoomId } from './places';

export type AltercationKind =
  | 'brawl'
  | 'offer_money'
  | 'offer_fight'
  | 'offer_item'
  | 'offer_revenge'
  | 'offer_promise'
  | 'fan_challenge'
  | 'stable_pitch'
  | 'jail_inmate'
  | 'area_challenge';

export interface RovingAltercation {
  wrestlerId: string;
  stableId: string | null;
  kind: AltercationKind;
  roomId?: OverworldRoomId;
  areaMatchType?: AreaMatchType;
  bailCost?: number;
  isLockedStablemate?: boolean;
  cashDemand?: number;
  itemDemand?: keyof InventoryState;
  revengeTargetStableId?: string;
  revengeTargetStableName?: string;
  revengeTargetWrestlerId?: string;
  revengeTargetWrestlerName?: string;
  promiseOffer?: Omit<WrestlerPromise, 'id' | 'requesterId'>;
}

export interface InfightingEvent {
  fighterAId: string;
  fighterBId: string;
  isStableInfighting: boolean;
}
