import type { Archetype, WrestlingStyle } from '../types';

export const ALL_WRESTLING_STYLES: WrestlingStyle[] = [
  'Strong Style',
  'High Flyer',
  'Technician',
  'Submission',
  'Brawler',
  'Powerhouse',
  'Giant',
  'Hardcore',
  'Showman',
  'Dirty Heel',
  'Supernatural',
  'Jobber',
];

export const STYLE_COLORS: Record<WrestlingStyle, { bg: string; border: string; text: string }> = {
  'Strong Style': { bg: '#7f1d1d', border: '#ef4444', text: '#fecaca' },
  'High Flyer': { bg: '#0c4a6e', border: '#38bdf8', text: '#bae6fd' },
  Technician: { bg: '#1e3a8a', border: '#60a5fa', text: '#dbeafe' },
  Submission: { bg: '#4c1d95', border: '#a78bfa', text: '#ede9fe' },
  Brawler: { bg: '#7c2d12', border: '#fb923c', text: '#ffedd5' },
  Powerhouse: { bg: '#713f12', border: '#facc15', text: '#fef9c3' },
  Giant: { bg: '#334155', border: '#94a3b8', text: '#f1f5f9' },
  Hardcore: { bg: '#881337', border: '#fb7185', text: '#ffe4e6' },
  Showman: { bg: '#701a75', border: '#e879f9', text: '#fae8ff' },
  'Dirty Heel': { bg: '#3f3f46', border: '#f43f5e', text: '#fda4af' },
  Supernatural: { bg: '#1e1b4b', border: '#818cf8', text: '#e0e7ff' },
  Jobber: { bg: '#374151', border: '#9ca3af', text: '#e5e7eb' },
};

// Attacker style -> Defender style -> multiplier (2 = super effective, 0.5 = resisted, 0 = immune)
const CHART: Record<WrestlingStyle, Partial<Record<WrestlingStyle, number>>> = {
  'Strong Style': {
    Giant: 2,
    Powerhouse: 2,
    Submission: 2,
    'Dirty Heel': 2,
    'High Flyer': 0.5,
    Technician: 0.5,
    Showman: 0.5,
    Supernatural: 0,
  },
  'High Flyer': {
    'Strong Style': 2,
    Brawler: 2,
    Giant: 0.5,
    Submission: 0.5,
  },
  Technician: {
    'Strong Style': 2,
    Hardcore: 2,
    'Dirty Heel': 0,
    Powerhouse: 0.5,
  },
  Submission: {
    'High Flyer': 2,
    Brawler: 2,
    Powerhouse: 0.5,
    Giant: 0.5,
  },
  Brawler: {
    Hardcore: 2,
    Showman: 2,
    Supernatural: 2,
    Jobber: 2,
    'High Flyer': 0,
    Submission: 0.5,
  },
  Powerhouse: {
    Giant: 2,
    Showman: 2,
    Hardcore: 2,
    Supernatural: 2,
    Submission: 2,
    'Strong Style': 0.5,
  },
  Giant: {
    'High Flyer': 2,
    Submission: 2,
    Brawler: 2,
    'Strong Style': 0.5,
    Powerhouse: 0.5,
  },
  Hardcore: {
    Showman: 2,
    'Dirty Heel': 2,
    Technician: 0.5,
    Powerhouse: 0.5,
  },
  Showman: {
    'Strong Style': 2,
    'Dirty Heel': 2,
    Powerhouse: 0.5,
    Hardcore: 0.5,
    Brawler: 0.5,
  },
  'Dirty Heel': {
    Technician: 2,
    Supernatural: 2,
    'Strong Style': 0.5,
    Showman: 0.5,
    Hardcore: 0.5,
  },
  Supernatural: {
    Supernatural: 2,
    Showman: 2,
    'Dirty Heel': 0.5,
    Powerhouse: 0.5,
    Brawler: 0.5,
  },
  Jobber: {
    Supernatural: 0,
    Giant: 0.5,
    Powerhouse: 0.5,
    'Strong Style': 0.5,
  },
};

export function getSingleStyleMultiplier(
  atkStyle: WrestlingStyle,
  defStyles: WrestlingStyle[]
): number {
  let mult = 1;
  const row = CHART[atkStyle] ?? {};
  for (const def of defStyles) {
    const m = row[def];
    if (typeof m === 'number') {
      mult *= m;
    }
  }
  return mult;
}

/**
 * Computes the best attacking style multiplier from the attacker's 1–2 styles
 * against the defender's 1–2 styles (supporting 4x, 2x, 1x, 0.5x, 0.25x, and 0x immunity).
 */
