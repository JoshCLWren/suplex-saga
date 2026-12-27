// Finds match figures written straight into bout code, where tuning.ts should name them.
// Positions, timings and bounds of 0 or 1 are not match figures.

/** A literal other than a bare 0 or 1. */
const NUM = '(?<![\\w.$])(?!(?:0|1)(?![\\d.]))\\d+(?:\\.\\d+)?';
const STAT =
  '(?:\\.(?:sta|maxSta|hp|maxHp|momentum|def|strike|grapple|crowdHype|cash|recoil|wantedLevel)|\\bdmg|\\bpower)\\b';
const OP = '(?:\\*=|\\+=|-=|[-+*/]|[<>]=?|===|!==)';

const RULES = [
  // target.maxHp * 0.06, Math.round(dmg * 0.18), dmg *= 1.2
  `${STAT}\\)* ?${OP} ?\\(*${NUM}`,
  // 4 + power * 7
  `${NUM} ?(?:[-+*/]|[<>]=?) ?\\(*(?:[\\w$]+\\.)*(?:${STAT}|(?:dmg|power)\\b)`,
  // floors and caps on a stat or a chance: Math.max(8, Math.round(target.maxHp * share))
  `Math\\.(?:max|min)\\( ?${NUM}, [^;]*?(?:${STAT}|Chance\\()`,
  // chances
  'Math\\.random\\(\\) ?[<>]=? ?\\.?\\d',
  // gains: gainMomentum(target, 10), addCrowdHype(bout, 8)
  `(?:gainMomentum|addCrowdHype)\\([^;]*?, ?(?:Math\\.round\\()?${NUM}`,
  // how often a man talks
  `mouthOff\\([^;]*?${NUM}\\)`,
  // a move's own power, a chance, a bonus or cash, picked in place
  `\\b(?:power|cash|bonus|chance|odds)(?:: ?number)? ?(?::|=|\\+=) ?(?:[^;,{}]*\\? ?)?${NUM}`,
  // damage variance
  `softenHit\\([^;]*?${NUM} ?\\+ ?Math\\.random`,
].map((source) => new RegExp(source, 'g'));

/** Drops comments and string text, keeps what is inside `${}`, and joins lines so split sums still match. */
function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''")
    .replace(/`(?:\\.|[^`\\])*`/g, (text) => `'' ${(text.match(/\$\{[^}]*\}/g) ?? []).join(' ; ')} ''`)
    .replace(/\s+/g, ' ');
}

export function inlineFigures(source: string): string[] {
  const code = codeOnly(source);
  return RULES.flatMap((rule) => [...code.matchAll(rule)].map((hit) => hit[0]));
}
