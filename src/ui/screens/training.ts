// The heavy bag and ring drills.
import { ALL_WRESTLER_LIST, WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { renderSpotterSelectorHtml } from '../wrestlerInspector';
import { BAG_CANVAS, HeavyBagGame, type BagResult } from '../heavyBag';
import { bagTarget } from '../../systems/heavyBag';
import { startSquatRackMinigame, handleSquatLaneHit } from './squatRack';
import type { UIManager } from '../UIManager';
import type { SquatRackUI } from './squatRack';

/** All this screen may touch of the UI manager. */
export type TrainingUI = Pick<UIManager, 'bag' | 'lookOf' | 'modalPayload'> & SquatRackUI;

export function trainingHtml(ui: TrainingUI): string {
  const station = ui.modalPayload.station ?? 'heavy_bag';
  const w = gameState.getWrestler(ui.trainWrestlerId) ?? gameState.getLeadWrestler();
  const rosterOpts = gameState
    .getActiveRoster()
    .map((m) => {
      const tpl = WRESTLER_TEMPLATES[m.id] ?? ALL_WRESTLER_LIST[0];
      const sel = ui.trainWrestlerId === m.id ? 'selected' : '';
      return `<button class="btn-retro hud-btn-sm ${sel}" data-train-pick="${m.id}" ${ui.bag || ui.squatActive ? 'disabled' : ''}>${tpl.name} (LV ${m.level})${m.neckInjury ? ' ⚠' : ''}</button>`;
    })
    .join('');

  if (station === 'heavy_bag') {
    const result = ui.trainResultText
      ? `<div class="jrpg-card active-card" style="color:${ui.trainResultBad ? 'var(--crimson)' : 'var(--emerald)'};text-align:center;font-weight:700">${ui.trainResultText}</div>`
      : '';
    const body = ui.bag
      ? `
        <div class="bag-arena">
          <div class="bag-stats">
            <span>PUNCHES <strong id="bag-count"></strong></span>
            <span>BREATH</span>
            <div class="bar-track"><div id="bag-o2-bar" class="bar-fill o2-bar-fill"></div></div>
          </div>
          <canvas id="bag-canvas" width="${BAG_CANVAS.w * 2}" height="${BAG_CANVAS.h * 2}"></canvas>
          <div class="bag-buttons">
            <button id="btn-punch-left" class="btn-retro primary bag-punch-btn">LEFT</button>
            <button id="btn-punch-right" class="btn-retro primary bag-punch-btn">RIGHT</button>
          </div>
        </div>`
      : `
        ${result}
        <div class="card-meta">Punch with the hand that lights up, just as the bag swings back. Miss and you lose breath.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>
        ${renderSpotterSelectorHtml(w.id, 'heavy_bag')}
        <button id="btn-bag-start" class="btn-retro primary">START: ${bagTarget(w.level)} PUNCHES</button>`;
    return `
      <div class="modal-backdrop">
        <div class="jrpg-box modal-panel">
          <div class="modal-header">
            <h2 class="modal-title">HEAVY BAG</h2>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
          ${body}
        </div>
      </div>
    `;
  }

  if (station === 'squat_rack') {
    const spot = gameState.getSpotterBonus(w.id, 'squat_rack');
    const spotterLine =
      spot.spotters.length > 0
        ? spot.spotters.map((s) => `${s.name} (+${s.score})`).join(', ')
        : 'None yet — recruit stablemates to spot you!';

    return `
      <div class="modal-backdrop">
        <div class="jrpg-box modal-panel">
          <div class="modal-header">
            <h2 class="modal-title">SQUAT RACK — RHYTHM REP LIFTING</h2>
            <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
          </div>
          ${
            ui.squatActive
              ? ''
              : `<div class="card-meta">
            Time each phase of every squat rep as notes cross the GOLD hit line! Miss 4+ notes and you <strong>DROP THE BAR ON YOUR NECK</strong> (carries injury penalty into matches until cleared with a Physio Kit!).
          </div>
          ${renderSpotterSelectorHtml(w.id, 'squat_rack')}
          <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>`
          }

          ${
            ui.squatActive
              ? `
            <div style="display:flex;flex-direction:column;gap:8px;align-items:center">
              <div style="display:flex;justify-content:space-between;width:100%;max-width:380px;font-size:14px">
                <span style="color:var(--emerald)">HITS: <strong id="sq-hits">${ui.squatHits}</strong></span>
                <span style="color:var(--gold)">PERFECT: <strong id="sq-perf">${ui.squatPerfects}</strong></span>
                <span style="color:var(--crimson)">MISSES: <strong id="sq-miss">${ui.squatMisses} / 4</strong></span>
              </div>
              <div class="rhythm-highway" id="rhythm-highway">
                <div class="rhythm-lane" id="rhythm-lane-0"></div>
                <div class="rhythm-lane" id="rhythm-lane-1"></div>
                <div class="rhythm-lane" id="rhythm-lane-2"></div>
                <div class="rhythm-hit-line"></div>
              </div>
              <div id="sq-feedback" style="font-size:14px;color:var(--gold)">${ui.squatFeedback}</div>
              <div class="rhythm-pads">
                <button class="btn-retro rhythm-pad-btn" data-squat-lane="0" style="border-color:#ff7675"><span>A / ←</span><small>DESCEND</small></button>
                <button class="btn-retro rhythm-pad-btn" data-squat-lane="1" style="border-color:#ffd447"><span>S / ↓</span><small>DRIVE</small></button>
                <button class="btn-retro rhythm-pad-btn" data-squat-lane="2" style="border-color:#74b9ff"><span>D / →</span><small>LOCKOUT</small></button>
              </div>
            </div>
          `
              : `<button id="btn-squat-start" class="btn-retro primary">UNRACK BARBELL (START RHYTHM SET)</button>`
          }

          ${
            ui.trainResultText
              ? `<div class="jrpg-card active-card" style="color:${ui.trainResultBad ? 'var(--crimson)' : 'var(--emerald)'};text-align:center;font-weight:700">${ui.trainResultText}</div>`
              : ''
          }
        </div>
      </div>
    `;
  }

  // Ring Drills conditioning
  return `
    <div class="modal-backdrop">
      <div class="jrpg-box modal-panel">
        <div class="modal-header">
          <h2 class="modal-title">RING DRILLS — CONDITIONING</h2>
          <button id="btn-close-modal" class="btn-retro hud-btn-sm">CLOSE</button>
        </div>
        <div class="card-meta">Run ropes and bump drills to boost MAX STAMINA (+6) & MAX HP (+10) plus $16 sparring pay!</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${rosterOpts}</div>
        <button id="btn-ring-drill-go" class="btn-retro primary">RUN CONDITIONING DRILL</button>
        ${
          ui.trainResultText
            ? `<div class="jrpg-card active-card" style="color:var(--emerald);text-align:center;font-weight:700">${ui.trainResultText}</div>`
            : ''
        }
      </div>
    </div>
  `;
}

export function bindTraining(ui: TrainingUI): void {
  document.querySelectorAll<HTMLButtonElement>('[data-train-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ui.trainWrestlerId = btn.dataset.trainPick!;
      sound.playSfx('sfx_menu_move');
      ui.renderOverworldHUD();
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-select-spotter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.selectSpotter || null;
      gameState.setSelectedSpotter(sid);
      sound.playSfx('sfx_menu_move');
      ui.renderOverworldHUD();
    });
  });

  // Heavy Bag start & punch buttons (pointerdown for zero-latency mobile tapping)
  document.getElementById('btn-bag-start')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    startHeavyBagMinigame(ui);
  });

  document.getElementById('btn-punch-left')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ui.bag?.punch('left');
  });

  document.getElementById('btn-punch-right')?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ui.bag?.punch('right');
  });

  // Squat Rack start & lane pads (pointerdown for zero-latency mobile rhythm timing)
  document.getElementById('btn-squat-start')?.addEventListener('click', () => {
    sound.playSfx('sfx_bell');
    startSquatRackMinigame(ui);
  });

  document.querySelectorAll<HTMLButtonElement>('[data-squat-lane]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const lane = Number(btn.dataset.squatLane) as 0 | 1 | 2;
      handleSquatLaneHit(ui, lane);
    });
  });

  // Ring Drill
  document.getElementById('btn-ring-drill-go')?.addEventListener('click', () => {
    const res = gameState.applyRingDrillsResult(ui.trainWrestlerId);
    const tpl = WRESTLER_TEMPLATES[ui.trainWrestlerId];
    sound.playSfx('sfx_train');
    ui.getDojoScene()?.celebrateEffect();
    ui.trainResultText = `${tpl?.name}: ${res.statText} (+$${res.cashEarned})`;
    ui.trainResultBad = false;
    ui.renderOverworldHUD();
  });
}

