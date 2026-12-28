export function matches(a, b) {
  return a.A === b.A && a.B === b.B && a.relation === b.relation;
}

export function playable(catalog, id) {
  const entry = catalog[id];
  return entry && Number.isInteger(entry.version) && entry.version > 0 && Boolean(entry.clip);
}

export function compatible(catalog, moves) {
  return moves.every((id, i) => playable(catalog, id) && (!i || matches(catalog[moves[i - 1]].end, catalog[id].start)));
}

export function candidates(catalog, moves) {
  return Object.keys(catalog).filter((id) => compatible(catalog, [...moves, id]));
}

export function exportChain(name, catalog, moves) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 100 || !moves.length || !compatible(catalog, moves)) {
    throw new Error('Give a valid, connected chain a name.');
  }
  return {
    name: trimmed,
    moves: moves.map((id) => ({ id, version: catalog[id].version })),
    positions: [catalog[moves[0]].start, ...moves.map((id) => catalog[id].end)],
  };
}

// Validate the deliberately small JSON Schema subset used by chain-schema.json.
// Structural validation is separate from catalog and adjacency checks.
export function validates(schema, value) {
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
    if (schema.required?.some((key) => !Object.hasOwn(value, key))) return false;
    return Object.entries(value).every(([key, item]) =>
      Object.hasOwn(schema.properties, key)
        ? validates(schema.properties[key], item)
        : schema.additionalProperties !== false
    );
  }
  if (schema.type === 'array') {
    return (
      Array.isArray(value) &&
      value.length >= (schema.minItems ?? 0) &&
      value.every((item) => validates(schema.items, item))
    );
  }
  if (schema.type === 'string') {
    return (
      typeof value === 'string' &&
      value.length >= (schema.minLength ?? 0) &&
      value.length <= (schema.maxLength ?? Infinity) &&
      (!schema.pattern || new RegExp(schema.pattern).test(value))
    );
  }
  if (schema.type === 'integer') {
    return Number.isInteger(value) && value >= schema.minimum;
  }
  return Boolean(schema.enum);
}

export function validExport(schema, catalog, value) {
  if (!validates(schema, value)) return false;
  const ids = value.moves.map(({ id }) => id);
  if (!compatible(catalog, ids) || value.positions.length !== ids.length + 1) return false;
  return value.moves.every(
    ({ id, version }, i) =>
      catalog[id].version === version &&
      matches(value.positions[i], catalog[id].start) &&
      matches(value.positions[i + 1], catalog[id].end)
  );
}
