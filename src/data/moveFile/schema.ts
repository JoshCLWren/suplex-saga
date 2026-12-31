/**
 * A tiny schema language. One definition gives the TypeScript type (Infer), the checker (problemsIn) and the
 * JSON Schema (toJsonSchema), so the three cannot drift apart.
 */

export type Spec = { description: string } & (
  | { kind: 'number'; min?: number; max?: number }
  | { kind: 'string'; pattern?: string }
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'list'; of: Spec }
  | { kind: 'tuple'; items: readonly Spec[] }
  | { kind: 'object'; fields: Readonly<Record<string, Spec>> }
  | { kind: 'union'; variants: readonly Spec[] }
  | { kind: 'nullable'; of: Spec }
  | { kind: 'optional'; of: Spec }
);

/** `type` is never set: it only carries T for Infer. */
export interface Schema<T> {
  readonly spec: Spec;
  readonly type?: T;
}
export type Infer<S> = S extends Schema<infer T> ? T : never;

export const number = (description: string, range: { min?: number; max?: number } = {}): Schema<number> => ({
  spec: { kind: 'number', description, ...range },
});
export const text = (description: string, pattern?: string): Schema<string> => ({
  spec: { kind: 'string', description, ...(pattern !== undefined && { pattern }) },
});
export const oneOf = <const V extends readonly string[]>(description: string, values: V): Schema<V[number]> => ({
  spec: { kind: 'enum', description, values },
});
export const list = <T>(description: string, of: Schema<T>): Schema<T[]> => ({
  spec: { kind: 'list', description, of: of.spec },
});
/** Fixed-length positional data, preserving the inferred tuple rather than an unbounded array. */
export const tuple = <const T extends readonly Schema<unknown>[]>(
  description: string,
  items: T
): Schema<{ [K in keyof T]: Infer<T[K]> }> => ({
  spec: { kind: 'tuple', description, items: items.map((item) => item.spec) },
});
type ObjectFields<F extends Record<string, Schema<unknown>>> = {
  [K in keyof F as undefined extends Infer<F[K]> ? never : K]: Infer<F[K]>;
} & {
  [K in keyof F as undefined extends Infer<F[K]> ? K : never]?: Exclude<Infer<F[K]>, undefined>;
};
export const object = <F extends Record<string, Schema<unknown>>>(
  description: string,
  fields: F
): Schema<ObjectFields<F>> => ({
  spec: {
    kind: 'object',
    description,
    fields: Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.spec])),
  },
});
/** Typed shallow replacement fields: a nested value is supplied whole, never recursively merged. */
export const partialObject = <F extends Record<string, Schema<unknown>>>(
  description: string,
  fields: F
): Schema<Partial<{ [K in keyof F]: Infer<F[K]> }>> => ({
  spec: {
    kind: 'object',
    description,
    fields: Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, optional(field).spec])),
  },
});
/** Objects told apart by their `kind` field. */
export const union = <V extends readonly Schema<{ kind: string }>[]>(
  description: string,
  variants: V
): Schema<Infer<V[number]>> => ({
  spec: { kind: 'union', description, variants: variants.map((v) => v.spec) },
});
export const nullable = <T>(of: Schema<T>): Schema<T | null> => ({
  spec: { kind: 'nullable', description: of.spec.description, of: of.spec },
});

/** Optional object fields are omitted from both the generated required list and the inferred object type. */
export const optional = <T>(of: Schema<T>): Schema<T | undefined> => ({
  spec: { kind: 'optional', description: of.spec.description, of: of.spec },
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const shown = (value: unknown): string => JSON.stringify(value) ?? 'nothing';

/** The `kind` values an object spec accepts. */
function kindsOf(spec: Spec): readonly string[] {
  const kind = spec.kind === 'object' ? spec.fields.kind : undefined;
  return kind?.kind === 'enum' ? kind.values : [];
}

/** Every way `value` breaks `spec`, in words, each starting with where it is. */
export function problemsIn(spec: Spec, value: unknown, at = 'move'): string[] {
  const wrong = (want: string) => [`${at}: expected ${want}, got ${shown(value)}. ${spec.description}`];
  switch (spec.kind) {
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return wrong('a number');
      if (spec.min !== undefined && value < spec.min) return wrong(`at least ${spec.min}`);
      return spec.max !== undefined && value > spec.max ? wrong(`at most ${spec.max}`) : [];
    }
    case 'string': {
      if (typeof value !== 'string' || !value) return wrong('text');
      return spec.pattern && !new RegExp(spec.pattern).test(value) ? wrong(`text like ${spec.pattern}`) : [];
    }
    case 'enum':
      return typeof value === 'string' && spec.values.includes(value) ? [] : wrong(`one of ${spec.values.join(', ')}`);
    case 'list':
      if (!Array.isArray(value)) return wrong('a list');
      return value.flatMap((item: unknown, i) => {
        const id = isRecord(item) && typeof item.id === 'string' ? item.id : i;
        return problemsIn(spec.of, item, `${at}[${id}]`);
      });
    case 'tuple':
      if (!Array.isArray(value) || value.length !== spec.items.length)
        return wrong(`a list of exactly ${spec.items.length} items`);
      return spec.items.flatMap((item, i) => problemsIn(item, value[i], `${at}[${i}]`));
    case 'object': {
      if (!isRecord(value)) return wrong('an object');
      const unknown = Object.keys(value).filter((key) => !Object.hasOwn(spec.fields, key));
      return [
        ...unknown.map((key) => `${at}.${key}: unknown field. Allowed: ${Object.keys(spec.fields).join(', ')}.`),
        ...Object.entries(spec.fields).flatMap(([key, field]) => problemsIn(field, value[key], `${at}.${key}`)),
      ];
    }
    case 'union': {
      const kind = isRecord(value) ? value.kind : undefined;
      const match = spec.variants.find((v) => typeof kind === 'string' && kindsOf(v).includes(kind));
      return match
        ? problemsIn(match, value, at)
        : wrong(`"kind" to be one of ${spec.variants.flatMap(kindsOf).join(', ')}`);
    }
    case 'nullable':
      return value === null ? [] : problemsIn(spec.of, value, at);
    case 'optional':
      return value === undefined ? [] : problemsIn(spec.of, value, at);
  }
}

export function matches<T>(schema: Schema<T>, value: unknown): value is T {
  return problemsIn(schema.spec, value).length === 0;
}

export function toJsonSchema(spec: Spec): object {
  const { description } = spec;
  switch (spec.kind) {
    case 'number':
      return { type: 'number', description, minimum: spec.min, maximum: spec.max };
    case 'string':
      return { type: 'string', description, minLength: 1, pattern: spec.pattern };
    case 'enum':
      return { type: 'string', description, enum: spec.values };
    case 'list':
      return { type: 'array', description, items: toJsonSchema(spec.of) };
    case 'tuple':
      return {
        type: 'array',
        description,
        prefixItems: spec.items.map(toJsonSchema),
        items: false,
        minItems: spec.items.length,
        maxItems: spec.items.length,
      };
    case 'object':
      return {
        type: 'object',
        description,
        additionalProperties: false,
        required: Object.entries(spec.fields)
          .filter(([, field]) => field.kind !== 'optional')
          .map(([key]) => key),
        properties: Object.fromEntries(Object.entries(spec.fields).map(([k, f]) => [k, toJsonSchema(f)])),
      };
    case 'union':
      return { description, oneOf: spec.variants.map(toJsonSchema) };
    case 'nullable':
      return { description, anyOf: [toJsonSchema(spec.of), { type: 'null' }] };
    case 'optional':
      return toJsonSchema(spec.of);
  }
}
