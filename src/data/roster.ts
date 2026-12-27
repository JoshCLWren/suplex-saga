import { dressedAsBanker, dressedAsCop, dressedAsGrocer, dressedAsFan } from '../systems/paperDoll';
import { ROYAL } from '../systems/battleRoyal';
import { makeRingNames, randomRingName } from './ringNames';
import {
  generateDeterministicAppearance,
  randomizeAppearancePart,
  randomizeLook,
} from '../systems/characterRenderer';
import { assignWrestlerStyles, MAIN_STYLE } from './styles';
import type {
  WrestlerAppearance,
  AppearancePart,
  Archetype,
  AreaMatchType,
  ArenaKey,
  ClosetUpgradeDef,
  ItemDef,
  ManagerDef,
  MatchDef,
  MatchFormat,
  MoveDef,
  RivalStable,
  RivalUnitDef,
  SpotterSpecialty,
  TeamColorSchemeDef,
  TeamOutfitDef,
  TitleTier,
  VenueId,
  WeaponDef,
  WrestlerTemplate,
} from '../types';

export const TEAM_COLOR_SCHEMES: TeamColorSchemeDef[] = [
  { id: 'matching', name: "Captain's Colours", accentColor: '#ffd447', tint: null, cost: 0 },
  { id: 'mixed', name: 'Mixed Gear', accentColor: '#cbd5e8', tint: null, cost: 0 },
  { id: 'crimson_gold', name: 'Crimson & Gold', accentColor: '#ff5252', tint: 0xffb3a6, cost: 0 },
  { id: 'cobalt_steel', name: 'Cobalt Steel', accentColor: '#4da6ff', tint: 0xa6d4ff, cost: 45 },
  { id: 'emerald_volt', name: 'Emerald Volt', accentColor: '#2ed573', tint: 0xb8ffca, cost: 55 },
  { id: 'royal_velvet', name: 'Royal Velvet', accentColor: '#c77dff', tint: 0xd9b8ff, cost: 75 },
  { id: 'gold_dynasty', name: 'Gold Dynasty', accentColor: '#ffd447', tint: 0xffe899, cost: 110 },
];

export const TEAM_OUTFITS: TeamOutfitDef[] = [
  { id: 'indie_street', name: 'Indie Streetwear', tagline: 'Gritty taped wrists & classic boots', cost: 0, popularityBonus: 0 },
  { id: 'iron_foundry', name: 'Iron Foundry Gear', tagline: 'Heavy chains & industrial trim', cost: 85, popularityBonus: 8 },
  { id: 'neon_flyers', name: 'Neon Showtime', tagline: 'Electric trim that pops under arena lights', cost: 135, popularityBonus: 14 },
  { id: 'royal_robes', name: 'Championship Robes', tagline: 'Velvet entrance robes for main-event aura', cost: 220, popularityBonus: 24 },
];

export const CLOSET_UPGRADES: ClosetUpgradeDef[] = [
  {
    id: 'ring_jackets',
    name: 'Custom Ring Jackets',
    cost: 90,
    popularityBonus: 10,
    description: 'Matching embroidered stable jackets. Instantly boosts +10 Popularity!',
  },
  {
    id: 'entrance_capes',
    name: 'Satin Entrance Capes',
    cost: 160,
    popularityBonus: 18,
    description: 'Dramatic walkout capes that get the crowd roaring (+18 Popularity).',
  },
  {
    id: 'pyro_walkout',
    name: 'Signature Pyro Entrance',
    cost: 240,
    popularityBonus: 28,
    description: 'Explosive spark fountains on entrance (+28 Popularity & bonus ring pyro!).',
  },
  {
    id: 'gold_masks',
    name: 'Gold-Plated Entrance Masks',
    cost: 320,
    popularityBonus: 38,
    description: 'Iconic limited-edition stable merch & masks (+38 Popularity).',
  },
  {
    id: 'titantron_theme',
    name: 'Custom Titantron & Anthem',
    cost: 420,
    popularityBonus: 50,
    description: 'Full stadium video wall & synth-rock anthem (+50 Popularity!).',
  },
];

export const MANAGERS: ManagerDef[] = [
  {
    id: 'eddie_vane',
    name: '"Slick" Eddie Vane',
    title: 'Corporate Fixer',
    hireCost: 120,
    accentColor: '#ffd447',
    bonusText: '+35% Match Cash Payouts. The referee misses a little more of your cheating.',
    drawbackText: 'Takes 35% cut of Training Pay AND -6 Popularity every match (fans hate sellouts!).',
    pitch: 'Every bell is a business opportunity, kid. Let me handle the money.',
    hiredLine: 'Smile for the cameras. We are getting paid.',
  },
  {
    id: 'coach_kowal',
    name: 'Coach Tank Kowal',
    title: 'Iron Taskmaster',
    hireCost: 110,
    accentColor: '#74b9ff',
    bonusText: '+2 extra STRIKE / GRAPPLE on every Heavy Bag & Squat Rack workout!',
    drawbackText: 'Overtrains your crew: -20% Max Stamina in matches & +20% mid-match injury risk!',
    pitch: "You're soft. Give me a month and you won't be.",
    hiredLine: 'Again! Nobody rests on my watch.',
  },
  {
    id: 'viper_vance',
    name: 'Viper Vance',
    title: 'Heel Mouthpiece',
    hireCost: 130,
    accentColor: '#ff4757',
    bonusText: 'The referee misses more of your cheating. Distracts him often and carries brass knuckles.',
    drawbackText: '2x Ref DQ risk on sloppy cheats AND +25% rival ambush rate!',
    pitch: "The referee can't count what he can't see.",
    hiredLine: "Keep him looking at you. I'll keep him looking at me.",
  },
  {
    id: 'glamour_gus',
    name: 'Glamour Gus',
    title: 'Hype Promoter',
    hireCost: 140,
    accentColor: '#da77f2',
    bonusText: '+50% Popularity gain per win & +15 starting Crowd Hype!',
    drawbackText: 'Demands a hefty 40% agent cut of ALL match prize money!',
    pitch: 'Baby, talent is nothing until somebody sells it.',
    hiredLine: 'Feel that crowd? I did that. We did that.',
  },
];

export const ITEMS: Record<ItemDef['id'], ItemDef> = {
  protein_shake: {
    id: 'protein_shake',
    name: 'Protein Shake',
    cost: 35,
    description: 'Restores health on the map. Some free agents want one before they join.',
  },
  electrolyte: {
    id: 'electrolyte',
    name: 'Electro-Bolt',
    cost: 30,
    description: 'An energy drink: restores health on the map. Some free agents want one too.',
  },
  smelling_salts: {
    id: 'smelling_salts',
    name: 'Smelling Salts',
    cost: 65,
    description: 'Restores a lot of health on the map. Some free agents want them too.',
  },
  neck_brace: {
    id: 'neck_brace',
    name: 'Physio Kit',
    cost: 55,
    description: 'Tape for an injury, used at the dojo.',
  },
};

// --- Hardcore Wrestling Weapons (Ground Pickups + Signature Shop Weapons) ---

/** Uses a weapon picked up off the ground lasts (owner, December 26: one use was too few). */
export const GROUND_WEAPON_USES = 3;

export const GROUND_WEAPONS: WeaponDef[] = [
  {
    id: 'folding_chair',
    name: 'Folding Chair',
    category: 'pickup',
    cost: 0,
    brutality: 5,
    shockValue: 5,
    maxDurability: GROUND_WEAPON_USES,
    color: 0x94a3b8,
    accentHex: '#cbd5e1',
    description: 'Classic ringside steel folder. One-time-use ground pickup.',
  },
  {
    id: 'trash_lid',
    name: 'Trash Can Lid',
    category: 'pickup',
    cost: 0,
    brutality: 4,
    shockValue: 6,
    maxDurability: GROUND_WEAPON_USES,
    color: 0x64748b,
    accentHex: '#94a3b8',
    description: 'Loud metallic crunch that pops the crowd! One-time-use pickup.',
  },
  {
    id: 'bamboo_cane',
    name: 'Bamboo Cane',
    category: 'pickup',
    cost: 0,
    brutality: 5,
    shockValue: 4,
    maxDurability: GROUND_WEAPON_USES,
    color: 0xd9a05b,
    accentHex: '#f5cb86',
    description: 'Snappy street cane for fast stinging strikes. One-time-use pickup.',
  },
  {
    id: 'wooden_plank',
    name: '2x4 Plank',
    category: 'pickup',
    cost: 0,
    brutality: 6,
    shockValue: 4,
    maxDurability: GROUND_WEAPON_USES,
    color: 0xb45309,
    accentHex: '#f59e0b',
    description: 'Splintering lumber found in alleys & warehouses. One-time-use pickup.',
  },
  {
    id: 'metal_pipe',
    name: 'Lead Pipe',
    category: 'pickup',
    cost: 0,
    brutality: 7,
    shockValue: 5,
    maxDurability: GROUND_WEAPON_USES,
    color: 0x475569,
    accentHex: '#a8b5c8',
    description: 'Heavy iron pipe with bone-rattling brutality. One-time-use pickup.',
  },
];

