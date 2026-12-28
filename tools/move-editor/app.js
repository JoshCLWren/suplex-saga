// The Move editor page: opens a built 3D move, scrubs and poses it, makes a new move, saves a move file.
import { Stage } from './stage.js';
import { Handles } from './handles.js';
import { borrow, createDraft, dropKey, pairAt, putKey, retimeKey, setLength, sheetFromWorld } from './model.js';

const $ = (selector) => document.querySelector(selector);
const stage = new Stage($('#stage'));
const state = {
  moves: [],
  draft: createDraft('new_move'),
  frame: 0,
  playing: false,
  tool: 'joint',
  who: 'A',
  accumulator: 0,
  last: performance.now(),
};

let handles = null;

stage.onFrame = () => {
  const now = performance.now();
  const dt = Math.min(0.1, (now - state.last) / 1000);
  state.last = now;
  if (state.playing) {
    state.accumulator += dt * state.draft.fps;
    if (state.accumulator >= 1) {
      const step = Math.floor(state.accumulator);
      state.accumulator -= step;
      const next = (state.frame + step) % Math.max(1, state.draft.length + 1);
      setFrame(next);
    }
  }
  handles?.update();
};

function commit() {
  putKey(state.draft, state.frame, stage.readPair());
  if (state.draft.length < state.frame) state.draft.length = state.frame;
  stage.fitPose();
  syncPanels();
}

function setFrame(frame) {
  const length = Math.max(0, state.draft.length);
  state.frame = Math.max(0, Math.min(length, Math.round(frame)));
  const pair = pairAt(state.draft, state.frame);
  if (pair) stage.applyPair(pair);
  syncFrame();
}

function syncFrame() {
  $('#scrub').max = String(state.draft.length);
  $('#scrub').value = String(state.frame);
  $('#frame').textContent = `${state.frame} / ${state.draft.length}`;
  // Rebuilding the key lists on every playing frame swallows taps on phones.
  if (!state.playing) syncPanels();
}

function syncPlayButton() {
  $('#play').textContent = state.playing ? 'Pause' : 'Play';
  if (!state.playing && state.draft.keys) syncPanels();
}

function syncPanels() {
  const list = $('#keylist');
  list.innerHTML = '';
  for (const key of state.draft.keys) {
    const button = document.createElement('button');
    button.textContent = String(key.frame);
    button.className = key.frame === state.frame ? 'on' : '';
    button.addEventListener('click', () => {
      state.playing = false;
      syncPlayButton();
      setFrame(key.frame);
    });
    list.appendChild(button);
  }
  const timing = $('#timinglist');
  timing.innerHTML = '';
  for (const key of state.draft.keys) {
    const row = document.createElement('label');
    row.className = 'timing-row';
    row.innerHTML = `<span>key at frame</span>`;
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.value = String(key.frame);
    input.addEventListener('change', () => {
      const to = Math.max(0, Math.round(Number(input.value) || 0));
      const from = key.frame;
      retimeKey(state.draft, from, to);
      if (state.frame === from) state.frame = to;
      syncFrame();
      const pair = pairAt(state.draft, state.frame);
      if (pair) stage.applyPair(pair);
    });
    row.appendChild(input);
    timing.appendChild(row);
  }
  $('#length').value = String(state.draft.length);
}

async function openMove(id) {
  const meta = state.moves.find((move) => move.id === id);
  const frames = meta?.frames?.length ? meta.frames : [0];
  const keys = stage.sampleMove(id, frames);
  state.draft = {
    id,
    fps: 30,
    length: frames[frames.length - 1] ?? 30,
    keys,
  };
  state.playing = false;
  state.accumulator = 0;
  $('#save-name').value = id;
  syncPlayButton();
  setFrame(0);
}

function newMove() {
  const name = ($('#save-name').value || 'new_move').trim().replace(/[^a-z0-9_]+/gi, '_') || 'new_move';
  const pair = pairAt(state.draft, state.frame) ?? stage.readPair();
  state.draft = createDraft(name);
  state.draft.length = Math.max(30, state.frame + 30);
  putKey(state.draft, 0, pair);
  $('#save-name').value = name;
  state.frame = 0;
  state.playing = false;
  syncPlayButton();
  setFrame(0);
}

function borrowRange() {
  const id = $('#borrow-move').value;
  const from = Math.max(0, Math.round(Number($('#borrow-from').value) || 0));
  const to = Math.round(Number($('#borrow-to').value) || 0);
  if (!id || to <= from) return;
  const meta = state.moves.find((move) => move.id === id);
  const frames = [...new Set([from, ...(meta?.frames ?? []).filter((f) => f > from && f < to), to])].sort(
    (a, b) => a - b
  );
  const keys = stage.sampleMove(id, frames);
  borrow(state.draft, keys, from, to, state.frame);
  if (state.draft.length < state.frame + (to - from)) state.draft.length = state.frame + (to - from);
  setFrame(state.frame);
}

function exportSheet() {
  const worldKeys = state.draft.keys.map((key) => {
    const pair = pairAt(state.draft, key.frame);
    const world = stage.worldPair(pair);
    return { frame: key.frame, A: world.A, B: world.B };
  });
  const sheet = sheetFromWorld(state.draft, worldKeys);
  // Sampling world keys changes the live rig. Restore the pose being edited.
  const current = pairAt(state.draft, state.frame);
  if (current) stage.applyPair(current);
  return sheet;
}

