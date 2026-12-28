import { candidates, compatible, exportChain, validExport } from './chain.js';
import { playClips } from './playback.js';

const byId = (id) => document.getElementById(id);
const moves = [];
let catalog;
let schema;
let controller;
const pretty = (id) => id.replaceAll('_', ' ');
const description = (position) => 'A: ' + position.A + ' · B: ' + position.B + ' · ' + position.relation;

function status(message) {
  byId('status').textContent = message;
}

function stop() {
  controller?.abort();
  controller = undefined;
  byId('stage')
    .querySelectorAll('img')
    .forEach((image) => image.remove());
  byId('empty').hidden = false;
  byId('playing').textContent = 'Ready';
}

function edit(next) {
  if (!compatible(catalog, next)) {
    status('That change would leave disconnected positions. Remove or move a different clip.');
    return;
  }
  stop();
  moves.splice(0, moves.length, ...next);
  status('');
  render();
}

function render() {
  const options = candidates(catalog, moves);
  const select = byId('next');
  const selected = select.value;
  select.replaceChildren(...options.map((id) => new Option(pretty(id), id)));
  if (!options.length) select.append(new Option('No matching rendered move', ''));
  if (options.includes(selected)) select.value = selected;
  byId('count').textContent = moves.length + (moves.length === 1 ? ' move' : ' moves');
  byId('end').textContent = moves.length
    ? 'Ends: ' + description(catalog[moves.at(-1)].end)
    : 'Pick any rendered move to begin.';
  byId('availability').textContent = options.length + ' compatible rendered moves. Unrendered drafts are excluded.';
  byId('empty').textContent = moves.length ? 'Ready to play ' + moves.length + ' moves.' : 'Add a move to preview.';
  const busy = Boolean(controller);
  byId('add').disabled = busy || !options.length;
  byId('next').disabled = busy || !options.length;
  byId('play').disabled = busy || !moves.length;
  byId('export').disabled = busy || !moves.length || !byId('name').value.trim();
  byId('stop').disabled = !busy;

  const items = moves.map((id, i) => {
    const row = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = i + 1 + '. ' + pretty(id);
    row.append(label);
    const button = (text, title, next, allowed = true) => {
      const element = document.createElement('button');
      element.textContent = text;
      element.setAttribute('aria-label', title);
      element.disabled = busy || !allowed || !compatible(catalog, next);
      element.addEventListener('click', () => edit(next));
      row.append(element);
    };
    const swap = (offset) => {
      const next = [...moves];
      [next[i], next[i + offset]] = [next[i + offset], next[i]];
      return next;
    };
    if (i) button('↑', 'Move ' + pretty(id) + ' up', swap(-1));
    if (i < moves.length - 1) button('↓', 'Move ' + pretty(id) + ' down', swap(1));
    button(
      '×',
      'Remove ' + pretty(id),
      moves.filter((_, j) => i !== j)
    );
    return row;
  });
  byId('sequence').replaceChildren(...items);
}

async function play() {
  const running = new AbortController();
  controller = running;
  byId('empty').hidden = true;
  byId('playing').textContent = 'Loading…';
  status('');
  render();
  try {
    await playClips(
      byId('stage'),
      moves.map((id) => ({ id, clip: catalog[id].clip })),
      running.signal,
      (i) => {
        byId('playing').textContent = i + 1 + '/' + moves.length + ' · ' + pretty(moves[i]);
      }
    );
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
    const responses = await Promise.all([fetch('../blender/positions.json'), fetch('chain-schema.json')]);
    if (responses.some((response) => !response.ok)) throw new Error('Cannot load the move catalog.');
    [catalog, schema] = await Promise.all(responses.map((response) => response.json()));
    byId('add').addEventListener('click', () => edit([...moves, byId('next').value]));
    byId('play').addEventListener('click', play);
    byId('stop').addEventListener('click', () => {
      stop();
      render();
    });
    byId('name').addEventListener('input', render);
    byId('export').addEventListener('click', () => {
      const chain = exportChain(byId('name').value, catalog, moves);
      if (!validExport(schema, catalog, chain)) {
        status('Invalid chain; export declined.');
        return;
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify(chain, null, 2) + '\n'], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download =
        chain.name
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
