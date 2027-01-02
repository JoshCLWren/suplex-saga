import type { Point3 } from '../../src/choreography/contactSolver';

type Side = 'left' | 'right';
export type Site = `${Side}_${'hand' | 'knee' | 'foot'}`;
type Joint = Site | `${Side}_elbow`;
/** Resting contacts of a body on the mat: skin minima of the upper back, head, pelvis and each ankle (heel). */
export type RestSite = 'back' | 'head' | 'hip' | `${Side}_heel`;
export type Plant = Site | RestSite;
/** grounded, kneeling and resting declare which sites carry the body. Airborne and release are intentional motion with
 * a written reason. Anything else is not declared, and the caller reports it as unknown, never as a pass.
 * Resting: `touch: 'all'` (default) needs every declared site down. `'any'` is for a downed body whose authored ending
 * says only "down", not which side it lies on: the lowest of back, head and hip must be down (the torso carries a
 * downed body; heels alone would leave it floating), or, for a body on hands and knees, its lowest hand and lowest knee.
 * The other declared sites are only checked for sinking. */
export type Support =
  | { phase: 'grounded' | 'kneeling'; plants: readonly Plant[] }
  | { phase: 'resting'; plants: readonly Plant[]; touch?: 'all' | 'any' }
  | { phase: 'airborne' | 'release'; reason: string };

export interface GroundSample {
  seconds: number;
  root: Point3;
  joints: Record<Joint, Point3>;
  /** Signed distance of the contact proxy above the mat in metres. */
  gaps: Record<Site, number> & Partial<Record<RestSite, number>>;
  /** Lowest skin point of each measured rest site, for drift. */
  rest?: Partial<Record<RestSite, Point3>>;
  support: Support;
}

export interface GroundLimits {
  gap: number;
  penetration: number;
  drift: number;
  /** Author's motion budget in m/s, measured in world space. */
  rootSpeed: number;
  jointSpeed: number;
}

function distance(a: Point3, b: Point3) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** One actor and one continuous timeline. Throws on invalid evidence. No force or balance inference. */
export function checkGround(samples: readonly GroundSample[], limits: GroundLimits) {
  if (samples.length < 2) throw Error('Continuity requires two or more samples');
  for (const key of ['gap', 'penetration', 'drift', 'rootSpeed', 'jointSpeed'] as const)
    if (!Number.isFinite(limits[key]) || limits[key] < 0) throw Error('Invalid limit ' + key);
  const anchors = new Map<Plant, Point3>();
  return samples.map(({ seconds, root, joints, gaps, rest, support }, i) => {
    const previous = samples[i - 1];
    if (!Number.isFinite(seconds) || (previous && seconds <= previous.seconds))
      throw Error('Expected increasing sample seconds');
    const readings: {
      rule: 'gap' | 'penetration' | 'drift' | 'step';
      site: Joint | RestSite | 'root';
      metres: number;
      limit: number;
    }[] = [];
    const step = (site: Joint | 'root', point: Point3, last: Point3 | undefined, speed: number) => {
      if (point?.length !== 3 || !point.every(Number.isFinite)) throw Error('Missing or invalid ' + site);
      if (previous && last)
        readings.push({
          rule: 'step',
          site,
          metres: distance(point, last),
          limit: speed * (seconds - previous.seconds),
        });
    };
    step('root', root, previous?.root, limits.rootSpeed);
    for (const side of ['left', 'right'] as const) {
      for (const part of ['hand', 'knee', 'foot', 'elbow'] as const) {
        const joint = `${side}_${part}` as const;
        step(joint, joints[joint], previous?.joints[joint], limits.jointSpeed);
      }
    }
    readings.push(...plantReadings({ seconds, root, joints, gaps, rest, support }, anchors, limits));
    return { seconds, support, readings, failures: readings.filter((r) => r.metres > r.limit) };
  });
}

type Reading = {
  rule: 'gap' | 'penetration' | 'drift' | 'step';
  site: Joint | RestSite | 'root';
  metres: number;
  limit: number;
};

