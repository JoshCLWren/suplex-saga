/** Select exactly one authored intermediary, without optimizing or changing its contents. */
export interface IntermediateAction<Clip, Role extends string, Kind extends string> {
  id: string;
  kind: Kind;
  roles: readonly Role[];
  clip: Clip;
  source: string;
  seconds: number;
  /** Metadata requiring explicit, domain-specific preservation (grip/prop changes, event keys, size corrections). */
  protectedEvents: readonly string[];
}
export type JoinDecision = { status: 'candidate' | 'blocked' | 'unknown'; reason: string };
export interface IntermediateSuggestion<Clip, Role extends string, Kind extends string> {
  action: IntermediateAction<Clip, Role, Kind>;
  before?: JoinDecision;
  after?: JoinDecision;
  status: 'unchecked-candidate' | 'manual' | 'blocked' | 'unknown';
}
export function oneIntermediate<Clip, Role extends string, Kind extends string>(
  actions: readonly IntermediateAction<Clip, Role, Kind>[],
  request: { kind: Kind; role?: Role },
  before: Clip,
  after: Clip,
  join: (exit: Clip, entry: Clip) => JoinDecision
): IntermediateSuggestion<Clip, Role, Kind>[] {
  const eligible = actions.filter((a) => a.kind === request.kind && (!request.role || a.roles.includes(request.role)));
  const ids = new Set<string>();
  for (const a of eligible) {
    if (ids.has(a.id)) throw Error('Duplicate intermediate action: ' + a.id);
    ids.add(a.id);
    if (!Number.isFinite(a.seconds) || a.seconds <= 0) throw Error('Invalid duration: ' + a.id);
  }
  return [...eligible]
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((action) => {
      if (action.protectedEvents.length) return { action, status: 'manual' };
      const entrance = join(before, action.clip),
        exit = join(action.clip, after);
      const status =
        entrance.status === 'blocked' || exit.status === 'blocked'
          ? 'blocked'
          : entrance.status === 'unknown' || exit.status === 'unknown'
            ? 'unknown'
            : 'unchecked-candidate';
      return { action, before: entrance, after: exit, status };
    });
}