export function startHeavyBagMinigame(ui: TrainingUI): void {
  const w = gameState.getWrestler(ui.trainWrestlerId) ?? gameState.getLeadWrestler();
  const spot = gameState.getSpotterBonus(w.id, 'heavy_bag');
  ui.trainWrestlerId = w.id;
  ui.trainResultText = '';
  ui.bag = new HeavyBagGame(
    w.level,
    { hasSpotter: Boolean(spot.spotterId), windowMult: spot.rhythmWindowMult, breathMult: spot.o2DrainMult },
    ui.lookOf(w.id),
    spot.spotterId ? ui.lookOf(spot.spotterId) : null,
    (r) => finishHeavyBagMinigame(ui, r)
  );
  ui.renderOverworldHUD();
}

export function finishHeavyBagMinigame(ui: TrainingUI, { landed, target, gassed }: BagResult): void {
  ui.stopAllMinigames();
  const res = gameState.applyHeavyBagResult(ui.trainWrestlerId, landed, target, gassed);
  sound.playSfx(res.passed ? 'sfx_timing_perfect' : 'sfx_timing_miss');
  if (res.passed) ui.getDojoScene()?.celebrateEffect();
  ui.trainResultBad = !res.passed;
  ui.trainResultText = `${res.passed ? 'Set finished!' : `Out of breath after ${landed} of ${target}.`} ${res.statText} (+$${res.cashEarned})`;
  ui.renderOverworldHUD();
}