export function getStyleEffectiveness(
  attackerStyles: WrestlingStyle[],
  defenderStyles: WrestlingStyle[]
): {
  multiplier: number;
  usedStyle: WrestlingStyle;
  label: string;
  color: string;
} {
  const atkList = attackerStyles.length > 0 ? attackerStyles : (['Strong Style'] as WrestlingStyle[]);
  const defList = defenderStyles.length > 0 ? defenderStyles : (['Strong Style'] as WrestlingStyle[]);

  let bestMult = -1;
  let bestStyle: WrestlingStyle = atkList[0];
  for (const s of atkList) {
    const m = getSingleStyleMultiplier(s, defList);
    if (m > bestMult) {
      bestMult = m;
      bestStyle = s;
    }
  }

  let label = '';
  let color = '#ffffff';
  if (bestMult === 0) {
    label = 'IMMUNE! (0x)';
    color = '#94a3b8';
  } else if (bestMult >= 4) {
    label = '4x QUAD EFFECTIVE!!';
    color = '#ffd447';
  } else if (bestMult >= 2) {
    label = 'SUPER EFFECTIVE! (2x)';
    color = '#2ed573';
  } else if (bestMult <= 0.25) {
    label = 'QUAD RESISTED... (0.25x)';
    color = '#ff8a47';
  } else if (bestMult < 1) {
    label = 'RESISTED... (0.5x)';
    color = '#ffa94d';
  }

  return { multiplier: bestMult, usedStyle: bestStyle, label, color };
}

/** The fighting style each type of wrestler is known for. */
export const MAIN_STYLE: Record<Archetype, WrestlingStyle> = {
  'All-Rounder': 'Strong Style',
  Powerhouse: 'Powerhouse',
  'High-Flyer': 'High Flyer',
  Technician: 'Technician',
  Brawler: 'Brawler',
  Submissionist: 'Submission',
  Showman: 'Showman',
  Giant: 'Giant',
};

/**
 * Deterministically assigns 1 or 2 Wrestling Styles to any of the 64 wrestlers at launch.
 */
export function assignWrestlerStyles(draftNumber: number, archetype: Archetype): WrestlingStyle[] {
  let primary: WrestlingStyle = MAIN_STYLE[archetype];
  // Give a few wrestlers specialized primary styles so all 12 styles are richly represented across the 64 roster!
  if (draftNumber % 16 === 0) primary = 'Jobber';
  else if (draftNumber % 11 === 0) primary = 'Supernatural';
  else if (draftNumber % 9 === 0) primary = 'Dirty Heel';
  else if (draftNumber % 7 === 0 && archetype !== 'High-Flyer') primary = 'Hardcore';

  // ~60% of wrestlers have a Dual Type!
  if (draftNumber % 5 === 0 || draftNumber % 3 === 1) {
    const secondPool: WrestlingStyle[] = [
      'Strong Style',
      'Hardcore',
      'Showman',
      'Dirty Heel',
      'Technician',
      'Brawler',
      'Submission',
      'High Flyer',
      'Supernatural',
      'Powerhouse',
    ];
    const secondary = secondPool[(draftNumber * 7 + 3) % secondPool.length];
    if (secondary !== primary && primary !== 'Jobber') {
      return [primary, secondary];
    }
  }

  return [primary];
}

export function getStyleMatchups(style: WrestlingStyle): {
  strong: WrestlingStyle[];
  weak: WrestlingStyle[];
  immune: WrestlingStyle[];
} {
  const row = CHART[style] ?? {};
  const strong: WrestlingStyle[] = [];
  const weak: WrestlingStyle[] = [];
  const immune: WrestlingStyle[] = [];
  for (const [def, mult] of Object.entries(row) as Array<[WrestlingStyle, number]>) {
    if (mult >= 2) strong.push(def);
    else if (mult === 0) immune.push(def);
    else if (mult < 1) weak.push(def);
  }
  return { strong, weak, immune };
}

export function renderStyleBadgesHtml(styles: WrestlingStyle[]): string {
  return styles
    .map((s) => {
      const c = STYLE_COLORS[s] ?? STYLE_COLORS['Strong Style'];
      return `<span style="display:inline-block;padding:1px 6px;border-radius:3px;font-size:10px;font-weight:700;letter-spacing:0.4px;background:${c.bg};border:1px solid ${c.border};color:${c.text}">${s.toUpperCase()}</span>`;
    })
    .join(' ');
}

/** Which styles this wrestler beats up on, and which ones beat up on him. */
export function getMatchups(styles: WrestlingStyle[]): { strong: WrestlingStyle[]; weak: WrestlingStyle[] } {
  return {
    strong: ALL_WRESTLING_STYLES.filter((s) => getStyleEffectiveness(styles, [s]).multiplier >= 2),
    weak: ALL_WRESTLING_STYLES.filter((s) => getStyleEffectiveness([s], styles).multiplier >= 2),
  };
}
