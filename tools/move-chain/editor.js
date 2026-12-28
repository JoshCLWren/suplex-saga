import { departureCounts, endPosition, exportChain, leaving, startPositions, validExport } from './chain.js';
import { playPieces } from './playback.js';

const byId = (id) => document.getElementById(id);
const pretty = (id) => id.replaceAll('_', ' ');
const part = (piece) => piece.id.split('_').at(-1);
const labelOf = (id) => catalog.positions[id].label;
const noteOf = (id) => catalog.positions[id].note;

let catalog;
let schema;
let start = null;
let chain = [];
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

function currentPosition() {
  return chain.length ? endPosition(catalog, chain) : start;
}

function renderChoices() {
  const host = byId('choices');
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
        start = id;
        chain = [];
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
  status('');
  render();
}

function render() {
  const position = currentPosition();
  byId('count').textContent = chain.length + (chain.length === 1 ? ' piece' : ' pieces');
  byId('where').textContent = position ? labelOf(position) + ' — ' + noteOf(position) : '';
  const items = chain.map((id, i) => {
    const piece = catalog.pieces.find((one) => one.id === id);
    const row = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = i + 1 + '. ' + pretty(piece.move) + ' · ' + part(piece);
    text.title = piece.frames.join('–');
    row.append(text);
    return row;
  });
  byId('sequence').replaceChildren(...items);
  renderChoices();
  const busy = Boolean(controller);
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
  status('');
  byId('empty').hidden = true;
  byId('playing').textContent = 'Loading…';
  render();
  const pieces = chain.map((id) => {
    const piece = catalog.pieces.find((one) => one.id === id);
    return { clip: catalog.moves[piece.move].clip, frames: piece.frames, id };
  });
  try {
    await playPieces(byId('stage'), pieces, running.signal, (i) => {
      const piece = catalog.pieces.find((one) => one.id === chain[i]);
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
    byId('undo').addEventListener('click', () => {
      if (chain.length) chain.pop();
      else start = null;
      render();
    });
    byId('clear').addEventListener('click', () => {
      start = null;
      chain = [];
      render();
    });
    byId('play').addEventListener('click', play);
    byId('stop').addEventListener('click', () => {
      stop();
      render();
    });
    byId('name').addEventListener('input', render);
    byId('export').addEventListener('click', () => {
      const value = exportChain(byId('name').value, catalog, chain);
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
      status('Chain exported.');
    });
    render();
  } catch (error) {
    status(error.message);
  }
}
init();
