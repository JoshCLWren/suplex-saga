/** The concise text a person reads. The JSON report is the record; this only restates it. */
import { CHECKS, type Finding, type Gate, type PreflightReport } from './preflightTypes';

const when = (f: Finding) =>
  f.seconds === undefined
    ? ''
    : f.lastSeconds !== undefined && f.lastSeconds !== f.seconds
      ? ` ${f.seconds}-${f.lastSeconds}s`
      : ` ${f.seconds}s`;
const line = (f: Finding) => {
  const who = f.actor ? `${f.actor}${f.model ? `(${f.model})` : ''}` : 'file';
  const num = f.measured === undefined ? '' : ` [${f.measured} vs ${f.limit} ${f.unit}]`;
  return `  ${f.severity.padEnd(7)} ${f.check.padEnd(9)} ${f.outcome}/${who}${f.frame ? ` @${f.frame}` : ''}${when(f)}${f.part ? ` ${f.part}` : ''}: ${f.reason}${num}${f.samples > 1 ? ` (x${f.samples})` : ''}`;
};

export function summary(report: PreflightReport, unknownLines = 3): string {
  const out: string[] = [];
  for (const r of report.reports) {
    const c = r.counts;
    out.push(
      `${r.status === 'fail' ? 'FAIL' : 'ok  '} ${r.move}: ${c.fail} fail, ${c.exempt} exempt, ${c.unknown} unknown, ${c.pass} pass`
    );
    for (const f of r.findings.filter((x) => x.verdict === 'fail')) out.push(line(f));
    for (const f of r.findings.filter((x) => x.verdict === 'exempt')) out.push(line(f));
    const unknown = r.findings.filter((x) => x.verdict === 'unknown');
    if (unknown.length) {
      const by = CHECKS.map((k) => [k, unknown.filter((u) => u.check === k).length] as const).filter(([, n]) => n);
      out.push(`  unknown coverage: ${by.map(([k, n]) => `${k} ${n}`).join(', ')}`);
      for (const f of unknown.slice(0, unknownLines)) out.push(line(f));
    }
  }
  const c = report.counts;
  out.push(
    `${report.reports.length} move(s): ${c.fail} fail, ${c.exempt} exempt, ${c.unknown} unknown, ${c.pass} pass. ` +
      `${report.status === 'fail' ? 'FAILURES FOUND' : 'No failures; unknown coverage is not a pass'}.${report.advisory ? ' Advisory only.' : ''}`
  );
  return out.join('\n');
}

/** The gate's verdict in words: what blocks, where, how deep. */
export function gateSummary(gate: Gate): string {
  const out = [
    `GATE ${gate.status === 'pass' ? 'PASS' : 'BLOCKED'}${gate.base ? ` (moves changed against ${gate.base})` : ''}`,
  ];
  if (!gate.moves.length) out.push('  no new or changed move files: nothing to gate');
  for (const m of gate.moves) {
    out.push(`${m.status === 'pass' ? 'pass ' : 'BLOCK'} ${m.file} as ${m.casting.attacker} on ${m.casting.defender}`);
    for (const b of [...m.blockers].sort((x, y) => (y.measured ?? 0) - (x.measured ?? 0)).slice(0, 12)) {
      const at = [
        b.outcome,
        b.actor,
        b.frame && `@${b.frame}`,
        b.worst && `worst @${b.worst.frame} ${b.worst.seconds}s`,
      ]
        .filter(Boolean)
        .join(' ');
      const n = b.measured === undefined ? '' : ` [${b.measured} vs ${b.limit} m]`;
      out.push(
        `  ${b.kind === 'failure' ? 'fail   ' : 'unknown'} ${b.check.padEnd(11)} ${at}${b.part ? ` ${b.part}` : ''}: ${b.reason}${n}`
      );
    }
    if (m.blockers.length > 12) out.push(`  ... ${m.blockers.length - 12} more blockers in the JSON`);
  }
  return out.join('\n');
}
