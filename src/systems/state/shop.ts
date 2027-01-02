// Cash spent: items, weapons, colours, outfits, the closet, managers and security.
import {
  CLOSET_UPGRADES,
  GROUND_WEAPONS,
  ITEMS,
  MANAGERS,
  TEAM_COLOR_SCHEMES,
  TEAM_OUTFITS,
  WEAPON_CATALOG,
} from '../../data/roster';
import type { InventoryState, ManagerDef, SaveData } from '../../types';
import type { GameStateManager } from '../gameState';

/** All this module may touch of the game state. */
export type ShopState = Pick<
  GameStateManager,
  'checkPopularityTitleShots' | 'data' | 'pushNews' | 'recordGoalProgress' | 'saveNow'
>;

/** The existing inventory purchase mutation; the caller decides when the
 * complete transaction needs to be saved. */
export function purchaseInventoryItem(
  data: Pick<SaveData, 'cash' | 'inventory'>,
  itemId: keyof InventoryState
): boolean {
  const item = ITEMS[itemId];
  if (!item || data.cash < item.cost) return false;
  data.cash -= item.cost;
  data.inventory[itemId] += 1;
  return true;
}

export function buyItem(gs: ShopState, itemId: keyof InventoryState): boolean {
  if (!purchaseInventoryItem(gs.data, itemId)) return false;
  void gs.saveNow();
  return true;
}

export function getEquippedWeapon(
  gs: ShopState
): { owned: import('../../types').OwnedWeapon; def: import('../../types').WeaponDef } | null {
  if (!gs.data.equippedWeaponUid) return null;
  const owned = gs.data.weapons.find((w) => w.uid === gs.data.equippedWeaponUid && w.durability > 0);
  if (!owned) {
    gs.data.equippedWeaponUid = null;
    return null;
  }
  const def = WEAPON_CATALOG[owned.weaponId];
  if (!def) return null;
  return { owned, def };
}

export function setWrestlerEquippedWeapon(gs: ShopState, wrestlerId: string, weaponId: string | null): void {
  const w = gs.data.wrestlers[wrestlerId];
  if (!w) return;
  w.equippedWeaponId = weaponId;
  void gs.saveNow();
}

export function syncLeadEquippedWeapon(gs: ShopState): void {
  const leadId = gs.data.rosterIds[0];
  const leadW = leadId ? gs.data.wrestlers[leadId] : undefined;
  if (!leadW) return;
  const owned = gs.data.equippedWeaponUid
    ? gs.data.weapons.find((w) => w.uid === gs.data.equippedWeaponUid && w.durability > 0)
    : undefined;
  leadW.equippedWeaponId = owned ? owned.weaponId : null;
}

