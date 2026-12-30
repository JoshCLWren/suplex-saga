// How a wrestler looks: the parts his picture is put together from.

export type BodyBuild = 'lean' | 'average' | 'heavyweight' | 'giant';

export type HairStyle =
  | 'mohawk'
  | 'mullet'
  | 'bald'
  | 'spiky'
  | 'afro'
  | 'slickback'
  | 'long'
  | 'buzz'
  | 'pompadour'
  | 'flattop'
  | 'cornrows'
  | 'manbun';

export type HeadgearStyle =
  'police_cap' | 'none' | 'lucha_mask' | 'bandana' | 'headband' | 'sunglasses' | 'visor' | 'crown';

export type EyeStyle = 'determined' | 'fierce' | 'cool' | 'wide' | 'scarred';

export type FacialHairStyle =
  'clean' | 'handlebar' | 'full_beard' | 'goatee' | 'stubble' | 'mutton_chops' | 'soul_patch' | 'horseshoe';

export type TorsoStyle =
  'singlet' | 'trunks_bare' | 'tights_bare' | 'vest' | 'cape' | 'jacket' | 'tattoos' | 'war_paint';

export type LegStyle = 'trunks' | 'tights' | 'shorts' | 'pants' | 'striped_tights' | 'camo_pants';

export type BootStyle = 'tall_boots' | 'wrestling_shoes' | 'knee_pads' | 'shin_guards';

export type AppearancePart =
  'build' | 'hair' | 'hairColor' | 'headgear' | 'facialHair' | 'face' | 'skin' | 'gear' | 'trim' | 'legs' | 'boots';

export interface WrestlerAppearance {
  build: BodyBuild;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  headgear: HeadgearStyle;
  eyeStyle: EyeStyle;
  facialHair: FacialHairStyle;
  torsoStyle: TorsoStyle;
  primaryColor: string;
  secondaryColor: string;
  legStyle: LegStyle;
  bootStyle: BootStyle;
  bootColor: string;
  /** Painted face 0-7. Missing on older saves, which fall back to eyeStyle. */
  face?: number;
  /** Street clothes or a uniform, for non-wrestling staff. Ignored for rendering. */
  outfit?: Outfit;
  /** The 3D character he is, by OpenGame catalogue id. Every wrestler has one. */
  model: string;
}

export type Outfit = 'fan' | 'cop' | 'banker' | 'grocer';
