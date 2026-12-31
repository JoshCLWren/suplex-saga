/** Wrestling adapter: derive only local current-window masks from existing named contacts/explicit probes. */
import type { Role } from '../../src/data/moveFile/sample';
import type { Result } from '../../src/data/moveFile/move';
import type { Part } from '../../src/data/moveFile/clipping';
import type { ContactMoment } from './skinProximity';
import { regionBones, type GeometrySample } from './physicalRegions';
import type { SurfaceTriangle } from './physicalCrossing';
import { SampleSurfaceCache, triangleInRegion, distanceBetweenSurfaces, surfaceIntersections } from './physicalBVH';
import type { PhysicalFinding, ImpactProbe } from './physicalCheck';

export interface WindowPair extends ImpactProbe {
  id: string;
}
/** Caller supplies ONLY the active time-window contacts and exact-impact probes. */
export function activeSurfacePairs(
  contacts: readonly Result['contacts'][number][],
  probes: readonly ImpactProbe[]
): WindowPair[] {
  return [
    ...contacts.flatMap((c) =>
      c.against.kind === 'body'
        ? [{ id: c.id, role: c.who, part: c.part, otherRole: c.against.who, otherPart: c.against.part }]
        : []
    ),
    ...probes.map((p, i) => ({ ...p, id: 'impact-probe-' + (i + 1) })),
  ];
}
export function windowClassifier(pairs: readonly WindowPair[]) {
  // Whole-triangle skin influence mask. Chest/back and some adjacent bone domains overlap;
  // this is evidence of a matching mask only, not permission to ignore a collision.
  const masks = pairs
    .filter((p) => p.role !== p.otherRole)
    .map((p) => ({
      id: p.id,
      first: new Set(regionBones[p.role === 'attacker' ? p.part : p.otherPart]),
      second: new Set(regionBones[p.role === 'attacker' ? p.otherPart : p.part]),
    }));
  return (a: SurfaceTriangle, b: SurfaceTriangle) =>
    masks.find((m) => triangleInRegion(a, m.first) && triangleInRegion(b, m.second))?.id;
}
export function* bvhFindings(
  moment: ContactMoment,
  geom: Record<Role, GeometrySample>,
  pairs: readonly WindowPair[],
  tolerance: number,
  maxPairs: number
): Generator<PhysicalFinding> {
  const cache = {
    attacker: new SampleSurfaceCache(geom.attacker.triangles),
    defender: new SampleSurfaceCache(geom.defender.triangles),
  };
  const base = {
    outcome: moment.outcome,
    seconds: moment.seconds,
    pose: moment.pose,
    evidence: 'bvh-triangle' as const,
  };
  const tree = (role: Role, part: Part) => cache[role].region(regionBones[part]);
  try {
    for (const pair of pairs) {
      const a = tree(pair.role, pair.part),
        b = tree(pair.otherRole, pair.otherPart);
      const sharedBones =
        pair.role === pair.otherRole &&
        regionBones[pair.part].some((bone) => regionBones[pair.otherPart].includes(bone));
      const distance = sharedBones
        ? {
            kind: 'unknown' as const,
            reason: 'Same-actor masks overlap; cannot distinguish self-contact from identical triangles',
          }
        : distanceBetweenSurfaces(a, b);
      const partial = geom[pair.role].missingMeshes || geom[pair.otherRole].missingMeshes;
      const finding: PhysicalFinding = {
        ...base,
        category: 'contact',
        role: pair.role,
        part: pair.part,
        otherRole: pair.otherRole,
        otherPart: pair.otherPart,
        contactId: pair.id,
        toleranceMetres: tolerance,
        regionTriangles: a?.triangles.length ?? 0,
        otherRegionTriangles: b?.triangles.length ?? 0,
        status: distance.kind === 'distance' && !partial ? (distance.metres > tolerance ? 'fail' : 'pass') : 'unknown',
        reason:
          distance.kind === 'unknown'
            ? distance.reason
            : partial
              ? 'Incomplete mesh coverage; unsigned selected-region separation only'
              : 'Unsigned closest selected triangle surfaces; not signed penetration or support proof',
      };
      if (distance.kind === 'distance')
        Object.assign(finding, {
          metres: distance.metres,
          point: distance.firstPoint,
          otherPoint: distance.secondPoint,
          firstTriangle: distance.first,
          secondTriangle: distance.second,
        });
      yield finding;
    }
    const report = surfaceIntersections(cache.attacker.all(), cache.defender.all(), windowClassifier(pairs), maxPairs);
    const partial = Boolean(geom.attacker.missingMeshes || geom.defender.missingMeshes);
    const reason = partial
      ? 'Incomplete visible geometry; topology/containment unknown'
      : report.coverage === 'disjoint-bounds'
        ? 'Sampled triangle AABBs disjoint; no inter-actor triangle contact at this instant'
        : report.coverage === 'budget-exhausted'
          ? 'Triangle-pair budget exhausted; counts are lower bounds; containment unknown'
          : report.coverage === 'missing'
            ? 'No finite triangles for one or both models'
            : report.count
              ? 'Surface intersections include tangency/coplanar overlap; intent mask is not an exemption, penetration depth and containment unknown'
              : 'No intersecting surfaces found; overlapping bounds, open/contained surfaces and topology remain unknown';
    const summary: PhysicalFinding = {
      ...base,
      category: 'overlap',
      role: 'attacker',
      part: 'visible_mesh',
      otherRole: 'defender',
      otherPart: 'visible_mesh',
      status: !partial && report.coverage === 'disjoint-bounds' ? 'pass' : 'unknown',
      reason,
      triangleCoverage: report.coverage,
      trianglesTested: report.tested,
      intersectingPairs: report.count,
      namedWindowPairs: report.matched,
      intendedIntersection: report.intended,
      otherIntersection: report.other,
      regionTriangles: geom.attacker.triangles.length,
      otherRegionTriangles: geom.defender.triangles.length,
    };
    yield summary;
  } finally {
    cache.attacker.dispose();
    cache.defender.dispose();
  }
}
/** CLI exit semantics: measured faults always fail; strict mode refuses unresolved sampled or global coverage. */
export function physicalExitCode(findings: readonly Pick<PhysicalFinding, 'status'>[], strict: boolean): 0 | 1 | 2 {
  if (findings.some((f) => f.status === 'fail')) return 1;
  // Even an entirely passing sampled receipt cannot certify between samples, containment or omitted geometry.
  return strict ? 2 : 0;
}
