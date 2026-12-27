// The squat rack rhythm game: three lanes of falling notes.
import { WRESTLER_TEMPLATES } from '../../data/roster';
import { sound } from '../../systems/audio';
import { gameState } from '../../systems/gameState';
import { RhythmNote } from './shared';
import type { UIManager } from '../UIManager';

/** All this screen may touch of the UI manager. */
export type SquatRackUI = Pick<
  UIManager,
  | 'getDojoScene'
  | 'renderOverworldHUD'
  | 'squatActive'
  | 'squatElapsed'
  | 'squatFeedback'
  | 'squatHits'
  | 'squatMisses'
  | 'squatNotes'
  | 'squatPerfects'
  | 'squatRaf'
  | 'squatWindowMult'
  | 'stopAllMinigames'
  | 'trainResultBad'
  | 'trainResultText'
  | 'trainWrestlerId'
>;

export function startSquatRackMinigame(ui: SquatRackUI): void {
  const w = gameState.getWrestler(ui.trainWrestlerId) ?? gameState.getLeadWrestler();
  const spot = gameState.getSpotterBonus(w.id, 'squat_rack');
  ui.squatActive = true;
  ui.squatElapsed = 0;
  ui.squatHits = 0;
  ui.squatPerfects = 0;
  ui.squatMisses = 0;
  ui.squatWindowMult = spot.rhythmWindowMult;
  ui.squatFeedback = 'Time each phase of the squat rep! A=Descend, S=Drive, D=Lockout';
  ui.trainResultText = '';

  // Build 4 full squat reps = 12 rhythm notes (0 -> 1 -> 2 pattern with varied tempo)
  const notes: RhythmNote[] = [];
  let t = 1.4;
  let id = 1;
  const step = Math.max(0.46, 0.66 - w.level * 0.03);
  for (let rep = 0; rep < 4; rep++) {
    notes.push({ id: id++, lane: 0, targetTime: t, judged: false });
    t += step;
    notes.push({ id: id++, lane: 1, targetTime: t, judged: false });
    t += step;
    notes.push({ id: id++, lane: 2, targetTime: t, judged: false });
    t += step + 0.35;
  }
  ui.squatNotes = notes;
  ui.renderOverworldHUD();

  let last = performance.now();
  const travelSec = 1.5; // time for a note to scroll from top to hit line

  const tick = (now: number) => {
    if (!ui.squatActive) return;
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    ui.squatElapsed += dt;

    const highwayEl = document.getElementById('rhythm-highway');
    const hitY = highwayEl ? Math.max(100, highwayEl.clientHeight - 50) : 176;

    const laneEls = [
      document.getElementById('rhythm-lane-0'),
      document.getElementById('rhythm-lane-1'),
      document.getElementById('rhythm-lane-2'),
    ];
    const laneColors = ['#ff7675', '#ffd447', '#74b9ff'];
    const missThreshold = 0.24 * ui.squatWindowMult;

    for (let l = 0; l < 3; l++) {
      if (laneEls[l]) laneEls[l]!.innerHTML = '';
    }

    for (const note of ui.squatNotes) {
      if (!note.judged && ui.squatElapsed - note.targetTime > missThreshold) {
        note.judged = true;
        note.result = 'miss';
        ui.squatMisses += 1;
        sound.playSfx('sfx_timing_miss');
        updateSquatHudCounters(ui, 'MISSED REP PHASE!');
        if (ui.squatMisses >= 4) {
          finishSquatRackMinigame(ui, true);
          return;
        }
      }
      if (note.judged) continue;

      const timeUntilHit = note.targetTime - ui.squatElapsed;
      if (timeUntilHit <= travelSec && timeUntilHit >= -0.25) {
        const progress = 1 - timeUntilHit / travelSec;
        const yPx = Math.round(progress * hitY);
        const el = document.createElement('div');
        el.className = 'rhythm-note';
        el.style.top = `${yPx}px`;
        el.style.background = laneColors[note.lane];
        laneEls[note.lane]?.appendChild(el);
      }
    }

    if (ui.squatNotes.every((n) => n.judged)) {
      finishSquatRackMinigame(ui, ui.squatMisses >= 4);
      return;
    }

    ui.squatRaf = requestAnimationFrame(tick);
  };
  ui.squatRaf = requestAnimationFrame(tick);
}

export function handleSquatLaneHit(ui: SquatRackUI, lane: 0 | 1 | 2): void {
  if (!ui.squatActive) return;
  const goodWin = 0.23 * ui.squatWindowMult;
  const perfWin = 0.11 * ui.squatWindowMult;

  let best: RhythmNote | null = null;
  let bestErr = Infinity;
  for (const n of ui.squatNotes) {
    if (n.judged || n.lane !== lane) continue;
    const err = Math.abs(n.targetTime - ui.squatElapsed);
    if (err < bestErr) {
      bestErr = err;
      best = n;
    }
  }

  if (best && bestErr <= goodWin) {
    best.judged = true;
    ui.squatHits += 1;
    if (bestErr <= perfWin) {
      best.result = 'perfect';
      ui.squatPerfects += 1;
      sound.playSfx('sfx_timing_perfect');
      updateSquatHudCounters(ui, 'PERFECT REP PHASE!!');
    } else {
      best.result = 'good';
      sound.playSfx('sfx_menu_confirm');
      updateSquatHudCounters(ui, 'GOOD LIFT!');
    }
  } else {
    ui.squatMisses += 1;
    sound.playSfx('sfx_timing_miss');
    updateSquatHudCounters(ui, 'BAD TIMING! BAR WOBBLED!');
    if (ui.squatMisses >= 4) {
      finishSquatRackMinigame(ui, true);
    }
  }
}

export function updateSquatHudCounters(ui: SquatRackUI, msg: string): void {
  const h = document.getElementById('sq-hits');
  const p = document.getElementById('sq-perf');
  const m = document.getElementById('sq-miss');
  const fb = document.getElementById('sq-feedback');
  if (h) h.textContent = String(ui.squatHits);
  if (p) p.textContent = String(ui.squatPerfects);
  if (m) m.textContent = `${ui.squatMisses} / 4`;
  if (fb) fb.textContent = msg;
}

export function finishSquatRackMinigame(ui: SquatRackUI, droppedBar: boolean): void {
  ui.stopAllMinigames();
  const res = gameState.applySquatRackResult(
    ui.trainWrestlerId,
    ui.squatHits,
    ui.squatNotes.length,
    ui.squatPerfects,
    droppedBar
  );
  const tpl = WRESTLER_TEMPLATES[ui.trainWrestlerId];
  sound.playSfx(droppedBar ? 'sfx_slam' : 'sfx_timing_perfect');
  if (!droppedBar) ui.getDojoScene()?.celebrateEffect();
  ui.trainResultBad = droppedBar;
  ui.trainResultText = droppedBar
    ? `DROPPED BAR ON NECK!! ${tpl?.name} suffered a ${res.statText}`
    : `SET COMPLETE (${ui.squatHits}/${ui.squatNotes.length} hits)!! ${tpl?.name}: ${res.statText} (+$${res.cashEarned})`;
  ui.renderOverworldHUD();
}
