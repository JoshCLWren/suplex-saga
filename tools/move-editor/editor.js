import {
  builtMoves,
  departureCounts,
  endPosition,
  exportChain,
  insertAt,
  insertOptions,
  leaving,
  loadMove,
  removeAt,
  startPositions,
  swapAt,
  swapOptions,
  validExport,
} from './chain.js';
import { playPieces } from './playback.js';

const byId = (id) => document.getElementById(id);
const pretty = (id) => id.replaceAll('_', ' ');
const part = (piece) => piece.id.split('_').at(-1);
const labelOf = (id) => catalog.positions[id].label;
const noteOf = (id) => catalog.positions[id].note;
const pieceOf = (id) => catalog.pieces.find((one) => one.id === id);

let catalog;
let schema;
let start = null;
let chain = [];
let origin = null;
let edit = null;
let controller;

function status(message) {
  byId('status').textContent = message;
}

function stop() {
  controller?.abort();
  controller = undefined;
  byId('playing').textContent = 'Ready';
  byId('stop').disabled = true;
  byId('play').disabled = !chain.length;
}

function pieceButton(piece, onClick) {
  const button = document.createElement('button');
  button.className = 'piece';
  button.textContent = pretty(piece.move) + ' · ' + part(piece) + ' · ' + piece.frames.join('–');
  button.title = labelOf(piece.from) + ' → ' + labelOf(piece.to);
  button.disabled = Boolean(controller);
  button.addEventListener('click', onClick);
  return button;
}

function smallButton(text, onClick, disabled) {
  const button = document.createElement('button');
  button.className = 'small';
  button.textContent = text;
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  return button;
}

function currentPosition() {
  return chain.length ? endPosition(catalog, chain) : start;
}

function syncStart() {
  if (chain.length) start = pieceOf(chain[0]).from;
}

function renderEdit() {
  const host = byId('choices');
  const swapping = edit.kind === 'swap';
  const options = swapping ? swapOptions(catalog, chain, edit.at) : insertOptions(catalog, chain, edit.at);
  const heading = document.createElement('p');
  heading.className = 'where';
  if (swapping) {
    const current = pieceOf(chain[edit.at]);
    heading.textContent = current
      ? 'Swap piece ' + (edit.at + 1) + ' (' + pretty(current.move) + ' · ' + part(current) + ') for:'
      : 'Swap piece:';
  } else {
    heading.textContent =
      edit.at === 0 ? 'Add a piece before piece 1:' : 'Add a piece after piece ' + edit.at + ':';
  }
  const nodes = [heading];
  if (!options.length) {
    const none = document.createElement('p');
    none.className = 'where';
    none.textContent = swapping
      ? 'No other piece fits here.'
      : 'No piece fits at this position. Remove or swap a neighbouring piece first.';
    nodes.push(none);
  } else {
    const list = document.createElement('div');
    list.className = 'pieces';
    for (const id of options) list.append(pieceButton(pieceOf(id), () => applyEdit(id)));
    nodes.push(list);
  }
  const cancel = smallButton(
    'Cancel',
    () => {
      edit = null;
      render();
    },
    Boolean(controller)
  );
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(cancel);
  nodes.push(actions);
  host.replaceChildren(...nodes);
}

function renderChoices() {
  const host = byId('choices');
  if (edit) {
    renderEdit();
    return;
  }
  if (!chain.length && !start) {
    const heading = document.createElement('p');
    heading.className = 'where';
    heading.textContent = 'Start from a position:';
    const counts = departureCounts(catalog);
    const list = document.createElement('div');
    list.className = 'positions';
    for (const id of startPositions(catalog)) {
      const button = document.createElement('button');
      button.textContent = labelOf(id) + ' (' + counts[id] + ')';
      button.title = noteOf(id);
      button.disabled = Boolean(controller);
      button.addEventListener('click', () => {
        origin = null;
        byId('move').value = '';
        start = id;
        chain = [];
        edit = null;
        render();
      });
      list.append(button);
    }
    host.replaceChildren(heading, list);
    return;
  }
  const position = currentPosition();
  const heading = document.createElement('p');
  heading.className = 'where';
  heading.textContent = 'From ' + labelOf(position) + ' you can go to:';
  const groups = new Map();
  for (const piece of leaving(catalog, position)) {
    if (!groups.has(piece.to)) groups.set(piece.to, []);
    groups.get(piece.to).push(piece);
  }
  const nodes = [heading];
  for (const [to, pieces] of groups) {
    const group = document.createElement('div');
    group.className = 'group';
    const title = document.createElement('h3');
    title.textContent = '→ ' + labelOf(to) + ' · ' + pieces.length + (pieces.length === 1 ? ' piece' : ' pieces');
    const list = document.createElement('div');
    list.className = 'pieces';
    for (const piece of pieces) list.append(pieceButton(piece, () => pick(piece.id)));
    group.append(title, list);
    nodes.push(group);
  }
  host.replaceChildren(...nodes);
}

function pick(id) {
  chain.push(id);
  edit = null;
  syncStart();
  status('');
  render();
}

