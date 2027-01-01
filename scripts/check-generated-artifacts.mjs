// All builds are reproducible, and visual evidence media is disposable except explicit existing inputs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const retainedEvidence = JSON.parse(
  readFileSync(new URL('../docs/evidence/retained-media.json', import.meta.url), 'utf8')
);
const generatedDirectories =
  /^(?:dist|vercel-output|tools\/move-editor\/dist|tools\/playtest\/shots|tools\/blender\/out|docs\/evidence\/move-review-gifs)\//;
const evidenceBinary =
  /^docs\/evidence\/.*\.(?:avif|bin|blend|bmp|fbx|gif|glb|gz|jpg|jpeg|mov|mp4|pdf|png|tar|tif|tiff|webm|webp|zip|7z)$/i;

export function trackedGeneratedArtifacts(paths, retained = retainedEvidence) {
  const exceptions = new Set(retained);
  return paths.filter(
    (path) => generatedDirectories.test(path) || (evidenceBinary.test(path) && !exceptions.has(path))
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
  const unwanted = trackedGeneratedArtifacts(tracked);
  if (unwanted.length) {
    console.error(
      'Generated output is tracked. Build or render locally; attach media to the PR instead of committing it:\n' +
        unwanted.join('\n')
    );
    process.exitCode = 1;
  }
}