export const SHOP_WEAPONS: WeaponDef[] = [
  {
    id: 'kendo_stick',
    name: 'Master Kendo Stick',
    category: 'shop',
    cost: 75,
    brutality: 6,
    shockValue: 8,
    maxDurability: 5,
    color: 0xeab308,
    accentHex: '#fde047',
    description: 'Pro-grade bamboo shinai! High shock value and 5 durable swings.',
  },
  {
    id: 'steel_chair_pro',
    name: 'Reinforced Steel Chair',
    category: 'shop',
    cost: 85,
    brutality: 7,
    shockValue: 7,
    maxDurability: 4,
    color: 0x38bdf8,
    accentHex: '#7dd3fc',
    description: 'Heavy-gauge championship folding chair built for 4 brutal impacts.',
  },
  {
    id: 'trash_can_heavy',
    name: 'Heavy Trash Can',
    category: 'shop',
    cost: 95,
    brutality: 8,
    shockValue: 8,
    maxDurability: 4,
    color: 0x94a3b8,
    accentHex: '#e2e8f0',
    description: 'Galvanized steel can that echoes through the whole arena (4 uses).',
  },
  {
    id: 'sledgehammer',
    name: 'Foundry Sledgehammer',
    category: 'shop',
    cost: 130,
    brutality: 9,
    shockValue: 9,
    maxDurability: 3,
    color: 0xf97316,
    accentHex: '#fb923c',
    description: 'Devastating iron hammer with massive injury chance (3 uses).',
  },
  {
    id: 'barbed_bat',
    name: 'Barbed Wire Bat',
    category: 'shop',
    cost: 150,
    brutality: 10,
    shockValue: 10,
    maxDurability: 3,
    color: 0xef4444,
    accentHex: '#f87171',
    description: 'Signature hardcore legend! Max Brutality 10 & Shock Value 10 (3 uses).',
  },
];

export const WEAPON_CATALOG: Record<string, WeaponDef> = Object.fromEntries(
  [...GROUND_WEAPONS, ...SHOP_WEAPONS].map((w) => [w.id, w])
);

// --- Stable names: whole names that sound like a real wrestling group (owner, December 26: the old
// adjective-plus-noun mix gave "OBSIDIAN UNION" and "VOLT CREW") ---

export const STABLE_NAMES = [
  'THE BROTHERHOOD',
  'THE ESTABLISHMENT',
  'THE FIRM',
  'THE OUTFIT',
  'THE FAMILY',
  'THE ORDER',
  'THE ALLIANCE',
  'THE WRECKING CREW',
  'THE NIGHT SHIFT',
  'THE HEAVY HITTERS',
  'THE OLD GUARD',
  'THE NEW BREED',
  'THE HIRED GUNS',
  'THE SOUTHSIDE CREW',
  'THE MILL TOWN BOYS',
  'THE IRONWORKERS',
  'THE BRUISERS',
  'THE REGULARS',
  'THE GATEKEEPERS',
  'THE RING RATS',
  'THE LUMBERJACKS',
  'THE DOCKHANDS',
  'THE ROAD WARRIORS OF ROUTE 9',
  'THE BACK ALLEY CLUB',
  'THE MAIN EVENT MAFIA',
  'THE DIRTY DOZEN',
  'THE BLUE COLLAR BOYS',
  'THE HOUSE BAND',
  'THE STREET SWEEPERS',
  'THE TOLL COLLECTORS',
] as const;

export function generateRandomStableName(exclude: Set<string> = new Set()): string {
  const free = STABLE_NAMES.filter((n) => !exclude.has(n));
  const pick = free.length > 0 ? free[Math.floor(Math.random() * free.length)] : `THE RING FORCE ${Math.floor(10 + Math.random() * 89)}`;
  exclude.add(pick);
  return pick;
}

/** The words the old generator used, so saves made with it can be renamed on load. */
const OLD_FIRST = new Set('IRON CRIMSON NEON THUNDER APEX RUSTBELT VELVET GOLDEN COBALT OBSIDIAN SOLAR MIDNIGHT SAVAGE CHROME STORM GRANITE SCARLET VOLT TITAN PHANTOM COPPER EMERALD HYPER STEEL'.split(' '));
const OLD_SECOND = new Set('LOTUS ANVIL SYNDICATE VANGUARD SUPLEXERS CLUB BRIGADE CARTEL OUTLAWS LEGION FOUNDRY VIPERS HAMMERS DYNASTY COBRAS CREW EMPIRE JACKALS TITANS UNION REBELLION DOJO'.split(' '));

export function isOldStableName(name: string): boolean {
  const words = name.split(' ');
  return words.length === 2 && OLD_FIRST.has(words[0]) && OLD_SECOND.has(words[1]);
}

// --- 64-Wrestler Catalog (4 Handcrafted + 60 Authored Procedural) ---

const HANDCRAFTED_FOUR: Array<Omit<WrestlerTemplate, 'name'>> = [
  {
    id: 'rocco',
    draftNumber: 1,
    nickname: 'The Rookie Firebrand',
    archetype: 'All-Rounder',
    styles: ['Strong Style', 'Showman'],
    role: 'All-Rounder Grappler',
    bio: 'A charismatic indie rookie determined to climb from smoky halls to triple-crown glory.',
    spriteKey: 'wrestler_tex_rocco',
    nativeFacing: 'right',
    heightScale: 0.98,
    heightLabel: `6'1"`,
    accentColor: '#ff5252',
    appearance: {
      build: 'average',
      skinTone: '#dfa478',
      hairStyle: 'spiky',
      hairColor: '#3b2416',
      headgear: 'headband',
      eyeStyle: 'determined',
      facialHair: 'clean',
      torsoStyle: 'trunks_bare',
      primaryColor: '#d9303e',
      secondaryColor: '#ffd447',
      legStyle: 'tights',
      bootStyle: 'tall_boots',
      bootColor: '#991b1b',
    },
    recruitCost: 60,
    spotterScore: 7,
    spotterSpecialty: 'both',
    baseStats: { maxHp: 135, maxSta: 85, strike: 22, grapple: 25, def: 12, spd: 16 },
    growth: { maxHp: 22, maxSta: 10, strike: 4, grapple: 5, def: 2, spd: 2 },
    moves: [
      {
        id: 'rocco_chop',
        name: 'Blaze Chop',
        kind: 'strike',
        staminaCost: 0,
        power: 1.0,
        description: 'Crisp knife-edge chop. Costs 0 STA and restores +8 STA.',
        crowdBonus: 6,
      },
      {
        id: 'german_suplex',
        name: 'German Suplex',
        kind: 'grapple',
        staminaCost: 22,
        power: 1.65,
        description: 'High-angle bridging suplex!',
        suplexArc: true,
        crowdBonus: 18,
      },
      {
        id: 'blaze_powerbomb',
        name: 'Blaze Powerbomb',
        kind: 'grapple',
        staminaCost: 36,
        power: 2.25,
        description: 'Signature ring-shaking powerbomb! Huge damage & crowd pop.',
        suplexArc: true,
        crowdBonus: 28,
      },
    ],
  },
  {
    id: 'troy',
    draftNumber: 2,
    nickname: 'The Anvil',
    archetype: 'Powerhouse',
    styles: ['Powerhouse', 'Brawler'],
    role: 'Heavyweight Powerhouse',
    bio: 'Former ironworks lifter from the Eastside Dojo. His lariats and spinebusters rattle the ring posts.',
    spriteKey: 'wrestler_tex_troy',
    nativeFacing: 'right',
    heightScale: 1.14,
    heightLabel: `6'7"`,
    accentColor: '#4da6ff',
    appearance: {
      build: 'heavyweight',
      skinTone: '#8d552c',
      hairStyle: 'mohawk',
      hairColor: '#1a1821',
      headgear: 'none',
      eyeStyle: 'fierce',
      facialHair: 'goatee',
      torsoStyle: 'singlet',
      primaryColor: '#2563eb',
      secondaryColor: '#f8fafc',
      legStyle: 'trunks',
      bootStyle: 'knee_pads',
      bootColor: '#18181b',
    },
    recruitCost: 75,
    spotterScore: 9,
    spotterSpecialty: 'squat_rack',
    baseStats: { maxHp: 160, maxSta: 85, strike: 26, grapple: 28, def: 16, spd: 12 },
    growth: { maxHp: 28, maxSta: 10, strike: 5, grapple: 6, def: 3, spd: 1 },
    moves: [
      {
        id: 'anvil_lariat',
        name: 'Anvil Lariat',
        kind: 'strike',
        staminaCost: 0,
        power: 1.05,
        description: 'Heavy clothesline strike. Costs 0 STA and restores +8 STA.',
        crowdBonus: 7,
      },
      {
        id: 'spinebuster',
        name: 'Iron Spinebuster',
        kind: 'grapple',
        staminaCost: 24,
        power: 1.75,
        description: 'Plant your rival flat on the canvas!',
        suplexArc: true,
        crowdBonus: 20,
      },
      {
        id: 'titan_slam',
        name: 'Anvil Press Slam',
        kind: 'grapple',
        staminaCost: 40,
        power: 2.4,
        description: 'Overhead military press into a thunderous slam.',
        suplexArc: true,
        crowdBonus: 30,
      },
    ],
  },
  {
    id: 'kaito',
    draftNumber: 3,
    nickname: 'Volt',
    archetype: 'High-Flyer',
    styles: ['High Flyer', 'Technician'],
    role: 'High-Flying Technician',
    bio: 'Masked phenom who trained in underground gyms. Lightning speed and acrobatic grapples.',
    spriteKey: 'wrestler_tex_kaito',
    nativeFacing: 'right',
    heightScale: 0.86,
    heightLabel: `5'9"`,
    accentColor: '#2ed573',
    appearance: {
      build: 'lean',
      skinTone: '#eec09b',
      hairStyle: 'spiky',
      hairColor: '#1a1821',
      headgear: 'lucha_mask',
      eyeStyle: 'cool',
      facialHair: 'clean',
      torsoStyle: 'vest',
      primaryColor: '#16a34a',
      secondaryColor: '#ffd447',
      legStyle: 'striped_tights',
      bootStyle: 'wrestling_shoes',
      bootColor: '#f8fafc',
    },
    recruitCost: 110,
    spotterScore: 8,
    spotterSpecialty: 'heavy_bag',
    baseStats: { maxHp: 125, maxSta: 95, strike: 25, grapple: 24, def: 11, spd: 24 },
    growth: { maxHp: 18, maxSta: 12, strike: 5, grapple: 4, def: 2, spd: 4 },
    moves: [
      {
        id: 'volt_kick',
        name: 'Volt Dropkick',
        kind: 'strike',
        staminaCost: 0,
        power: 1.05,
        description: 'Snappy flying dropkick. Costs 0 STA and restores +10 STA.',
        crowdBonus: 9,
      },
      {
        id: 'hurricanrana',
        name: 'Volt Hurricanrana',
        kind: 'grapple',
        staminaCost: 20,
        power: 1.7,
        description: 'Acrobatic headscissors throw! High crowd pop.',
        suplexArc: true,
        crowdBonus: 24,
      },
      {
        id: 'storm_suplex',
        name: 'Storm Dragon Suplex',
        kind: 'grapple',
        staminaCost: 34,
        power: 2.3,
        description: 'Full-nelson bridging suplex with electric impact!',
        suplexArc: true,
        crowdBonus: 32,
      },
    ],
  },
  {
    id: 'bruno',
    draftNumber: 4,
    nickname: 'Ironjaw',
    archetype: 'Submissionist',
    styles: ['Submission', 'Technician'],
    role: 'Veteran Submission Specialist',
    bio: 'A 20-year mat technician from the Rustbelt gyms. Unbreakable defense and bone-crushing backdrops.',
    spriteKey: 'wrestler_tex_bruno',
    nativeFacing: 'right',
    heightScale: 1.06,
    heightLabel: `6'4"`,
    accentColor: '#b36bff',
    appearance: {
      build: 'heavyweight',
      skinTone: '#f6d5b8',
      hairStyle: 'slickback',
      hairColor: '#8d95a3',
      headgear: 'none',
      eyeStyle: 'scarred',
      facialHair: 'handlebar',
      torsoStyle: 'cape',
      primaryColor: '#9333ea',
      secondaryColor: '#ffd447',
      legStyle: 'tights',
      bootStyle: 'tall_boots',
      bootColor: '#581c87',
    },
    recruitCost: 145,
    spotterScore: 10,
    spotterSpecialty: 'both',
    baseStats: { maxHp: 175, maxSta: 90, strike: 24, grapple: 31, def: 19, spd: 13 },
    growth: { maxHp: 30, maxSta: 12, strike: 4, grapple: 6, def: 4, spd: 2 },
    moves: [
      {
        id: 'iron_forearm',
        name: 'Iron Forearm',
        kind: 'strike',
        staminaCost: 0,
        power: 1.0,
        description: 'Heavy European uppercut. Costs 0 STA and restores +8 STA.',
        crowdBonus: 6,
      },
      {
        id: 'backdrop_driver',
        name: 'Backdrop Driver',
        kind: 'grapple',
        staminaCost: 26,
        power: 1.85,
        description: 'High-angle belly-to-back driver straight onto the canvas.',
        suplexArc: true,
        crowdBonus: 22,
      },
      {
        id: 'ironjaw_crab',
        name: 'Ironjaw Boston Crab',
        kind: 'grapple',
        staminaCost: 38,
        power: 2.45,
        description: 'Devastating veteran submission hold that crushes rival stamina.',
        suplexArc: false,
        submission: true,
        crowdBonus: 28,
      },
    ],
  },
];

