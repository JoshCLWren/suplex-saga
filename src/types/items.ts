// What can be bought, carried, worn or hired.

export interface WeaponDef {
  id: string;
  name: string;
  category: 'pickup' | 'shop';
  cost: number;
  brutality: number; // 1..10 (damage & injury power)
  shockValue: number; // 1..10 (crowd hype & pop)
  maxDurability: number; // GROUND_WEAPON_USES for ground pickups, 3..6 for shop weapons
  color: number;
  accentHex: string;
  description: string;
}

export interface OwnedWeapon {
  uid: string;
  weaponId: string;
  durability: number;
  maxDurability: number;
}

export interface ItemDef {
  id: 'protein_shake' | 'electrolyte' | 'smelling_salts' | 'neck_brace';
  name: string;
  cost: number;
  description: string;
}

export interface InventoryState {
  protein_shake: number;
  electrolyte: number;
  smelling_salts: number;
  neck_brace: number;
}

export interface ClosetUpgradeDef {
  id: string;
  name: string;
  cost: number;
  popularityBonus: number;
  description: string;
}

export interface TeamColorSchemeDef {
  id: string;
  name: string;
  accentColor: string;
  tint: number | null; // null = individual wrestler colors
  cost: number;
}

export interface TeamOutfitDef {
  id: string;
  name: string;
  tagline: string;
  cost: number;
  popularityBonus: number;
}

export interface ManagerDef {
  id: string;
  name: string;
  title: string;
  hireCost: number;
  accentColor: string;
  bonusText: string;
  drawbackText: string;
  /** What he says to sell himself, and what he says once he works for you. */
  pitch: string;
  hiredLine: string;
}
