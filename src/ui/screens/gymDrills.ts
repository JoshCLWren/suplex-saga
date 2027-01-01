import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import {
  abandonGymDrill,
  advanceDrill,
  canRunGymDrill,
  conditioningStamina,
  DRILL_LATE_MS,
  DRILL_REBOUNDS,
  drillLegTime,
  drillReward,
  newDrillRun,
  reserveGymDrill,
  tapDrill,
} from '../../systems/gymDrills';
import { sourceQualityModel } from '../../data/sourceQualityModels';
import { DOLL_FRAME_H, DOLL_FRAME_W, dollFrameOrigin, runFrame } from '../../systems/paperDoll';

function loadSheet(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(Error('The training model could not load.'));
    image.src = src;
  });
}

export function renderGymDrills(host: HTMLElement, refresh: () => void): void {
  host.replaceChildren();
  const id = gameState.data.rosterIds[0];
  const available = () =>
    gameState.screen === 'playing' && canRunGymDrill(gameState.data, id) && !gameState.isWrestlerJailed(id);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn-retro gold hud-btn-sm';
  button.dataset.gymDrill = 'true';
  button.textContent = 'Run Conditioning Drill';
  button.disabled = !available();
  const note = document.createElement('p');
  note.textContent = button.disabled
    ? 'Drill used. Complete a match to train again.' +
      (conditioningStamina(gameState.data, id)
        ? ` +${conditioningStamina(gameState.data, id)} stamina next match.`
        : '')
    : 'Time six rope rebounds. Earn XP and next-match stamina; one attempt between matches.';
  button.onclick = async () => {
    if (button.disabled || !available()) return;
    button.disabled = true;
    note.textContent = 'Loading training wrestler…';
    const data = gameState.data;
    const model = sourceQualityModel(data.hero?.appearance.model ?? '');
    if (!model) {
      note.textContent = 'This wrestler has no training sheet.';
      return;
    }
    try {
      const sheet = await loadSheet(model.gymSheet);
      if (!host.isConnected || data !== gameState.data || !available()) return;
      if (!reserveGymDrill(data, id)) return;
      await gameState.saveNow();
      if (!host.isConnected || data !== gameState.data || gameState.screen !== 'playing') {
        abandonGymDrill(data);
        return;
      }
      startDrill(host, sheet, id, refresh);
    } catch {
      abandonGymDrill(data);
      note.textContent =
        'Could not start training. Check the model or save and try again if the drill is still available.';
      button.disabled = !available();
    }
  };
  host.append(button, note);
}