/** Gap, penetration and drift of the declared sites of one sample. Throws on an undeclared or unmeasured support. */
function plantReadings(sample: GroundSample, anchors: Map<Plant, Point3>, limits: GroundLimits): Reading[] {
  const { support, gaps, joints, rest } = sample;
  const plants = 'plants' in support ? support.plants : [];
  if ('plants' in support) {
    const body = (p: Plant) => p.endsWith('_knee') || ['back', 'head', 'hip'].includes(p) || p.endsWith('_heel');
    if (!plants.length || (support.phase === 'kneeling' && !plants.some((p) => p.endsWith('_knee'))))
      throw Error(
        support.phase === 'kneeling' ? 'Declare support sites including a knee for kneeling' : 'Declare support sites'
      );
    if (support.phase === 'resting' && !plants.some(body))
      throw Error('Declare a body site (back, head, hip, heel or knee) for resting');
  } else if (!['release', 'airborne'].includes(support.phase) || !support.reason.trim())
    throw Error('Explain intentional support exception');
  for (const site of anchors.keys()) if (!plants.includes(site)) anchors.delete(site);
  const any = support.phase === 'resting' && support.touch === 'any';
  for (const site of plants) if (!Number.isFinite(gaps[site])) throw Error('Missing gap for ' + site);
  const torso = plants.filter((p) => ['back', 'head', 'hip'].includes(p));
  if (any && !torso.length) throw Error('Declare a torso site (back, head or hip) for resting on any');
  const lowestOf = (sites: readonly Plant[]) => sites.reduce((a, b) => (gaps[b]! < gaps[a]! ? b : a));
  // Sites whose gap is judged. Any: the lowest torso site carries the body; or, when that floats, a body on hands and
  // knees is carried by its lowest hand and lowest knee, both within the gap limit. Otherwise the torso site is the
  // one reported, so a floating body fails on it.
  let carriers: readonly Plant[] = [];
  if (any) {
    const hands = plants.filter((p) => p.endsWith('_hand')),
      knees = plants.filter((p) => p.endsWith('_knee'));
    const top = lowestOf(torso);
    carriers = [top];
    if (gaps[top]! > limits.gap && hands.length && knees.length) {
      const hand = lowestOf(hands),
        knee = lowestOf(knees);
      if (gaps[hand]! <= limits.gap && gaps[knee]! <= limits.gap) carriers = [hand, knee];
    }
  }
  const out: Reading[] = [];
  for (const site of plants) {
    const gap = gaps[site]!,
      point =
        (joints as Partial<Record<Plant, Point3>>)[site] ??
        (rest as Partial<Record<Plant, Point3>> | undefined)?.[site];
    if (point?.length !== 3 || !point.every(Number.isFinite)) throw Error('Missing point for ' + site);
    const anchor = anchors.get(site) ?? point;
    anchors.set(site, anchor);
    if (gap < 0) out.push({ rule: 'penetration', site, metres: -gap, limit: limits.penetration });
    else if (!any || carriers.includes(site)) out.push({ rule: 'gap', site, metres: gap, limit: limits.gap });
    if (!any || carriers.includes(site))
      out.push({
        rule: 'drift',
        site,
        metres: Math.hypot(point[0] - anchor[0], point[2] - anchor[2]),
        limit: limits.drift,
      });
  }
  return out;
}

/** One resting sample (a downed body at an ending): gap and penetration only, since one frame shows no drift. */
export function checkResting(sample: GroundSample, limits: GroundLimits) {
  if (sample.support.phase !== 'resting') throw Error('Resting support must be declared');
  for (const key of ['gap', 'penetration'] as const)
    if (!Number.isFinite(limits[key]) || limits[key] < 0) throw Error('Invalid limit ' + key);
  const readings = plantReadings(sample, new Map(), limits);
  return {
    seconds: sample.seconds,
    support: sample.support,
    readings,
    failures: readings.filter((r) => r.metres > r.limit),
  };
}