// Deterministic 60 additional male wrestlers to bring the roster to exactly 64
const ROSTER_SIZE = 60;
const ROSTER_SEED = 1987;

const NICKNAMES = [
  'The Hammer', 'Neon Flash', 'Mat Viper', 'Iron Clad', 'Sky Breaker', 'The Brawler', 'Velvet Fury', 'Granite',
  'The Showstopper', 'Ring Fox', 'Thunderbolt', 'Cold Snap', 'The Juggernaut', 'Wildcard', 'Steel Lotus', 'Crimson',
  'The Tactician', 'Apex Predator', 'High Voltage', 'Pitbull', 'Silver Streak', 'The Enforcer', 'Dynamo', 'Bonecrusher',
  'Starlight', 'The Freight Train', 'Switchblade', 'Gold Rush', 'Nighthawk', 'The Colossus',
];

const ARCHETYPES: Archetype[] = [
  'All-Rounder',
  'Powerhouse',
  'High-Flyer',
  'Technician',
  'Brawler',
  'Submissionist',
  'Showman',
  'Giant',
];

const SPRITE_POOL: Array<{ key: string; facing: 'right' | 'left' }> = [
  { key: 'rocco', facing: 'right' },
  { key: 'kaito', facing: 'right' },
  { key: 'bruno', facing: 'right' },
  { key: 'rival_indie', facing: 'left' },
  { key: 'rival_warehouse', facing: 'left' },
  { key: 'rival_champion', facing: 'left' },
];

function computeWrestlerHeight(archetype: Archetype, variance01: number): {
  heightScale: number;
  heightLabel: string;
} {
  let min = 0.92;
  let max = 1.08;
  switch (archetype) {
    case 'High-Flyer':
      min = 0.82;
      max = 0.95;
      break;
    case 'Technician':
    case 'Showman':
      min = 0.88;
      max = 1.04;
      break;
    case 'Brawler':
    case 'Submissionist':
      min = 0.96;
      max = 1.12;
      break;
    case 'Powerhouse':
      min = 1.06;
      max = 1.18;
      break;
    case 'Giant':
      min = 1.16;
      max = 1.26;
      break;
    default:
      min = 0.90;
      max = 1.08;
  }
  const t = Math.max(0, Math.min(1, variance01));
  const heightScale = Math.round((min + (max - min) * t) * 100) / 100;
  // Map 0.82..1.26 -> 68..86 inches (5'8" .. 7'2")
  const totalInches = Math.round(68 + ((heightScale - 0.82) / 0.44) * 18);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return { heightScale, heightLabel: `${feet}'${inches}"` };
}

const PALETTE_TINTS: Array<{ tint: number; accent: string }> = [
  { tint: 0xffd2a6, accent: '#ffb36b' },
  { tint: 0xa6e1ff, accent: '#4dc3ff' },
  { tint: 0xd4b8ff, accent: '#b388ff' },
  { tint: 0xb8ffca, accent: '#4ef28a' },
  { tint: 0xffb3c6, accent: '#ff6b93' },
  { tint: 0xfff0a6, accent: '#ffd447' },
  { tint: 0xc2d6ff, accent: '#75a3ff' },
  { tint: 0xffc499, accent: '#ff8a47' },
  { tint: 0x99ffe6, accent: '#38f2c7' },
  { tint: 0xf2c6ff, accent: '#df78ff' },
];

const STRIKE_NAMES = [
  'Knife-Edge Chop', 'Spinning Backfist', 'Running Lariat', 'Enzuigiri Kick', 'Heavy Forearm',
  'Dropkick', 'Elbow Smash', 'Big Boot', 'Superkick', 'Quick Jabs',
];

const GRAPPLE_NAMES = [
  'Belly-to-Belly', 'Snap Suplex', 'Tilt-a-Whirl Slam', 'Northern Lights', 'Fisherman Buster',
  'Exploder Suplex', 'DDT Spike', 'Sidewalk Slam', 'Gutwrench Throw', 'Tornado Neckbreaker',
];

const FINISHER_NAMES = [
  'Meteor Powerbomb', 'Avalanche Driver', 'Cyclone Suplex', 'Titan Pile-Slam', 'Eclipse Lock',
  'Starfall Splash', 'Apex Cutter', 'Foundry Buster', 'Vortex Clutch', 'Thunder Lariat',
  'Gravity Bomb', 'Crown Breaker', 'Hyper Dragon', 'Iron Coffin', 'Solar Flare Slam',
];

// Submissionists finish with a hold, so theirs are named like one
const HOLD_FINISHER_NAMES = [
  'Iron Vise Crab', 'Anchor Armbar', 'Midnight Sleeper', 'Keystone Ankle Lock', 'Grindstone Leglock',
  'Undertow Crossface', 'Eclipse Lock', 'Vortex Clutch',
];
const SLAM_FINISHER_NAMES = FINISHER_NAMES.filter((n) => !HOLD_FINISHER_NAMES.includes(n));