function applyEdit(id) {
  const next =
    edit.kind === 'swap' ? swapAt(catalog, chain, edit.at, id) : insertAt(catalog, chain, edit.at, id);
  if (!next) {
    status('That piece does not join here.');
    return;
  }
  chain = next;
  edit = null;
  syncStart();
  status('');
  render();
}

function removePiece(at) {
  const result = removeAt(catalog, chain, at);
  chain = result.chain;
  edit = null;
  syncStart();
  status(
    result.dropped.length
      ? 'Removed the piece and pieces after it that no longer joined.'
      : 'Removed piece ' + (at + 1) + '.'
  );
  render();
}

function openMove(id) {
  if (!id) return;
  const loaded = loadMove(catalog, id);
  if (!loaded) {
    status('Cannot load that move.');
    return;
  }
  origin = loaded.origin;
  chain = [...loaded.chain];
  start = pieceOf(chain[0]).from;
  edit = null;
  status('Loaded ' + pretty(id) + '.');
  render();
}

function render() {
  const position = currentPosition();
  byId('count').textContent = chain.length + (chain.length === 1 ? ' piece' : ' pieces');
  byId('where').textContent = position ? labelOf(position) + ' — ' + noteOf(position) : '';
  byId('origin').hidden = !origin;
  byId('origin').textContent = origin ? 'Loaded from ' + pretty(origin) + ' · move id: ' + origin : '';
  const busy = Boolean(controller);
  const items = chain.map((id, i) => {
    const piece = pieceOf(id);
    const row = document.createElement('li');
    const text = document.createElement('span');
    text.textContent =
      i + 1 + '. ' + pretty(piece.move) + ' · ' + part(piece) + ' · ' + labelOf(piece.from) + ' → ' + labelOf(piece.to);
    text.title = piece.frames.join('–');
    const remove = smallButton('Remove', () => removePiece(i), busy);
    const swap = smallButton(
      'Swap',
      () => {
        edit = { kind: 'swap', at: i };
        render();
      },
      busy
    );
    const add = smallButton(
      'Add after',
      () => {
        edit = { kind: 'insert', at: i + 1 };
        render();
      },
      busy
    );
    row.append(text, remove, swap, add);
    return row;
  });
  byId('sequence').replaceChildren(...items);
  byId('add-first').disabled = busy || !chain.length;
  byId('add-first').onclick = () => {
    edit = { kind: 'insert', at: 0 };
    render();
  };
  renderChoices();
  byId('undo').disabled = busy || (!chain.length && !start);
  byId('clear').disabled = busy || (!chain.length && !start);
  byId('play').disabled = busy || !chain.length;
  byId('stop').disabled = !busy;
  byId('export').disabled = busy || !chain.length || !byId('name').value.trim();
  byId('empty').hidden = Boolean(chain.length);
}

async function play() {
  const running = new AbortController();
  controller = running;
  edit = null;
  status('');
  byId('empty').hidden = true;
  byId('playing').textContent = 'Loading…';
  render();
  const pieces = chain.map((id) => {
    const piece = pieceOf(id);
    return { clip: catalog.moves[piece.move].clip, frames: piece.frames, id };
  });
  try {
    await playPieces(byId('stage'), pieces, running.signal, (i) => {
      const piece = pieceOf(chain[i]);
      byId('playing').textContent = i + 1 + '/' + pieces.length + ' · ' + pretty(piece.move);
    });
    if (controller === running) status('Preview finished.');
  } catch (error) {
    if (!running.signal.aborted) status(error.message);
  } finally {
    if (controller === running) {
      stop();
      render();
    }
  }
}

async function init() {
  try {
    const responses = await Promise.all([fetch('pieces.json'), fetch('chain-schema.json')]);
    if (responses.some((response) => !response.ok)) throw new Error('Cannot load the piece table.');
    [catalog, schema] = await Promise.all(responses.map((response) => response.json()));
    const select = byId('move');
    for (const id of builtMoves(catalog)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = pretty(id) + ' · v' + catalog.moves[id].version;
      select.append(option);
    }
    select.addEventListener('change', () => openMove(select.value));
    byId('undo').addEventListener('click', () => {
      if (chain.length) chain.pop();
      else start = null;
      edit = null;
      syncStart();
      render();
    });
    byId('clear').addEventListener('click', () => {
      start = null;
      chain = [];
      origin = null;
      edit = null;
      select.value = '';
      render();
    });
    byId('play').addEventListener('click', play);
    byId('stop').addEventListener('click', () => {
      stop();
      render();
    });
    byId('name').addEventListener('input', render);
    byId('export').addEventListener('click', () => {
      const value = exportChain(byId('name').value, catalog, chain, origin);
      if (!validExport(schema, catalog, value)) {
        status('Invalid chain; export declined.');
        return;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2) + '\n'], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download =
        value.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') + '.json';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status(origin ? 'Chain exported with origin ' + origin + '.' : 'Chain exported.');
    });
    render();
  } catch (error) {
    status(error.message);
  }
}
init();