function startDrill(host: HTMLElement, sheet: HTMLImageElement, id: string, refresh: () => void) {
  const data = gameState.data;
  host.innerHTML = `
    <div class="conditioning-board">
      <p>TAP at the rope. One input per rebound.</p>
      <canvas width="420" height="170" data-drill-canvas aria-label="Wrestler running between ropes"></canvas>
      <p role="status" data-drill-status>Rebound 1 / ${DRILL_REBOUNDS}</p>
      <progress max="100" value="0" aria-label="Time to rope"></progress>
      <button type="button" class="btn-retro primary" data-drill-tap>REBOUND</button>
      <div class="conditioning-actions">
        <button type="button" class="btn-retro" data-drill-pause>PAUSE</button>
        <button type="button" class="btn-retro" data-drill-exit>END DRILL</button>
      </div>
      <p>Pause whenever needed. Leaving or reloading uses this drill without a reward.</p>
    </div>`;
  const canvas = host.querySelector<HTMLCanvasElement>('canvas')!;
  const ctx = canvas.getContext('2d');
  const tap = host.querySelector<HTMLButtonElement>('[data-drill-tap]')!;
  const pause = host.querySelector<HTMLButtonElement>('[data-drill-pause]')!;
  const exit = host.querySelector<HTMLButtonElement>('[data-drill-exit]')!;
  const status = host.querySelector<HTMLElement>('[data-drill-status]')!;
  const progress = host.querySelector<HTMLProgressElement>('progress')!;
  if (!ctx) {
    abandonGymDrill(data);
    refresh();
    return;
  }
  let run = newDrillRun();
  let last: number | undefined;
  let paused = false;
  let stopped = false;
  let raf = 0;
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', resetClock);
  }
  const resetClock = () => (last = undefined);
  document.addEventListener('visibilitychange', resetClock);
  exit.onclick = () => {
    stop();
    abandonGymDrill(data);
    refresh();
  };
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? 'RESUME' : 'PAUSE';
    tap.disabled = paused || Boolean(run.attempt);
  };
  tap.addEventListener('keydown', (event) => {
    if (event.repeat) event.preventDefault();
  });
  tap.onclick = () => {
    if (stopped || paused || document.hidden) return;
    run = tapDrill(run);
    tap.disabled = Boolean(run.attempt);
  };
  function draw() {
    if (!ctx) return;
    const leg = run.grades.length;
    const duration = drillLegTime(leg);
    const share = Math.min(1, run.elapsed / duration);
    const ready = Math.abs(run.elapsed - duration) <= DRILL_LATE_MS && !run.attempt;
    const right = leg % 2 === 0;
    const x = right ? 50 + share * 320 : 370 - share * 320;
    ctx.fillStyle = '#1b2943';
    ctx.fillRect(0, 0, 420, 170);
    ctx.fillStyle = '#8d9cae';
    ctx.fillRect(15, 130, 390, 32);
    for (const y of [28, 51, 77]) {
      ctx.strokeStyle = '#748ebd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(396, y);
      ctx.stroke();
    }
    for (const edge of [26, 394]) {
      ctx.fillStyle = ready && ((right && edge > 200) || (!right && edge < 200)) ? '#ffdb60' : '#e65b69';
      ctx.fillRect(edge - 4, 15, 8, 130);
    }
    const frame = runFrame(run.elapsed / 95);
    const [sx, sy] = dollFrameOrigin(frame);
    ctx.save();
    ctx.translate(x, 19);
    if (!right) ctx.scale(-1, 1);
    ctx.drawImage(sheet, sx, sy, DOLL_FRAME_W, DOLL_FRAME_H, -80, 0, 160, 140);
    ctx.restore();
    progress.value = share * 100;
    tap.classList.toggle('gold', ready);
    tap.textContent = ready ? 'TAP NOW!' : 'REBOUND';
    status.textContent = `Rebound ${leg + 1}/${DRILL_REBOUNDS} • ${paused ? 'Paused' : (run.attempt ?? (ready ? 'NOW!' : 'Run to the rope'))}`;
  }
  function finish() {
    stop();
    const reward = drillReward(run.grades);
    if (!reward) return;
    const seconds = run.grades.reduce((sum, _grade, leg) => sum + drillLegTime(leg) + DRILL_LATE_MS, 0) / 1000;
    const result = gameState.applyRingDrillsResult(id, run.grades);
    sound.playSfx('sfx_train');
    host.innerHTML = `
      <p role="status" data-drill-result>Drill complete • ${reward.score}/${DRILL_REBOUNDS * 2} timing points • ${seconds.toFixed(1)}s active drill</p>
      <p>${reward.perfects} perfect · ${reward.goods} good · ${reward.misses} missed</p>
      <p data-drill-reward></p>
      <p>Training earns progression, not money. Complete a match to train again.</p>
      <button type="button" class="btn-retro primary" data-drill-done>BACK TO GYM</button>`;
    host.querySelector<HTMLElement>('[data-drill-reward]')!.textContent = result.statText;
    host.querySelector<HTMLButtonElement>('[data-drill-done]')!.onclick = refresh;
    host.scrollIntoView({ block: 'center' });
  }
  function tick(now: number) {
    if (stopped) return;
    if (!host.isConnected || data !== gameState.data || gameState.screen !== 'playing') {
      stop();
      abandonGymDrill(data);
      return;
    }
    const delta = last === undefined ? 0 : Math.min(100, now - last);
    last = now;
    if (!paused && !document.hidden) {
      const before = run.grades.length;
      run = advanceDrill(run, delta);
      if (run.grades.length > before) tap.disabled = false;
      if (run.grades.length === DRILL_REBOUNDS) return finish();
    }
    draw();
    raf = requestAnimationFrame(tick);
  }
  host.scrollIntoView({ block: 'center' });
  raf = requestAnimationFrame(tick);
}