/** Every wrestler knows one basic hold, so anyone can win by tap-out. */
const BASIC_HOLD: MoveDef = {
  id: 'basic_hold',
  name: 'Camel Clutch',
  kind: 'grapple',
  staminaCost: 18,
  power: 1.0,
  description: 'Submission hold. Low damage, but a worn-down rival can tap out.',
  suplexArc: false,
  submission: true,
  crowdBonus: 12,
};

const RUNNING_NAMES: Record<Archetype, string[]> = {
  'All-Rounder': ['Irish Whip Clothesline', 'Running Dropkick', 'Flying Shoulder Block'],
  Powerhouse: ['Spear', 'Flying Shoulder Block', 'Irish Whip Clothesline'],
  'High-Flyer': ['Flying Crossbody', 'Running Dropkick'],
  Technician: ['Running Dropkick', 'Irish Whip Clothesline', 'Flying Crossbody'],
  Brawler: ['Irish Whip Clothesline', 'Spear', 'Running Big Boot'],
  Submissionist: ['Flying Shoulder Block', 'Irish Whip Clothesline'],
  Showman: ['Flying Crossbody', 'Irish Whip Clothesline', 'Running Dropkick'],
  Giant: ['Running Big Boot', 'Spear'],
};
const FLYING_NAMES: Record<Archetype, string[]> = {
  'All-Rounder': ['Diving Elbow Drop', 'Missile Dropkick', 'Diving Crossbody'],
  Powerhouse: ['Top Rope Splash', 'Diving Elbow Drop'],
  'High-Flyer': ['Moonsault', 'Missile Dropkick', 'Frog Splash'],
  Technician: ['Missile Dropkick', 'Diving Crossbody', 'Diving Elbow Drop'],
  Brawler: ['Diving Elbow Drop', 'Top Rope Splash'],
  Submissionist: ['Diving Elbow Drop', 'Diving Crossbody'],
  Showman: ['Frog Splash', 'Moonsault', 'Diving Elbow Drop'],
  Giant: ['Top Rope Splash'],
};

/** Whatever else he does up there, every man can drop a splash on somebody lying down. */
function splashFor(id: string, flying: string): MoveDef[] {
  if (flying === 'Top Rope Splash') return [];
  return [
    {
      id: `${id}_splash`,
      name: 'Top Rope Splash',
      kind: 'strike',
      staminaCost: 18,
      power: 1.45,
      description: 'Off the top turnbuckle onto a downed man.',
      launch: 'top_rope',
      crowdBonus: 16,
    },
  ];
}

/** One move off the ropes and what he does off the top turnbuckle, picked to suit the wrestler. */
function launchMoves(id: string, archetype: Archetype, seed: number): MoveDef[] {
  const running = RUNNING_NAMES[archetype];
  const flying = FLYING_NAMES[archetype];
  return [
    {
      id: `${id}_running`,
      name: running[seed % running.length],
      kind: 'strike',
      staminaCost: 14,
      power: 1.8,
      description: 'Hits off the ropes. A fresh rival can dodge it.',
      launch: 'ropes',
      crowdBonus: 14,
    },
    {
      id: `${id}_flying`,
      name: flying[Math.floor(seed / 2) % flying.length],
      kind: 'strike',
      staminaCost: 26,
      power: 3.1,
      description: 'Off the top rope. Huge if it lands, painful if it misses.',
      launch: 'top_rope',
      crowdBonus: 26,
    },
    ...splashFor(id, flying[Math.floor(seed / 2) % flying.length]),
  ];
}

function archetypeProfile(arch: Archetype) {
  switch (arch) {
    case 'Powerhouse':
      return { hp: 158, sta: 84, str: 26, grp: 28, def: 15, spd: 12, gHp: 26, gSta: 9, gStr: 5, gGrp: 6, gDef: 3, gSpd: 1, spec: 'squat_rack' as SpotterSpecialty };
    case 'High-Flyer':
      return { hp: 122, sta: 96, str: 24, grp: 23, def: 11, spd: 24, gHp: 18, gSta: 12, gStr: 5, gGrp: 4, gDef: 2, gSpd: 4, spec: 'heavy_bag' as SpotterSpecialty };
    case 'Technician':
      return { hp: 138, sta: 92, str: 23, grp: 27, def: 14, spd: 19, gHp: 22, gSta: 11, gStr: 4, gGrp: 6, gDef: 3, gSpd: 3, spec: 'both' as SpotterSpecialty };
    case 'Brawler':
      return { hp: 148, sta: 86, str: 29, grp: 24, def: 14, spd: 15, gHp: 24, gSta: 10, gStr: 6, gGrp: 4, gDef: 2, gSpd: 2, spec: 'heavy_bag' as SpotterSpecialty };
    case 'Submissionist':
      return { hp: 146, sta: 92, str: 22, grp: 30, def: 17, spd: 15, gHp: 24, gSta: 11, gStr: 4, gGrp: 6, gDef: 3, gSpd: 2, spec: 'squat_rack' as SpotterSpecialty };
    case 'Showman':
      return { hp: 134, sta: 94, str: 25, grp: 25, def: 12, spd: 20, gHp: 20, gSta: 12, gStr: 5, gGrp: 5, gDef: 2, gSpd: 3, spec: 'both' as SpotterSpecialty };
    case 'Giant':
      return { hp: 182, sta: 78, str: 27, grp: 31, def: 19, spd: 9, gHp: 32, gSta: 8, gStr: 5, gGrp: 6, gDef: 4, gSpd: 1, spec: 'squat_rack' as SpotterSpecialty };
    default:
      return { hp: 138, sta: 88, str: 24, grp: 25, def: 13, spd: 17, gHp: 22, gSta: 10, gStr: 5, gGrp: 5, gDef: 2, gSpd: 2, spec: 'both' as SpotterSpecialty };
  }
}

function buildAll64Wrestlers(): Record<string, WrestlerTemplate> {
  const map: Record<string, WrestlerTemplate> = {};
  // The first names stay put as the list grows, so the four at the end do not rename anybody else
  const ringNames = makeRingNames(ROSTER_SIZE + HANDCRAFTED_FOUR.length, ROSTER_SEED);
  for (const [i, w] of HANDCRAFTED_FOUR.entries()) {
    map[w.id] = { ...w, name: ringNames[ROSTER_SIZE + i], moves: [...w.moves, BASIC_HOLD, ...launchMoves(w.id, w.archetype, w.draftNumber)] };
  }

  for (let i = 0; i < ROSTER_SIZE; i++) {
    const draftNumber = i + 5;
    const id = `w_${String(draftNumber).padStart(2, '0')}`;
    const name = ringNames[i];
    const nickname = NICKNAMES[(i * 7 + 3) % NICKNAMES.length];
    const archetype = ARCHETYPES[i % ARCHETYPES.length];
    const prof = archetypeProfile(archetype);
    const spr = SPRITE_POOL[(i + 1) % SPRITE_POOL.length];
    const pal = PALETTE_TINTS[i % PALETTE_TINTS.length];
    const heightInfo = computeWrestlerHeight(archetype, ((i * 11 + 5) % 17) / 16);

    // Deterministic subtle stat variance per wrestler
    const v1 = ((i * 5) % 5) - 2; // -2..+2
    const v2 = ((i * 3) % 5) - 2;
    const spotterScore = 4 + ((i * 3 + 2) % 7); // 4..10
    const recruitCost = 65 + ((i * 17) % 110);

    const strikeName = STRIKE_NAMES[i % STRIKE_NAMES.length];
    const grappleName = GRAPPLE_NAMES[(i * 3) % GRAPPLE_NAMES.length];
    const finisherName =
      archetype === 'Submissionist'
        ? HOLD_FINISHER_NAMES[Math.floor(i / ARCHETYPES.length) % HOLD_FINISHER_NAMES.length]
        : FINISHER_NAMES[(i * 5) % FINISHER_NAMES.length];

    const appearance = generateDeterministicAppearance(draftNumber, archetype);

    map[id] = {
      id,
      draftNumber,
      name,
      nickname,
      archetype,
      styles: assignWrestlerStyles(draftNumber, archetype),
      role: `${archetype} Specialist`,
      bio: `Draft NO. ${draftNumber} (${heightInfo.heightLabel}) — ${nickname} brings relentless ${archetype.toLowerCase()} style and a ${spotterScore}/10 gym spotting ethic.`,
      spriteKey: `wrestler_tex_${id}`,
      nativeFacing: 'right',
      heightScale: heightInfo.heightScale,
      heightLabel: heightInfo.heightLabel,
      accentColor: appearance.primaryColor,
      appearance,
      recruitCost,
      spotterScore,
      spotterSpecialty: prof.spec,
      baseStats: {
        maxHp: prof.hp + v1 * 5,
        maxSta: prof.sta + v2 * 3,
        strike: prof.str + v1,
        grapple: prof.grp + v2,
        def: Math.max(9, prof.def + (v1 > 0 ? 1 : 0)),
        spd: Math.max(8, prof.spd - v1),
      },
      growth: {
        maxHp: prof.gHp,
        maxSta: prof.gSta,
        strike: prof.gStr,
        grapple: prof.gGrp,
        def: prof.gDef,
        spd: prof.gSpd,
      },
      moves: [
        {
          id: `${id}_strike`,
          name: strikeName,
          kind: 'strike',
          staminaCost: 0,
          power: 1.0 + (archetype === 'Brawler' ? 0.08 : 0),
          description: `Signature strike. Costs 0 STA and restores +8 STA.`,
          crowdBonus: archetype === 'Showman' ? 10 : 7,
        },
        {
          id: `${id}_grapple`,
          name: grappleName,
          kind: 'grapple',
          staminaCost: 22,
          power: 1.72,
          description: 'A big grapple move for when he is standing in front of you.',
          suplexArc: true,
          crowdBonus: 20,
        },
        {
          id: `${id}_finisher`,
          name: finisherName,
          kind: 'grapple',
          staminaCost: 36,
          power: 2.32,
          description: `${name}'s signature finisher! Huge damage & crowd pop.`,
          suplexArc: archetype !== 'Submissionist',
          submission: archetype === 'Submissionist',
          crowdBonus: archetype === 'Showman' ? 35 : 28,
        },
        BASIC_HOLD,
        ...launchMoves(id, archetype, draftNumber),
      ],
    };
  }

  return map;
}

