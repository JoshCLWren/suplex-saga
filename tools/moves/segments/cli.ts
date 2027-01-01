import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { completeMoves, verify } from './catalogue';
import { boundary, protectedKeys } from './contracts';
import { phases } from './phases';
import { sharedPrefixes } from './actorReuse';
import { glideCandidates } from './glideCandidates';
const [out] = process.argv.slice(2);
const corpus = completeMoves();
for (const m of corpus) {
  const { tree, libraries } = verify(m, corpus);
  const inventory = m.results.map((r) => ({
    result: r.id,
    glideCandidates: glideCandidates(r),
    segments: phases(m.id, r).map((g) => ({
      phase: g.name,
      keys: g.keys.map((k) => k.id),
      entry: boundary(r, g.keys[0].id),
      exit: boundary(r, g.keys[g.keys.length - 1].id),
      protected: protectedKeys(r, g.keys, m),
    })),
  }));
  if (out) {
    const dest = join(out, m.id);
    mkdirSync(dest, { recursive: true });
    for (const [name, data] of Object.entries({
      tree,
      inventory,
      actorPrefixes: sharedPrefixes(m),
      ...Object.fromEntries(libraries.map((lib, i) => ['library-' + i, lib])),
    })) {
      writeFileSync(join(dest, name + '.json'), JSON.stringify(data, null, 2) + '\n');
    }
  }
  console.log(
    m.status,
    m.id,
    inventory.map((i) => i.result + ':' + i.segments.map((s) => s.phase).join('/')).join(' ')
  );
}
console.log(corpus.length + ' complete moves compiled without changes.');
