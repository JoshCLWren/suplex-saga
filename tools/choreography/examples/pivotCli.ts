/** Headless Three.js portability receipt; no browser, GLB, renderer or network. */
import process from 'node:process';
import { runStudioProof, type Variant } from './pivotProof';
const variants: readonly Variant[] = ['good', 'short-reach', 'slipping-grip', 'missing-anchor'];
const receipts = variants.map(runStudioProof);
const [good, short, slip, missing] = receipts;
console.log(JSON.stringify(receipts, null, 2));
if (
  !good.coverage.passed ||
  good.coverage.failed ||
  good.coverage.unknown ||
  !good.coverage.deterministic ||
  !short.coverage.failed ||
  !slip.coverage.failed ||
  missing.coverage.unknown !== missing.coverage.samples
)
  process.exitCode = 1;