export const WRESTLER_TEMPLATES: Record<string, WrestlerTemplate> = buildAll64Wrestlers();
export const ALL_WRESTLER_LIST: WrestlerTemplate[] = Object.values(WRESTLER_TEMPLATES).sort(
  (a, b) => a.draftNumber - b.draftNumber
);

/** A man with a job: built like a roster man, dressed for work and called by his own name. */
function staffMan(base: WrestlerTemplate, id: string, name: string, dress: (a: WrestlerAppearance) => WrestlerAppearance): WrestlerTemplate {
  const appearance = dress(base.appearance);
  return { ...base, id, name, nickname: name, spriteKey: `${id}_${appearance.outfit}`, appearance };
}

const inBlue = (a: WrestlerAppearance) => dressedAsCop({ ...a, primaryColor: '#1d4ed8', secondaryColor: '#0f172a' });

/** The same men wherever you meet them: at their desk, in a fight or watching one. */
export const STAFF = {
  officer: staffMan(ALL_WRESTLER_LIST[26], 'staff_officer', 'Officer Dolan', inBlue),
  captain: staffMan(ALL_WRESTLER_LIST[27], 'staff_captain', 'Captain Reyes', inBlue),
  banker: staffMan(ALL_WRESTLER_LIST[30], 'staff_banker', 'Mr. Whitmore', dressedAsBanker),
  grocer: staffMan(ALL_WRESTLER_LIST[31], 'staff_grocer', 'Marty', dressedAsGrocer),
};

/** Ordinary people are not wrestlers and are not named like them. */
const CIVILIAN_NAMES = ['Gary', 'Dennis', 'Vince', 'Ray', 'Kevin', 'Phil', 'Marvin', 'Todd', 'Curtis', 'Neil', 'Howard', 'Sal'] as const;
export const civilianName = (wrestlerId: string): string =>
  CIVILIAN_NAMES[[...wrestlerId].reduce((n, c) => n + c.charCodeAt(0), 0) % CIVILIAN_NAMES.length];

export function customizeWrestlerPart(
  id: string,
  part: AppearancePart
): { template: WrestlerTemplate; label: string } | null {
  const existing = WRESTLER_TEMPLATES[id];
  if (!existing) return null;
  const res = randomizeAppearancePart(existing.appearance, part);
  existing.appearance = res.appearance;
  existing.accentColor = res.appearance.primaryColor;
  return { template: existing, label: res.label };
}

export function randomizeWrestlerLook(id: string): WrestlerTemplate | null {
  const existing = WRESTLER_TEMPLATES[id];
  if (!existing) return null;
  existing.appearance = randomizeLook(existing.appearance, existing.archetype);
  existing.accentColor = existing.appearance.primaryColor;
  return existing;
}

/** Puts a wrestler the player created back in his slot after loading a save. */
export function restoreWrestlerTemplate(saved: WrestlerTemplate): void {
  if (WRESTLER_TEMPLATES[saved.id]) Object.assign(WRESTLER_TEMPLATES[saved.id], saved);
}

export function randomWrestlerName(): string {
  return randomRingName();
}

export function shuffleWrestlerTemplate(id: string, type?: Archetype): WrestlerTemplate {
  const existing = WRESTLER_TEMPLATES[id];
  const draftNumber = existing?.draftNumber ?? 1;
  const name = randomWrestlerName();
  const nickname = NICKNAMES[Math.floor(Math.random() * NICKNAMES.length)];
  const archetype = type ?? ARCHETYPES[Math.floor(Math.random() * ARCHETYPES.length)];
  const prof = archetypeProfile(archetype);
  const heightInfo = computeWrestlerHeight(archetype, Math.random());
  const appearance = generateDeterministicAppearance(
    draftNumber + Math.floor(Math.random() * 9000) + 65,
    archetype
  );
  const v1 = Math.floor(Math.random() * 5) - 2;
  const v2 = Math.floor(Math.random() * 5) - 2;
  const spotterScore = 4 + Math.floor(Math.random() * 7);
  const recruitCost = 65 + Math.floor(Math.random() * 110);

  const strikeName = STRIKE_NAMES[Math.floor(Math.random() * STRIKE_NAMES.length)];
  const grappleName = GRAPPLE_NAMES[Math.floor(Math.random() * GRAPPLE_NAMES.length)];
  const finisherPool = archetype === 'Submissionist' ? HOLD_FINISHER_NAMES : SLAM_FINISHER_NAMES;
  const finisherName = finisherPool[Math.floor(Math.random() * finisherPool.length)];

  const updated: WrestlerTemplate = {
    id,
    draftNumber,
    name,
    nickname,
    archetype,
    // The type the player picked is the style he gets, so the matchups on screen never surprise him
    styles: [MAIN_STYLE[archetype]],
    role: `${archetype} Specialist`,
    bio: `Draft NO. ${draftNumber} (${heightInfo.heightLabel}) — ${nickname} brings relentless ${archetype.toLowerCase()} style and a ${spotterScore}/10 gym spotting ethic.`,
    spriteKey: `wrestler_tex_${id}`,
    nativeFacing: 'right',
    heightScale: heightInfo.heightScale,
    heightLabel: heightInfo.heightLabel,
    accentColor: appearance.primaryColor,
    appearance,
    recruitCost,
    spotterScore,
    spotterSpecialty: prof.spec,
    baseStats: {
      maxHp: prof.hp + v1 * 5,
      maxSta: prof.sta + v2 * 3,
      strike: prof.str + v1,
      grapple: prof.grp + v2,
      def: Math.max(9, prof.def + (v1 > 0 ? 1 : 0)),
      spd: Math.max(8, prof.spd - v1),
    },
    growth: {
      maxHp: prof.gHp,
      maxSta: prof.gSta,
      strike: prof.gStr,
      grapple: prof.gGrp,
      def: prof.gDef,
      spd: prof.gSpd,
    },
    moves: [
      {
        id: `${id}_strike`,
        name: strikeName,
        kind: 'strike',
        staminaCost: 0,
        power: 1.0 + (archetype === 'Brawler' ? 0.08 : 0),
        description: `Signature strike. Costs 0 STA and restores +8 STA.`,
        crowdBonus: archetype === 'Showman' ? 10 : 7,
      },
      {
        id: `${id}_grapple`,
        name: grappleName,
        kind: 'grapple',
        staminaCost: 22,
        power: 1.72,
        description: 'A big grapple move for when he is standing in front of you.',
        suplexArc: true,
        crowdBonus: 20,
      },
      {
        id: `${id}_finisher`,
        name: finisherName,
        kind: 'grapple',
        staminaCost: 36,
        power: 2.32,
        description: `${name}'s signature finisher! Huge damage & crowd pop.`,
        suplexArc: archetype !== 'Submissionist',
          submission: archetype === 'Submissionist',
        crowdBonus: archetype === 'Showman' ? 35 : 28,
      },
      BASIC_HOLD,
      ...launchMoves(id, archetype, Math.floor(Math.random() * 60)),
    ],
  };

  WRESTLER_TEMPLATES[id] = updated;
  const idx = ALL_WRESTLER_LIST.findIndex((w) => w.id === id);
  if (idx >= 0) ALL_WRESTLER_LIST[idx] = updated;
  return updated;
}

// --- Rival Stable Generator & Dynamic Match Builders ---

const RIVAL_ACCENTS = ['#ff6b6b', '#ffa94d', '#69db7c', '#74c0fc', '#da77f2', '#ffd43b'];

export function createInitialRivalStables(playerStableName: string, excludeIds: Set<string>): RivalStable[] {
  const usedNames = new Set<string>([playerStableName]);
  const pool = ALL_WRESTLER_LIST.filter((w) => !excludeIds.has(w.id));
  // Shuffle deterministically-ish with Math.random
  const shuffled = [...pool].sort(() => Math.random() - 0.5);

  const stables: RivalStable[] = [];
  const startPoints = [1320, 1210, 1120, 1040, 960, 880];
  for (let i = 0; i < 6; i++) {
    const members = shuffled.slice(i * 3, i * 3 + 3).map((w) => w.id);
    const titles: TitleTier[] = [];
    if (i === 0) titles.push('trios');
    if (i === 1) titles.push('tag');
    if (i === 2) titles.push('singles');

    stables.push({
      id: `rival_stable_${i + 1}`,
      name: generateRandomStableName(usedNames),
      rankPoints: startPoints[i],
      wins: 6 - i,
      losses: i + 1,
      memberIds: members,
      managerId: i < MANAGERS.length ? MANAGERS[i].id : null,
      accentColor: RIVAL_ACCENTS[i % RIVAL_ACCENTS.length],
      titlesHeld: titles,
    });
  }
  return stables;
}