function saveName() {
  return ($('#save-name').value || 'new_move').trim().replace(/[^a-z0-9_]+/gi, '_') || 'new_move';
}

async function saveSheet() {
  state.draft.id = saveName();
  const sheet = exportSheet();
  const text = JSON.stringify(sheet, null, 1);
  $('#export-preview').textContent = text;
  try {
    const response = await fetch('/save', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: text,
    });
    if (!response.ok) throw new Error(await response.text());
    const { saved } = await response.json();
    $('#status').textContent = `Saved ${saved}. Build it with node tools/move-editor/apply.mjs ${saved}`;
    return;
  } catch {
    /* a hosted copy has no save route: download the file instead */
  }
  try {
    const downloads = await globalThis.claude?.use?.('downloads');
    if (downloads) {
      await downloads.save({ filename: `${state.draft.id}.sheet.json`, data: text });
      $('#status').textContent =
        `Saved ${state.draft.id}.sheet.json to your downloads. Send it to me to put in the game.`;
      return;
    }
  } catch {
    // Capability acquisition can reject too. Do not bypass an explicit denied permission.
    $('#status').textContent = 'Not saved. Tap Save move file again and allow the download.';
    return;
  }
  const blob = new Blob([text], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${state.draft.id}.sheet.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  $('#status').textContent = `Downloaded ${link.download}. Run node tools/move-editor/apply.mjs on it to build.`;
}

function wire() {
  const select = $('#move');
  select.innerHTML = '';
  for (const move of state.moves) {
    const option = document.createElement('option');
    option.value = move.id;
    option.textContent = move.name;
    select.appendChild(option);
  }
  select.addEventListener('change', () => openMove(select.value));
  $('#new-move').addEventListener('click', newMove);

  // Toggle as the finger lands; a keyboard press arrives as a click with detail 0.
  const toggle = () => {
    state.playing = !state.playing;
    if (state.playing && state.frame >= state.draft.length) setFrame(0);
    state.accumulator = 0;
    syncPlayButton();
  };
  $('#play').addEventListener('pointerdown', toggle);
  $('#play').addEventListener('click', (e) => {
    if (e.detail === 0) toggle();
  });
  $('#scrub').addEventListener('input', (e) => {
    state.playing = false;
    syncPlayButton();
    setFrame(Number(e.target.value));
  });

  for (const button of document.querySelectorAll('[data-tool]')) {
    button.addEventListener('click', () => {
      state.tool = button.dataset.tool;
      handles.setTool(state.tool);
      for (const other of document.querySelectorAll('[data-tool]')) other.classList.toggle('on', other === button);
    });
  }
  for (const button of document.querySelectorAll('[data-who]')) {
    button.addEventListener('click', () => {
      state.who = button.dataset.who;
      handles.setWho(state.who);
      for (const other of document.querySelectorAll('[data-who]')) other.classList.toggle('on', other === button);
    });
  }
  for (const button of document.querySelectorAll('[data-tab]')) {
    button.addEventListener('click', () => {
      for (const other of document.querySelectorAll('[data-tab]')) other.classList.toggle('on', other === button);
      for (const panel of document.querySelectorAll('.tab')) panel.hidden = panel.id !== `tab-${button.dataset.tab}`;
    });
  }

  $('#add-key').addEventListener('click', () => {
    const pair = pairAt(state.draft, state.frame);
    putKey(state.draft, state.frame, pair ?? stage.readPair());
    syncPanels();
  });
  $('#del-key').addEventListener('click', () => {
    dropKey(state.draft, state.frame);
    syncPanels();
    const pair = pairAt(state.draft, state.frame);
    if (pair) stage.applyPair(pair);
  });
  $('#snap').addEventListener('click', () => {
    stage.snapToMat(state.who);
    commit();
  });
  $('#length').addEventListener('change', (e) => {
    setLength(state.draft, Number(e.target.value) || 0);
    setFrame(Math.min(state.frame, state.draft.length));
  });
  $('#borrow-add').addEventListener('click', borrowRange);
  $('#save-sheet').addEventListener('click', saveSheet);
}

async function boot() {
  try {
    const clips = await stage.load();
    handles = new Handles(stage, $('#stage'), {
      onStart() {
        state.playing = false;
        syncPlayButton();
      },
      onEnd() {
        commit();
      },
    });
    const moves = await fetch('moves.json').then((response) => response.json());
    state.moves = moves
      .filter((move) => clips.includes(`${move.id}_A`) && clips.includes(`${move.id}_B`))
      .toSorted((a, b) => a.id.localeCompare(b.id));
    wire();
    const borrow = $('#borrow-move');
    borrow.innerHTML = '';
    for (const move of state.moves) {
      const option = document.createElement('option');
      option.value = move.id;
      option.textContent = move.name;
      borrow.appendChild(option);
    }
    const first = state.moves[0];
    if (first) {
      $('#status').textContent = `${state.moves.length} built 3D moves. Drag a joint to pose.`;
      await openMove(first.id);
    } else $('#status').textContent = 'No built 3D moves in the rig yet.';
  } catch (error) {
    $('#status').textContent = `Could not start: ${error.message}`;
    console.error(error);
  }
}

void boot();

// A handle for the screenshot and interaction script.
globalThis.__moveEditor = {
  stage,
  state,
  handles: () => handles,
  openMove,
  exportSheet,
  setFrame,
};
