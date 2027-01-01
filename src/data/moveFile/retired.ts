/** Known removed catalogue families. A retained user import must not re-enable one on reload. */
export function retiredMove(id: string, name = id): boolean {
  return [id, name].some((value) =>
    /(?:^|_)(?:body_slam|scoop_slam)(?:_|$)/.test(
      value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
    )
  );
}