export function templateToRivalUnit(tpl: WrestlerTemplate, level: number, title: string): RivalUnitDef {
  const lv = Math.max(1, level);
  const scale = lv - 1;
  return {
    id: tpl.id,
    name: tpl.name,
    title,
    styles: tpl.styles,
    spriteKey: tpl.spriteKey,
    nativeFacing: tpl.nativeFacing,
    heightScale: tpl.heightScale,
    tint: tpl.tint,
    appearance: tpl.appearance,
    maxHp: Math.round(tpl.baseStats.maxHp + tpl.growth.maxHp * scale * 0.9),
    maxSta: Math.round(tpl.baseStats.maxSta + tpl.growth.maxSta * scale * 0.8),
    strike: Math.round(tpl.baseStats.strike + tpl.growth.strike * scale * 0.85),
    grapple: Math.round(tpl.baseStats.grapple + tpl.growth.grapple * scale * 0.85),
    def: Math.round(tpl.baseStats.def + tpl.growth.def * scale * 0.8),
    spd: Math.round(tpl.baseStats.spd + tpl.growth.spd * scale * 0.8),
    signatureName: tpl.moves[2]?.name ?? 'Heavy Suplex',
    signatureIsHold: Boolean(tpl.moves[2]?.submission),
  };
}

export function buildMatchForStable(
  stable: RivalStable,
  playerAvgLevel: number,
  playerRosterSize: number,
  forcedFormat?: MatchFormat,
  titleTier?: TitleTier
): MatchDef | null {
  const distinctMemberIds = Array.from(new Set(stable.memberIds)).filter((id) =>
    Boolean(WRESTLER_TEMPLATES[id])
  );
  if (distinctMemberIds.length === 0) {
    return null;
  }

  let format: MatchFormat = forcedFormat ?? '1v1';
  if (!forcedFormat) {
    // Randomize match format based on BOTH player roster size and distinct eligible rival members!
    const possible: MatchFormat[] = ['1v1'];
    if (playerRosterSize >= 2 && distinctMemberIds.length >= 2) possible.push('tag');
    if (playerRosterSize >= 3 && distinctMemberIds.length >= 3) possible.push('trios');
    format = possible[Math.floor(Math.random() * possible.length)];
  }

  const activeSlots = format === 'trios' ? 3 : format === 'tag' ? 2 : 1;
  const rivalCount = format === 'trios' ? 3 : format === 'tag' ? 2 : 1;
  // Require distinct eligible entrants — never duplicate a wrestler via modulo!
  if (distinctMemberIds.length < rivalCount) {
    return null;
  }

  let venueId: VenueId = 'indie';
  let venueName = 'Smoky Indie Hall';
  let bgKey: ArenaKey = 'arena_indie';
  let bgmKey = 'bgm_battle';

  if (titleTier === 'trios' || format === 'trios' || format === 'survivor') {
    venueId = 'stadium';
    venueName = 'Titan Dome Stadium';
    bgKey = 'arena_stadium';
    bgmKey = titleTier ? 'bgm_boss' : 'bgm_battle';
  } else if (titleTier === 'tag' || format === 'tag') {
    venueId = 'warehouse';
    venueName = 'Underground Warehouse';
    bgKey = 'arena_warehouse';
    bgmKey = titleTier ? 'bgm_boss' : 'bgm_battle';
  } else if (titleTier === 'singles') {
    venueId = 'stadium';
    venueName = 'Titan Dome Stadium';
    bgKey = 'arena_stadium';
    bgmKey = 'bgm_boss';
  }

  const levelBoost = titleTier === 'trios' ? 2 : titleTier === 'tag' ? 1 : titleTier === 'singles' ? 1 : 0;
  const enemyLevel = Math.max(1, playerAvgLevel + levelBoost);

  const rivals: RivalUnitDef[] = [];
  for (let i = 0; i < rivalCount; i++) {
    const memberId = distinctMemberIds[i];
    const tpl = WRESTLER_TEMPLATES[memberId];
    rivals.push(templateToRivalUnit(tpl, enemyLevel, `${stable.name} (${i + 1})`));
  }

  const formatLabel =
    format === '1v1'
      ? '1v1 SINGLES'
      : format === 'tag'
      ? '2v2 DUOS'
      : format === 'trios'
      ? '3v3 TRIOS'
      : 'SURVIVOR SERIES';

  const baseRewardCash = format === 'trios' ? 260 : format === 'tag' ? 185 : 125;
  const baseRewardXp = format === 'trios' ? 175 : format === 'tag' ? 120 : 80;
  const titleMult = titleTier ? 1.85 : 1;

  const titlePrefix = titleTier ? `${titleTier.toUpperCase()} CHAMPIONSHIP: ` : '';

  return {
    id: titleTier ? `title_${titleTier}_${stable.id}` : `vs_${stable.id}_${format}_${Date.now()}`,
    venueId,
    venueName,
    bgKey,
    bgmKey,
    name: `${titlePrefix}vs ${stable.name}`,
    format,
    formatLabel,
    activeSlots,
    minPartySize: format === 'trios' ? 3 : format === 'tag' ? 2 : 1,
    recommendedLevel: enemyLevel,
    rewardCash: Math.round(baseRewardCash * titleMult),
    rewardXp: Math.round(baseRewardXp * titleMult),
    isChampionship: Boolean(titleTier),
    titleTier,
    rivalStableId: stable.id,
    rivalStableName: stable.name,
    description: titleTier
      ? `Sanctioned ${titleTier.toUpperCase()} TITLE BOUT against ${stable.name}! Win to claim the championship belt!`
      : `Ranked ${formatLabel} clash against roving stable ${stable.name}!`,
    rivals,
  };
}

export function buildMatchAgainstWrestler(
  wrestlerId: string,
  stable: RivalStable | null,
  playerAvgLevel: number,
  playerRosterSize: number,
  opts: { recruitOnWin?: boolean; forcedFormat?: MatchFormat } = {}
): MatchDef | null {
  const tpl = WRESTLER_TEMPLATES[wrestlerId];
  if (!tpl) return null;

  const distinctOthers = stable
    ? Array.from(new Set(stable.memberIds)).filter(
        (id) => id !== wrestlerId && Boolean(WRESTLER_TEMPLATES[id])
      )
    : [];

  let format: MatchFormat;
  if (opts.recruitOnWin) {
    format = '1v1';
  } else if (opts.forcedFormat) {
    format = opts.forcedFormat;
  } else if (!stable) {
    format = '1v1';
  } else {
    const canTrios = playerRosterSize >= 3 && distinctOthers.length >= 2;
    const canTag = playerRosterSize >= 2 && distinctOthers.length >= 1;
    format = canTrios && Math.random() < 0.3
      ? 'trios'
      : canTag && Math.random() < 0.45
      ? 'tag'
      : '1v1';
  }

  const activeSlots = format === 'trios' ? 3 : format === 'tag' ? 2 : 1;
  // Require distinct eligible partners — never duplicate a wrestler via modulo!
  if (activeSlots > 1 + distinctOthers.length) {
    return null;
  }

  const enemyLevel = Math.max(1, playerAvgLevel);
  const rivals: RivalUnitDef[] = [
    templateToRivalUnit(tpl, enemyLevel, stable ? stable.name : 'Free Agent'),
  ];

  if (stable && activeSlots > 1) {
    for (let i = 1; i < activeSlots; i++) {
      const otherId = distinctOthers[i - 1];
      const otherTpl = WRESTLER_TEMPLATES[otherId];
      rivals.push(templateToRivalUnit(otherTpl, enemyLevel, stable.name));
    }
  }

  const venueId: VenueId = format === 'trios' ? 'stadium' : format === 'tag' ? 'warehouse' : 'indie';
  const venueName =
    venueId === 'stadium'
      ? 'Titan Dome Stadium'
      : venueId === 'warehouse'
      ? 'Underground Warehouse'
      : 'Smoky Indie Hall';
  const bgKey =
    venueId === 'stadium'
      ? 'arena_stadium'
      : venueId === 'warehouse'
      ? 'arena_warehouse'
      : 'arena_indie';

  const formatLabel =
    format === '1v1'
      ? opts.recruitOnWin
        ? '1v1 PROVE-YOURSELF BOUT'
        : '1v1 SINGLES'
      : format === 'tag'
      ? '2v2 DUOS'
      : '3v3 TRIOS';

  return {
    id: `roving_${wrestlerId}_${Date.now()}`,
    venueId,
    venueName,
    bgKey,
    bgmKey: 'bgm_battle',
    name: opts.recruitOnWin
      ? `IMPRESS ${tpl.name.toUpperCase()}!`
      : stable
      ? `vs ${tpl.name} (${stable.name})`
      : `vs ${tpl.name}`,
    format,
    formatLabel,
    activeSlots,
    minPartySize: activeSlots,
    recommendedLevel: enemyLevel,
    rewardCash: format === 'trios' ? 240 : format === 'tag' ? 175 : 120,
    rewardXp: format === 'trios' ? 165 : format === 'tag' ? 115 : 80,
    recruitOnWinId: opts.recruitOnWin ? wrestlerId : undefined,
    rivalStableId: stable?.id,
    rivalStableName: stable?.name,
    description: opts.recruitOnWin
      ? `Defeat ${tpl.name} in the ring to earn their respect and recruit them for FREE!`
      : `Direct ring showdown against ${tpl.name}!`,
    rivals,
  };
}

