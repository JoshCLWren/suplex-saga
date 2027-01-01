import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const port = 8127;
const base = `http://127.0.0.1:${port}`;
const framesPerMove = 20;
const outDir = path.join(process.cwd(), 'docs/evidence/move-review-gifs');
const framesRoot = '/tmp/opencode/review-frames';
const repoRoot = process.cwd();
const backupDir = '/tmp/opencode/move-backups';
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(framesRoot, { recursive: true });
fs.mkdirSync(backupDir, { recursive: true });

const prMapPath = process.env.PR_MAP || '/tmp/opencode/pr-map.json';
const prMap = fs.existsSync(prMapPath) ? JSON.parse(fs.readFileSync(prMapPath, 'utf8')) : {};
const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));

let done = 0,
  skipped = 0,
  failed = 0;

const argMoves = process.argv.slice(2);
const entries = argMoves.length
  ? argMoves.map((m) => [m, prMap[m] || { pr: '?', branch: null, file: 'moves/' + m + '.json' }])
  : Object.entries(prMap);
for (const [moveId, info] of entries) {
  const allExist = ['hit', 'miss', 'blocked'].every((o) => fs.existsSync(path.join(outDir, `${moveId}_${o}.gif`)));
  if (allExist) {
    skipped++;
    continue;
  }

  const movePath = path.join(repoRoot, 'moves', moveId + '.json');
  const backupPath = path.join(backupDir, moveId + '.json');
  const swapped = !!info.branch;
  if (swapped) fs.copyFileSync(movePath, backupPath);

  try {
    // fetch PR-head version
    let decoded;
    if (info.branch) {
      const content = execFileSync(
        'gh',
        ['api', `repos/JoshCLWren/suplex-saga/contents/moves/${moveId}.json?ref=${info.branch}`, '--jq', '.content'],
        { encoding: 'utf8' }
      ).trim();
      decoded = Buffer.from(content, 'base64').toString('utf8');
    } else {
      decoded = fs.readFileSync(path.join(repoRoot, 'moves', moveId + '.json'), 'utf8');
    }
    const parsed = JSON.parse(decoded);
    if (!parsed.results || parsed.results.length === 0) {
      console.log(moveId, 'PR version has no results, skip');
      failed++;
      continue;
    }
    if (swapped) fs.writeFileSync(movePath, decoded);

    await page.goto(`${base}/file-editor`);
    await page.waitForTimeout(1200);
    await page.selectOption('#move', moveId);
    await page.waitForTimeout(1200);
    const outcomes = await page.locator('#outcome option').allTextContents();
    console.log(moveId, '(PR #' + info.pr + ') outcomes:', outcomes);
    if (!outcomes.length) {
      failed++;
      continue;
    }

    for (const outcome of outcomes) {
      const gifName = `${moveId}_${outcome}.gif`;
      const gifPath = path.join(outDir, gifName);
      if (fs.existsSync(gifPath)) {
        console.log('  ', outcome, 'exists, skip');
        continue;
      }
      await page.selectOption('#outcome', outcome);
      await page.waitForTimeout(600);
      const maxStr = await page.locator('#timeline').getAttribute('max');
      const duration = Number(maxStr) || 1;
      const dir = path.join(framesRoot, `${moveId}_${outcome}`);
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      for (let i = 0; i < framesPerMove; i++) {
        const t = framesPerMove === 1 ? 0 : (i / (framesPerMove - 1)) * duration;
        await page.evaluate((v) => {
          const el = document.querySelector('#timeline');
          el.value = String(v);
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }, t);
        await page.waitForTimeout(160);
        await page.screenshot({ path: path.join(dir, `frame_${String(i).padStart(3, '0')}.png`) });
      }
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-framerate',
          '12',
          '-i',
          path.join(dir, 'frame_%03d.png'),
          '-vf',
          'scale=640:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
          '-loop',
          '0',
          gifPath,
        ],
        { stdio: 'ignore' }
      );
      console.log('   wrote', gifName);
    }
    done++;
  } catch (e) {
    console.error(moveId, 'FAILED:', e.message?.slice(0, 200));
    failed++;
  } finally {
    if (swapped && fs.existsSync(backupPath)) {
      fs.copyFileSync(backupPath, movePath);
    }
  }
}

await browser.close();

// regenerate index.html listing all GIFs
const allMoves = [
  ...new Set(
    fs
      .readdirSync(outDir)
      .map((f) => f.match(/^([a-z][a-z0-9_]*)_(hit|miss|blocked)\.gif$/))
      .filter(Boolean)
      .map((m) => m[1])
  ),
].sort();

