// The shop methods of `gameState`. Each hands over to `state/shop.ts`.
import type { InventoryState, ManagerDef, OwnedWeapon, WeaponDef } from '../../../types';
import {
  buyItem,
  getEquippedWeapon,
  setWrestlerEquippedWeapon,
  buyWeapon,
  pickupGroundWeapon,
  equipWeapon,
  consumeWeaponUse,
  hireProtection,
  consumeProtectionCharge,
  getActiveManager,
  selectOrBuyTeamColor,
  selectOrBuyTeamOutfit,
  buyClosetUpgrade,
  hireOrActivateManager,
} from '../shop';
import type { GameStateManager } from '../../gameState';

export const shopApi = {
  buyItem(this: GameStateManager, itemId: keyof InventoryState): boolean {
    return buyItem(this, itemId);
  },

  getEquippedWeapon(this: GameStateManager): { owned: OwnedWeapon; def: WeaponDef } | null {
    return getEquippedWeapon(this);
  },

  setWrestlerEquippedWeapon(this: GameStateManager, wrestlerId: string, weaponId: string | null): void {
    setWrestlerEquippedWeapon(this, wrestlerId, weaponId);
  },

  buyWeapon(this: GameStateManager, weaponId: string): { ok: boolean; reason?: string } {
    return buyWeapon(this, weaponId);
  },

  pickupGroundWeapon(this: GameStateManager, weaponId: string): { ok: boolean; uid?: string; def?: WeaponDef } {
    return pickupGroundWeapon(this, weaponId);
  },

  equipWeapon(this: GameStateManager, uid: string | null): void {
    equipWeapon(this, uid);
  },

  consumeWeaponUse(this: GameStateManager, uid: string): { broken: boolean; remaining: number; def?: WeaponDef } {
    return consumeWeaponUse(this, uid);
  },

  hireProtection(this: GameStateManager): { ok: boolean; reason?: string } {
    return hireProtection(this);
  },

  consumeProtectionCharge(this: GameStateManager): boolean {
    return consumeProtectionCharge(this);
  },

  getActiveManager(this: GameStateManager): ManagerDef | null {
    return getActiveManager(this);
  },

  selectOrBuyTeamColor(this: GameStateManager, colorId: string): { ok: boolean; reason?: string } {
    return selectOrBuyTeamColor(this, colorId);
  },

  selectOrBuyTeamOutfit(this: GameStateManager, outfitId: string): { ok: boolean; reason?: string } {
    return selectOrBuyTeamOutfit(this, outfitId);
  },

  buyClosetUpgrade(this: GameStateManager, upgradeId: string): { ok: boolean; reason?: string } {
    return buyClosetUpgrade(this, upgradeId);
  },

  hireOrActivateManager(this: GameStateManager, managerId: string | null): { ok: boolean; reason?: string } {
    return hireOrActivateManager(this, managerId);
  },
};