export function buildGauntletMatch(playerAvgLevel: number, excludeIds: Set<string>): MatchDef {
  const pool = ALL_WRESTLER_LIST.filter((w) => !excludeIds.has(w.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 20);
  const rivals: RivalUnitDef[] = shuffled.map((tpl, idx) => {
    // Slightly lighter HP per entrant so eliminating 20 one-at-a-time feels fast, exciting, and winnable
    const unit = templateToRivalUnit(tpl, Math.max(1, playerAvgLevel), `Entrant ${idx + 1}/20`);
    unit.maxHp = Math.max(55, Math.round(unit.maxHp * 0.52));
    unit.maxSta = Math.max(45, Math.round(unit.maxSta * 0.65));
    return unit;
  });

  return {
    id: `gauntlet_${Date.now()}`,
    venueId: 'stadium',
    venueName: 'Titan Dome Stadium',
    bgKey: 'arena_stadium',
    bgmKey: 'bgm_boss',
    name: '20-Man Gauntlet',
    format: '1v1',
    formatLabel: 'GAUNTLET (20 MEN, ONE AT A TIME)',
    activeSlots: 1,
    minPartySize: 1,
    recommendedLevel: Math.max(1, playerAvgLevel),
    rewardCash: 450,
    rewardXp: 320,
    isGauntlet: true,
    description:
      'SPECIAL EVENT! 20 random wrestlers enter one at a time! The only way out is over the top rope!',
    rivals,
  };
}

/** Everybody in the ring at once, every man for himself. */
export function buildRoyalMatch(playerAvgLevel: number, excludeIds: Set<string>): MatchDef {
  const level = Math.max(1, playerAvgLevel);
  const rivals = ALL_WRESTLER_LIST.filter((w) => !excludeIds.has(w.id))
    .sort(() => Math.random() - 0.5)
    .slice(0, ROYAL.men - 1)
    .map((tpl) => {
      const unit = templateToRivalUnit(tpl, level, 'Every man for himself');
      unit.maxHp = Math.round(unit.maxHp * ROYAL.healthShare);
      unit.maxSta = Math.round(unit.maxSta * ROYAL.staminaShare);
      return unit;
    });
  return {
    id: `royal_${Date.now()}`,
    venueId: 'stadium',
    venueName: 'Titan Dome Stadium',
    bgKey: 'arena_stadium',
    bgmKey: 'bgm_boss',
    name: `${ROYAL.men}-Man Battle Royal`,
    format: '1v1',
    formatLabel: `BATTLE ROYAL (${ROYAL.men} MEN AT ONCE)`,
    activeSlots: 1,
    minPartySize: 1,
    recommendedLevel: level,
    rewardCash: 320,
    rewardXp: 220,
    isGauntlet: true,
    isRoyal: true,
    description: 'Everybody is in the ring from the start. Throw them over the top rope. Last man in wins!',
    rivals,
  };
}

export function buildDoubleCrossMatch(turncoatId: string, playerAvgLevel: number): MatchDef {
  const tpl = WRESTLER_TEMPLATES[turncoatId] ?? ALL_WRESTLER_LIST[1];
  const rival = templateToRivalUnit(tpl, Math.max(1, playerAvgLevel), 'Turncoat Challenger');
  return {
    id: `double_cross_${turncoatId}_${Date.now()}`,
    venueId: 'warehouse',
    venueName: 'Underground Warehouse',
    bgKey: 'arena_warehouse',
    bgmKey: 'bgm_boss',
    name: `DOUBLE-CROSS! vs ${tpl.name}`,
    format: '1v1',
    formatLabel: 'GRUDGE MATCH (1v1)',
    activeSlots: 1,
    minPartySize: 1,
    recommendedLevel: Math.max(1, playerAvgLevel),
    rewardCash: 220,
    rewardXp: 150,
    isDoubleCross: true,
    turncoatId,
    description: `${tpl.name} double-crossed your stable! Defeat them or they will poach your teammates!`,
    rivals: [rival],
  };
}

export function buildSteelCageMatch(stable: RivalStable, playerAvgLevel: number): MatchDef | null {
  const leadId = stable.memberIds.find((id) => Boolean(WRESTLER_TEMPLATES[id]));
  if (!leadId) return null;
  const tpl = WRESTLER_TEMPLATES[leadId];
  const rival = templateToRivalUnit(tpl, Math.max(1, playerAvgLevel + 1), `${stable.name} Cage Brawler`);
  rival.maxHp = Math.round(rival.maxHp * 1.18);
  return {
    id: `steel_cage_${stable.id}_${Date.now()}`,
    venueId: 'warehouse',
    venueName: 'Steel Cage Arena',
    bgKey: 'arena_warehouse',
    bgmKey: 'bgm_boss',
    name: `STEEL CAGE: vs ${stable.name}`,
    format: '1v1',
    formatLabel: 'STEEL CAGE (1v1)',
    activeSlots: 1,
    minPartySize: 1,
    recommendedLevel: Math.max(1, playerAvgLevel + 1),
    rewardCash: 280,
    rewardXp: 195,
    isSteelCage: true,
    rivalStableId: stable.id,
    rivalStableName: stable.name,
    description: `Brutal Steel Cage stipulation vs ${stable.name}! Win by pin, tap-out or climbing out of the cage!`,
    rivals: [rival],
  };
}

export function buildHardcoreMatch(stable: RivalStable, playerAvgLevel: number): MatchDef | null {
  const leadId = stable.memberIds.find((id) => Boolean(WRESTLER_TEMPLATES[id]));
  if (!leadId) return null;
  const tpl = WRESTLER_TEMPLATES[leadId];
  const rival = templateToRivalUnit(tpl, Math.max(1, playerAvgLevel + 1), `${stable.name} Hardcore`);
  rival.maxHp = Math.round(rival.maxHp * 1.15);
  return {
    id: `hardcore_${stable.id}_${Date.now()}`,
    venueId: 'warehouse',
    venueName: 'Underground Hardcore Pit',
    bgKey: 'arena_warehouse',
    bgmKey: 'bgm_boss',
    name: `HARDCORE NO-DQ: vs ${stable.name}`,
    format: '1v1',
    formatLabel: 'HARDCORE NO-DQ (1v1)',
    activeSlots: 1,
    playerSlots: 1,
    rivalSlots: 1,
    minPartySize: 1,
    recommendedLevel: Math.max(1, playerAvgLevel + 1),
    rewardCash: 265,
    rewardXp: 185,
    isHardcore: true,
    rivalStableId: stable.id,
    rivalStableName: stable.name,
    description: `No-DQ Hardcore Match vs ${stable.name}! Weapons are 100% LEGAL — swing Steel Chairs, Kendo Sticks & Barbed Bats with zero DQ risk!`,
    rivals: [rival],
  };
}

/** Survivor-style match: the only team match where every rival has to be beaten. */
export function buildEliminationMatch(
  stable: RivalStable,
  playerAvgLevel: number,
  playerRosterSize: number
): MatchDef | null {
  const format: MatchFormat = playerRosterSize >= 3 && stable.memberIds.length >= 3 ? 'trios' : 'tag';
  const base = buildMatchForStable(stable, playerAvgLevel, playerRosterSize, format);
  if (!base) return null;
  const size = base.activeSlots;
  return {
    ...base,
    id: `elimination_${stable.id}_${Date.now()}`,
    name: `ELIMINATION: vs ${stable.name}`,
    formatLabel: `${size}v${size} ELIMINATION`,
    isElimination: true,
    description: `${size}v${size} elimination match against ${stable.name}! Beat every rival to win.`,
  };
}

export function buildHandicapMatch(
  stable: RivalStable,
  playerAvgLevel: number,
  mode: 'handicap_1v2' | 'handicap_2v3'
): MatchDef | null {
  const playerSlots = mode === 'handicap_1v2' ? 1 : 2;
  const rivalSlots = mode === 'handicap_1v2' ? 2 : 3;
  const distinctMemberIds = Array.from(new Set(stable.memberIds)).filter((id) =>
    Boolean(WRESTLER_TEMPLATES[id])
  );
  if (distinctMemberIds.length < rivalSlots) {
    return null;
  }
  const enemyLevel = Math.max(1, playerAvgLevel);
  const rivals: RivalUnitDef[] = [];
  for (let i = 0; i < rivalSlots; i++) {
    const memberId = distinctMemberIds[i];
    const tpl = WRESTLER_TEMPLATES[memberId];
    const unit = templateToRivalUnit(tpl, enemyLevel, `${stable.name} Handicap`);
    unit.maxHp = Math.round(unit.maxHp * 0.84);
    rivals.push(unit);
  }
  return {
    id: `${mode}_${stable.id}_${Date.now()}`,
    venueId: mode === 'handicap_2v3' ? 'stadium' : 'warehouse',
    venueName: mode === 'handicap_2v3' ? 'Titan Dome Stadium' : 'Underground Warehouse',
    bgKey: mode === 'handicap_2v3' ? 'arena_stadium' : 'arena_warehouse',
    bgmKey: 'bgm_boss',
    name: `HANDICAP (${playerSlots}v${rivalSlots}): vs ${stable.name}`,
    format: mode,
    formatLabel: `HANDICAP ${playerSlots}v${rivalSlots}`,
    activeSlots: playerSlots,
    playerSlots,
    rivalSlots,
    minPartySize: playerSlots,
    recommendedLevel: enemyLevel,
    rewardCash: mode === 'handicap_2v3' ? 360 : 250,
    rewardXp: mode === 'handicap_2v3' ? 240 : 170,
    rivalStableId: stable.id,
    rivalStableName: stable.name,
    description: `Outnumbered ${playerSlots}v${rivalSlots} Handicap Match against ${stable.name}! Survive the odds with sharp holds and grit!`,
    rivals,
  };
}

export function buildAreaMatch(
  areaMatchType: AreaMatchType,
  opponentId: string,
  playerAvgLevel: number,
  opts: { isFanChallenge?: boolean; isJailBreak?: boolean; stable?: RivalStable | null } = {}
): MatchDef {
  const tpl = WRESTLER_TEMPLATES[opponentId] ?? ALL_WRESTLER_LIST[5];
  const level = Math.max(1, playerAvgLevel);

  const meta: Record<
    AreaMatchType,
    {
      venueId: VenueId;
      venueName: string;
      formatLabel: string;
      titlePrefix: string;
      rewardCash: number;
      rewardXp: number;
      bgKey: ArenaKey;
      desc: string;
    }
  > = {
    street_fight: {
      venueId: 'streets',
      venueName: 'Downtown Streets',
      formatLabel: 'STREET FIGHT (NO DQ)',
      titlePrefix: 'STREET FIGHT',
      rewardCash: 95,
      rewardXp: 75,
      bgKey: 'arena_street',
      desc: opts.isFanChallenge
        ? `A loudmouth fan says wrestling is fake! Defend pro-wrestling's honor in a quick Street Fight (+POP on win, humiliation on loss)!`
        : `No-holds-barred Downtown Street Fight! Use the Trash Can Smash!`,
    },
    cellblock_brawl: {
      venueId: 'jail',
      venueName: 'County Jail Cellblock',
      formatLabel: 'CELLBLOCK BRAWL',
      titlePrefix: 'CELLBLOCK BRAWL',
      rewardCash: 135,
      rewardXp: 105,
      bgKey: 'arena_warehouse',
      desc: opts.isJailBreak
        ? `Fight the Cellblock Enforcer to earn your freedom from County Jail!`
        : `Brutal prison-yard showdown behind iron bars! Unleash the Cell Bar Slam!`,
    },
    vault_heist: {
      venueId: 'bank',
      venueName: 'Metro Bank Vault',
      formatLabel: 'VAULT HEIST BRAWL',
      titlePrefix: 'VAULT HEIST BRAWL',
      rewardCash: 260,
      rewardXp: 130,
      bgKey: 'arena_stadium',
      desc: `High-stakes Vault Heist Brawl on the marble bank floor! Huge cash payout & Gold Bar Smash!`,
    },
    supermarket_brawl: {
      venueId: 'grocery',
      venueName: 'Supermarket Aisle 4',
      formatLabel: 'SUPERMARKET AISLE BRAWL',
      titlePrefix: 'SUPERMARKET BRAWL',
      rewardCash: 125,
      rewardXp: 95,
      bgKey: 'arena_indie',
      desc: `Chaotic Supermarket Aisle Brawl! Smash Shopping Carts and earn free Protein Shakes & Electro-Bolts!`,
    },
  };

  const m = meta[areaMatchType];
  const rival = templateToRivalUnit(
    tpl,
    level,
    opts.isFanChallenge ? 'Cocky Street Fan' : opts.stable?.name ?? m.titlePrefix
  );
  if (opts.isFanChallenge) {
    rival.name = civilianName(tpl.id);
    // Quick street fight against a loudmouth fan, in the clothes he was heckling in
    rival.spriteKey = `${rival.spriteKey}_fan`;
    rival.appearance = dressedAsFan(rival.appearance);
    rival.maxHp = Math.max(70, Math.round(rival.maxHp * 0.72));
  }

  return {
    id: `${areaMatchType}_${opponentId}_${Date.now()}`,
    venueId: m.venueId,
    venueName: m.venueName,
    bgKey: m.bgKey,
    bgmKey: areaMatchType === 'vault_heist' ? 'bgm_boss' : 'bgm_battle',
    name: `${m.titlePrefix}: vs ${rival.name}`,
    format: '1v1',
    formatLabel: m.formatLabel,
    activeSlots: 1,
    playerSlots: 1,
    rivalSlots: 1,
    minPartySize: 1,
    recommendedLevel: level,
    rewardCash: m.rewardCash,
    rewardXp: m.rewardXp,
    areaMatchType,
    isFanChallenge: opts.isFanChallenge,
    isJailBreak: opts.isJailBreak,
    rivalStableId: opts.stable?.id,
    rivalStableName: opts.stable?.name,
    description: m.desc,
    rivals: [rival],
  };
}

/**
 * Builds a chaotic Jailbreak Riot brawl against Cellblock Guards & Rival Inmates
 * so stabled wrestlers can bust locked members (or inmates) out without paying bail.
 */
export function buildJailbreakRiotMatch(
  targetId: string | undefined,
  playerAvgLevel: number,
  activePlayerCount: number,
  opts: { isStablemate?: boolean; wantedLevel?: number } = {}
): MatchDef {
  const level = Math.max(1, playerAvgLevel);
  const wanted = Math.max(0, Math.min(5, opts.wantedLevel ?? 0));
  const playerSlots = activePlayerCount >= 2 ? 2 : 1;
  const rivalSlots = 2; // Riot Guards & Cellblock Enforcer squad!

  const unitA = templateToRivalUnit(STAFF.captain, level, 'Riot Guard Captain');
  const unitB = templateToRivalUnit(STAFF.officer, level, 'Cellblock Officer');
  // Scale guard toughness slightly with Wanted Heat, but keep 1v2 winnable
  const hpMult = (playerSlots === 1 ? 0.78 : 0.92) + wanted * 0.05;
  unitA.maxHp = Math.max(70, Math.round(unitA.maxHp * hpMult));
  unitB.maxHp = Math.max(65, Math.round(unitB.maxHp * hpMult));

  const targetTpl = targetId ? WRESTLER_TEMPLATES[targetId] : null;
  const targetLabel = targetTpl ? targetTpl.name : 'Cellblock';

  return {
    id: `jailbreak_riot_${targetId ?? 'self'}_${Date.now()}`,
    venueId: 'jail',
    venueName: 'County Jail — Riot Lockdown',
    bgKey: 'arena_warehouse',
    bgmKey: 'bgm_boss',
    name: `JAILBREAK RIOT: FREE ${targetLabel.toUpperCase()}!`,
    format: playerSlots >= 2 ? 'tag' : 'handicap_1v2',
    formatLabel: `JAILBREAK RIOT (${playerSlots}v${rivalSlots})`,
    activeSlots: playerSlots,
    playerSlots,
    rivalSlots,
    minPartySize: 1,
    recommendedLevel: level,
    rewardCash: 90,
    rewardXp: 135,
    areaMatchType: 'cellblock_brawl',
    isJailBreak: true,
    isJailbreakRiot: true,
    jailbreakTargetId: targetId,
    jailbreakTargetIsStablemate: Boolean(opts.isStablemate),
    description: opts.isStablemate
      ? `Trigger a Jailbreak Riot against Cellblock Guards to bust ${targetLabel} out for FREE! Risk: Losing adds +2 Wanted Heat & Lockdown!`
      : `Storm the cellblock to break ${targetLabel} out without paying bail! Risk: Losing adds +2 Wanted Heat & throws you in Jail!`,
    rivals: [unitA, unitB],
  };
}

/** Free strikes rotate through these, so no two in a row look the same. */
export const FREE_STRIKES: Record<Archetype, string[]> = {
  Powerhouse: ['Knife-Edge Chop', 'Heavy Forearm', 'Big Boot', 'Headbutt'],
  'High-Flyer': ['Dropkick', 'Quick Jabs', 'Enzuigiri Kick', 'Knife-Edge Chop'],
  Technician: ['European Uppercut', 'Knife-Edge Chop', 'Enzuigiri Kick', 'Quick Jabs'],
  Showman: ['Quick Jabs', 'Spinning Backfist', 'Dropkick', 'Knife-Edge Chop'],
  Giant: ['Big Boot', 'Knife-Edge Chop', 'Headbutt', 'Heavy Forearm'],
  Submissionist: ['European Uppercut', 'Enzuigiri Kick', 'Knife-Edge Chop', 'Quick Jabs'],
  Brawler: ['Haymaker', 'Quick Jabs', 'Spinning Backfist', 'Big Boot'],
  'All-Rounder': ['Knife-Edge Chop', 'Dropkick', 'Quick Jabs', 'Spinning Backfist'],
};