export function buyWeapon(gs: ShopState, weaponId: string): { ok: boolean; reason?: string } {
  const def = WEAPON_CATALOG[weaponId];
  if (!def || def.category !== 'shop') return { ok: false, reason: 'Invalid weapon' };
  if (gs.data.cash < def.cost) return { ok: false, reason: `Needs $${def.cost}` };
  if (gs.data.weapons.length >= 12) return { ok: false, reason: 'Arsenal full (12/12)' };
  gs.data.cash -= def.cost;
  const uid = `wpn_${weaponId}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  gs.data.weapons.push({
    uid,
    weaponId: def.id,
    durability: def.maxDurability,
    maxDurability: def.maxDurability,
  });
  gs.data.equippedWeaponUid = uid;
  syncLeadEquippedWeapon(gs);
  gs.pushNews(`BOUGHT WEAPON! ${def.name} (BRU ${def.brutality} • SHK ${def.shockValue} • ${def.maxDurability} uses)`);
  void gs.saveNow();
  return { ok: true };
}

export function pickupGroundWeapon(
  gs: ShopState,
  weaponId: string
): { ok: boolean; uid?: string; def?: import('../../types').WeaponDef } {
  const def = WEAPON_CATALOG[weaponId];
  if (!def) return { ok: false };
  // Replace the oldest ground pickup if the arsenal is full so picking up ground weapons always feels snappy
  if (gs.data.weapons.length >= 12) {
    const pickupIdx = gs.data.weapons.findIndex((w) => GROUND_WEAPONS.some((g) => g.id === w.weaponId));
    if (pickupIdx >= 0) gs.data.weapons.splice(pickupIdx, 1);
    else gs.data.weapons.shift();
  }
  const uid = `wpn_${weaponId}_${Date.now()}_${Math.floor(Math.random() * 999)}`;
  gs.data.weapons.push({
    uid,
    weaponId: def.id,
    durability: def.maxDurability,
    maxDurability: def.maxDurability,
  });
  gs.data.equippedWeaponUid = uid;
  syncLeadEquippedWeapon(gs);
  void gs.saveNow();
  return { ok: true, uid, def };
}

export function equipWeapon(gs: ShopState, uid: string | null): void {
  if (uid === null) {
    gs.data.equippedWeaponUid = null;
  } else if (gs.data.weapons.some((w) => w.uid === uid && w.durability > 0)) {
    gs.data.equippedWeaponUid = uid;
  }
  syncLeadEquippedWeapon(gs);
  void gs.saveNow();
}

export function consumeWeaponUse(
  gs: ShopState,
  uid: string
): { broken: boolean; remaining: number; def?: import('../../types').WeaponDef } {
  const idx = gs.data.weapons.findIndex((w) => w.uid === uid);
  if (idx < 0) return { broken: true, remaining: 0 };
  const owned = gs.data.weapons[idx];
  const def = WEAPON_CATALOG[owned.weaponId];
  owned.durability = Math.max(0, owned.durability - 1);
  const broken = owned.durability <= 0;
  if (broken) {
    gs.data.weapons.splice(idx, 1);
    if (gs.data.equippedWeaponUid === uid) {
      gs.data.equippedWeaponUid = gs.data.weapons[0]?.uid ?? null;
    }
  }
  syncLeadEquippedWeapon(gs);
  gs.recordGoalProgress('use_weapon', 1);
  void gs.saveNow();
  return { broken, remaining: owned.durability, def };
}

export function hireProtection(gs: ShopState): { ok: boolean; reason?: string } {
  const cost = 75;
  if (gs.data.cash < cost) return { ok: false, reason: `Needs $${cost}` };
  gs.data.cash -= cost;
  gs.data.protectionMatches += 3;
  gs.pushNews(`SECURITY HIRED! Bodyguards will block ambushes for 3 matches ($${cost}).`);
  void gs.saveNow();
  return { ok: true };
}

export function consumeProtectionCharge(gs: ShopState): boolean {
  if (gs.data.protectionMatches <= 0) return false;
  gs.data.protectionMatches -= 1;
  void gs.saveNow();
  return true;
}

export function getActiveManager(gs: ShopState): ManagerDef | null {
  if (!gs.data.activeManagerId) return null;
  return MANAGERS.find((m) => m.id === gs.data.activeManagerId) ?? null;
}

export function selectOrBuyTeamColor(gs: ShopState, colorId: string): { ok: boolean; reason?: string } {
  const scheme = TEAM_COLOR_SCHEMES.find((c) => c.id === colorId);
  if (!scheme) return { ok: false, reason: 'Invalid color' };
  if (!gs.data.unlockedColors.includes(colorId)) {
    if (gs.data.cash < scheme.cost) return { ok: false, reason: `Needs $${scheme.cost}` };
    gs.data.cash -= scheme.cost;
    gs.data.unlockedColors.push(colorId);
  }
  gs.data.teamColorId = colorId;
  gs.pushNews(`TEAM GEAR UPDATED! ${gs.data.stableName} now rocks ${scheme.name}!`);
  void gs.saveNow();
  return { ok: true };
}

export function selectOrBuyTeamOutfit(gs: ShopState, outfitId: string): { ok: boolean; reason?: string } {
  const outfit = TEAM_OUTFITS.find((o) => o.id === outfitId);
  if (!outfit) return { ok: false, reason: 'Invalid outfit' };
  if (!gs.data.unlockedOutfits.includes(outfitId)) {
    if (gs.data.cash < outfit.cost) return { ok: false, reason: `Needs $${outfit.cost}` };
    gs.data.cash -= outfit.cost;
    gs.data.unlockedOutfits.push(outfitId);
    if (outfit.popularityBonus > 0) {
      gs.data.popularity += outfit.popularityBonus;
      gs.checkPopularityTitleShots();
    }
    gs.pushNews(`NEW OUTFIT! Unlocked ${outfit.name} (+${outfit.popularityBonus} Popularity)!`);
  }
  gs.data.teamOutfitId = outfitId;
  void gs.saveNow();
  return { ok: true };
}

export function buyClosetUpgrade(gs: ShopState, upgradeId: string): { ok: boolean; reason?: string } {
  const up = CLOSET_UPGRADES.find((u) => u.id === upgradeId);
  if (!up) return { ok: false, reason: 'Unknown upgrade' };
  if (gs.data.purchasedClosetUpgrades.includes(upgradeId)) {
    return { ok: false, reason: 'Already owned' };
  }
  if (gs.data.cash < up.cost) return { ok: false, reason: `Needs $${up.cost}` };
  gs.data.cash -= up.cost;
  gs.data.purchasedClosetUpgrades.push(upgradeId);
  gs.data.popularity += up.popularityBonus;
  gs.checkPopularityTitleShots();
  gs.pushNews(`CLOSET UPGRADE! Bought ${up.name} (+${up.popularityBonus} Popularity)!`);
  void gs.saveNow();
  return { ok: true };
}

export function hireOrActivateManager(gs: ShopState, managerId: string | null): { ok: boolean; reason?: string } {
  if (managerId === null) {
    gs.data.activeManagerId = null;
    gs.pushNews(`MANAGER RELEASED! ${gs.data.stableName} is riding solo.`);
    void gs.saveNow();
    return { ok: true };
  }
  const mgr = MANAGERS.find((m) => m.id === managerId);
  if (!mgr) return { ok: false, reason: 'Unknown manager' };
  if (!gs.data.hiredManagerIds.includes(managerId)) {
    if (gs.data.cash < mgr.hireCost) return { ok: false, reason: `Needs $${mgr.hireCost}` };
    gs.data.cash -= mgr.hireCost;
    gs.data.hiredManagerIds.push(managerId);
  }
  gs.data.activeManagerId = managerId;
  gs.pushNews(`MANAGER SIGNED! ${mgr.name} (${mgr.title}) joins ringside!`);
  void gs.saveNow();
  return { ok: true };
}
