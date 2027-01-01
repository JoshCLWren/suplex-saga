import type { Point3 } from '../../src/choreography/contactSolver';

type Side = 'left' | 'right';
export type Site = `${Side}_${'hand' | 'knee' | 'foot'}`;
type Joint = Site | `${Side}_elbow`;
export type Support =
  { phase: 'grounded' | 'kneeling'; plants: readonly Site[] } | { phase: 'airborne' | 'release'; reason: string };

export interface GroundSample {
  seconds: number;
  root: Point3;
  joints: Record<Joint, Point3>;
  /** Signed distance of the contact proxy above the mat in metres. */
  gaps: Record<Site, number>;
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
  const anchors = new Map<Site, Point3>();
  return samples.map(({ seconds, root, joints, gaps, support }, i) => {
    const previous = samples[i - 1];
    if (!Number.isFinite(seconds) || (previous && seconds <= previous.seconds))
      throw Error('Expected increasing sample seconds');
    const readings: {
      rule: 'gap' | 'penetration' | 'drift' | 'step';
      site: Joint | 'root';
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
    const plants = 'plants' in support ? support.plants : [];
    if ('plants' in support) {
      if (!plants.length || (support.phase === 'kneeling' && !plants.some((p) => p.endsWith('_knee'))))
        throw Error('Declare support sites including a knee for kneeling');
    } else if (!['release', 'airborne'].includes(support.phase) || !support.reason.trim())
      throw Error('Explain intentional support exception');
    for (const site of anchors.keys()) if (!plants.includes(site)) anchors.delete(site);
    for (const site of plants) {
      const gap = gaps[site],
        point = joints[site];
      if (!Number.isFinite(gap)) throw Error('Missing gap for ' + site);
      const anchor = anchors.get(site) ?? point;
      anchors.set(site, anchor);
      readings.push(
        gap < 0
          ? { rule: 'penetration', site, metres: -gap, limit: limits.penetration }
          : { rule: 'gap', site, metres: gap, limit: limits.gap },
        { rule: 'drift', site, metres: Math.hypot(point[0] - anchor[0], point[2] - anchor[2]), limit: limits.drift }
      );
    }
    return { seconds, support, readings, failures: readings.filter((r) => r.metres > r.limit) };
  });
}
