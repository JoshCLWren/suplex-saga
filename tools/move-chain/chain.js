const index = (catalog) => new Map(catalog.pieces.map((piece) => [piece.id, piece]));

export function leaving(catalog, position) {
  return catalog.pieces.filter((piece) => piece.from === position);
}

export function startPositions(catalog) {
  return Object.keys(catalog.positions).filter((id) => leaving(catalog, id).length);
}

export function endPosition(catalog, chain) {
  if (!chain.length) return null;
  return index(catalog).get(chain.at(-1))?.to ?? null;
}

export function compatible(catalog, chain) {
  const byId = index(catalog);
  return chain.every((id, i) => {
    const piece = byId.get(id);
    return piece && (!i || byId.get(chain[i - 1]).to === piece.from);
  });
}

export function candidates(catalog, chain) {
  const position = endPosition(catalog, chain);
  return position ? leaving(catalog, position).map((piece) => piece.id) : [];
}

export function departureCounts(catalog) {
  const counts = Object.fromEntries(Object.keys(catalog.positions).map((id) => [id, 0]));
  for (const piece of catalog.pieces) counts[piece.from] = (counts[piece.from] ?? 0) + 1;
  return counts;
}

export function exportChain(name, catalog, chain) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 100 || !chain.length || !compatible(catalog, chain)) {
    throw new Error('Give a valid, connected chain a name.');
  }
  const byId = index(catalog);
  const pieces = chain.map((id) => {
    const piece = byId.get(id);
    const move = catalog.moves[piece.move];
    return { piece: id, move: piece.move, version: move.version, frames: [...piece.frames] };
  });
  return {
    name: trimmed,
    pieces,
    positions: [byId.get(chain[0]).from, ...pieces.map((_, i) => byId.get(chain[i]).to)],
  };
}

// Validate the deliberately small JSON Schema subset used by chain-schema.json.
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
      value.length <= (schema.maxItems ?? Infinity) &&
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
  const byId = index(catalog);
  if (value.pieces.length !== value.positions.length - 1) return false;
  return value.pieces.every((item, i) => {
    const piece = byId.get(item.piece);
    if (!piece || piece.move !== item.move) return false;
    const move = catalog.moves[item.move];
    return (
      move &&
      move.version === item.version &&
      piece.from === value.positions[i] &&
      piece.to === value.positions[i + 1] &&
      piece.frames[0] === item.frames[0] &&
      piece.frames[1] === item.frames[1]
    );
  });
}