function outcomesFor(m) {
  return ['hit', 'miss', 'blocked'].filter((o) => fs.existsSync(path.join(outDir, `${m}_${o}.gif`)));
}

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Move review (${allMoves.length} moves)</title>
<style>
body { font-family: system-ui, sans-serif; background: #111; color: #eee; margin: 0; padding: 24px; }
h1 { margin-top: 0; }
.toolbar { position: sticky; top: 0; background: #111; padding: 12px 0; border-bottom: 1px solid #333; margin-bottom: 16px; z-index: 10; }
.move { border: 1px solid #333; border-radius: 12px; padding: 16px; margin-bottom: 32px; background: #1a1a1a; }
.move h2 { margin-top: 0; }
.outcomes { display: flex; gap: 16px; flex-wrap: wrap; }
.outcome { flex: 1 1 300px; }
.outcome img { width: 100%; border-radius: 8px; background: #000; }
label { display: block; margin: 8px 0 4px; }
textarea { width: 100%; min-height: 70px; background: #0d0d0d; color: #eee; border: 1px solid #444; border-radius: 6px; padding: 8px; }
.btns { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
button { padding: 8px 14px; border: 0; border-radius: 6px; cursor: pointer; font-weight: 600; }
.approve { background: #2e7d32; color: #fff; }
.reject { background: #c62828; color: #fff; }
.needs { background: #ef6c00; color: #fff; }
#export { background: #1976d2; color: #fff; padding: 10px 16px; border-radius: 8px; font-size: 14px; }
.verdict { margin-top: 6px; font-weight: 600; }
.filter { padding: 8px; border-radius: 6px; border: 1px solid #444; background: #0d0d0d; color: #eee; }
</style>
</head>
<body>
<h1>Move review — ${allMoves.length} moves</h1>
<div class="toolbar">
  <input class="filter" id="filter" placeholder="Filter moves..." />
  <button id="export">Export review</button>
  <span id="counts"></span>
</div>
${allMoves
  .map(
    (m) => `
<div class="move" data-move="${m}">
  <h2>${m}</h2>
  <div class="outcomes">
    ${outcomesFor(m)
      .map(
        (o) => `
    <div class="outcome">
      <h3>${o}</h3>
      <img src="${m}_${o}.gif" alt="${m} ${o}" loading="lazy" />
    </div>`
      )
      .join('')}
  </div>
  <label>Notes</label>
  <textarea data-move="${m}" placeholder="What looks right / wrong..."></textarea>
  <div class="btns">
    <button class="approve" data-move="${m}" data-verdict="approve">Approve</button>
    <button class="reject" data-move="${m}" data-verdict="reject">Reject</button>
    <button class="needs" data-move="${m}" data-verdict="needs-work">Needs work</button>
  </div>
  <div class="verdict" data-move="${m}"></div>
</div>`
  )
  .join('')}
<script>
const state = JSON.parse(localStorage.getItem('moveReview') || '{}');
for (const ta of document.querySelectorAll('textarea')) {
  if (state[ta.dataset.move]?.notes) ta.value = state[ta.dataset.move].notes;
}
for (const v of document.querySelectorAll('.verdict')) {
  const s = state[v.dataset.move]?.verdict;
  if (s) v.textContent = 'Verdict: ' + s;
}
function save() {
  for (const ta of document.querySelectorAll('textarea')) {
    state[ta.dataset.move] = state[ta.dataset.move] || {};
    state[ta.dataset.move].notes = ta.value;
  }
  localStorage.setItem('moveReview', JSON.stringify(state));
}
document.querySelectorAll('textarea').forEach(t => t.addEventListener('input', save));
document.querySelectorAll('.btns button').forEach(b => b.addEventListener('click', () => {
  const m = b.dataset.move;
  state[m] = state[m] || {};
  state[m].verdict = b.dataset.verdict;
  save();
  document.querySelector('.verdict[data-move="'+m+'"]').textContent = 'Verdict: ' + b.dataset.verdict;
}));
document.getElementById('export').addEventListener('click', () => {
  save();
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'move-review.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
const filter = document.getElementById('filter');
filter.addEventListener('input', () => {
  const q = filter.value.toLowerCase();
  document.querySelectorAll('.move').forEach(m => {
    m.style.display = m.dataset.move.includes(q) ? '' : 'none';
  });
});
function updateCounts() {
  const v = Object.values(state);
  document.getElementById('counts').textContent = ' | approved: ' + v.filter(x=>x.verdict==='approve').length +
    ' rejected: ' + v.filter(x=>x.verdict==='reject').length +
    ' needs-work: ' + v.filter(x=>x.verdict==='needs-work').length;
}
updateCounts();
setInterval(updateCounts, 2000);
</script>
</body>
</html>`;
fs.writeFileSync(path.join(outDir, 'index.html'), html);
console.log('Done. Captured:', done, 'skipped:', skipped, 'failed:', failed);
console.log('Total moves on page:', allMoves.length);
