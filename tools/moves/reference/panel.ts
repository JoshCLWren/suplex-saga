import type { Move } from '../../../src/data/moveFile/move';
import { type ReferenceMedia } from './gifFrames';
import { mediaFor } from './media';
import { frameAt } from './movieFrames';
import { Attachment, BrowserClipStore, CLIP_LIMIT, ClipStore, clipType, packet, returnedDraft } from './store';

const el = <K extends keyof HTMLElementTagNameMap>(name: K, text?: string) => {
  const e = document.createElement(name);
  if (text) e.textContent = text;
  return e;
};
function download(name: string, data: unknown) {
  const href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const a = el('a');
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1500);
}
export function referencePanel(
  current: () => Move | undefined,
  apply: (move: Move) => void,
  store: ClipStore = new BrowserClipStore()
) {
  const stage = document.getElementById('stage'),
    rawTimeline = document.getElementById('timeline'),
    nav = document.getElementById('export')?.parentElement;
  if (!stage || !(rawTimeline instanceof HTMLInputElement) || !nav)
    throw new Error('Reference needs a stage and timeline.');
  const timeline = rawTimeline;
  const wrap = el('div');
  wrap.className = 'paired-stage';
  stage.replaceWith(wrap);
  wrap.append(stage);
  const side = el('aside');
  side.className = 'reference-side';
  side.hidden = true;
  side.setAttribute('aria-label', 'Clip reference');
  wrap.append(side);
  const style = el('style');
  style.textContent = `
 .paired-stage{min-height:0;flex:1;display:flex;gap:.5rem;overflow:hidden}.paired-stage>#stage{flex:1;min-width:0}
 .reference-side:not([hidden]){width:35%;min-width:0;display:flex;flex-direction:column;gap:4px;overflow:auto}
 .reference-screen{flex:1;min-height:36px;position:relative;background:#101620}
 .reference-screen>*{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
 .reference-actions{display:flex;flex-wrap:wrap;gap:3px}.reference-actions button{font-size:12px}
 .reference-side output{overflow-wrap:anywhere;font-size:12px}
 @media(max-width:700px){.paired-stage{min-height:46vh;flex:none}.reference-side:not([hidden]){width:38%}}
 `;
  document.head.append(style);
  const screen = el('div');
  screen.className = 'reference-screen';
  const msg = el('output'),
    clock = el('output');
  clock.setAttribute('aria-label', 'Reference frame');
  const actions = el('div');
  actions.className = 'reference-actions';
  side.append(screen, clock, actions, msg);
  const say = (s: string) => (msg.textContent = s);
  const run = (fn: () => void | Promise<void>) => () => {
    try {
      void Promise.resolve(fn()).catch((e) => say(String(e)));
    } catch (e) {
      say(String(e));
    }
  };
  const btn = (parent: HTMLElement, name: string, fn: () => void | Promise<void>) => {
    const b = el('button', name);
    b.type = 'button';
    b.onclick = run(fn);
    parent.append(b);
    return b;
  };
  const file = el('input');
  file.type = 'file';
  file.accept = '.gif,.mp4,.mov,.m4v,.webm';
  file.hidden = true;
  file.setAttribute('aria-label', 'Attach reference file');
  const imported = el('input');
  imported.type = 'file';
  imported.accept = '.json';
  imported.hidden = true;
  imported.setAttribute('aria-label', 'Returned reference draft');
  side.append(file, imported);
  let activeId: string | undefined,
    revision = 0,
    attachment: Attachment | null = null,
    media: ReferenceMedia | null = null,
    frame = -1,
    raf = 0;
  function clear() {
    media?.dispose();
    media = null;
    frame = -1;
    screen.replaceChildren();
    clock.value = '';
  }
  function sync() {
    if (!media) return;
    const duration = Number(timeline.max),
      seconds = Number(timeline.value);
    const i = frameAt(media.starts, duration > 0 ? (seconds / duration) * media.duration : 0);
    if (i !== frame) {
      frame = i;
      media.show(i);
      clock.value = 'Frame ' + (i + 1) + ' / ' + media.starts.length + ' · ' + media.starts[i].toFixed(3) + ' s';
    }
  }
  async function show(c: Attachment, seq: number) {
    const loaded = await mediaFor(c);
    if (seq !== revision || c.moveId !== current()?.id) {
      loaded.dispose();
      return;
    }
    clear();
    media = loaded;
    attachment = c;
    screen.replaceChildren(loaded.element);
    say(c.name + ' · saved on this device');
    sync();
  }
  async function restore(id: string) {
    const seq = ++revision;
    clear();
    attachment = null;
    activeId = id;
    say('Loading reference…');
    const c = await store.get(id);
    if (seq !== revision) return;
    if (c) await show(c, seq);
    else say('Drop a GIF or short video here. Nothing is uploaded.');
  }
  function spin() {
    if (side.hidden) return;
    const id = current()?.id;
    if (id && activeId !== id) void restore(id).catch((e) => say(String(e)));
    sync();
    raf = requestAnimationFrame(spin);
  }
  function visibility(on: boolean) {
    cancelAnimationFrame(raf);
    side.hidden = !on;
    if (on) spin();
  }
  btn(nav, 'Reference clip', () => visibility(Boolean(side.hidden)));
  async function attach(f: File) {
    const id = current()?.id;
    if (!id) throw new Error('Open or create the move first.');
    if (!f.size || f.size > CLIP_LIMIT) throw new Error('Use a non-empty reference up to 24 MiB.');
    const c: Attachment = {
      moveId: id,
      clipId: crypto.randomUUID(),
      name: f.name,
      mime: clipType(f.name, f.type),
      bytes: f,
      attachedAt: new Date().toISOString(),
    };
    const seq = ++revision;
    activeId = id;
    say('Checking reference…');
    const next = await mediaFor(c);
    if (seq !== revision || id !== current()?.id) {
      next.dispose();
      return;
    }
    try {
      await store.put(c);
    } catch (e) {
      next.dispose();
      throw e;
    }
    if (seq !== revision || id !== current()?.id) {
      next.dispose();
      return;
    }
    clear();
    attachment = c;
    media = next;
    screen.replaceChildren(next.element);
    say(f.name + ' · saved on this device');
    sync();
  }
  file.onchange = run(async () => {
    const picked = file.files?.[0];
    file.value = '';
    if (picked) await attach(picked);
  });
  btn(actions, 'Attach clip', () => file.click());
  side.ondragover = (e) => e.preventDefault();
  side.ondrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (f) void attach(f).catch((e) => say(String(e)));
  };
  function step(dir: number) {
    if (!media) return;
    sync();
    const i = Math.max(0, Math.min(media.starts.length - 1, frame + dir));
    const t = (media.starts[i] / media.duration) * Number(timeline.max);
    if (!(Number(timeline.max) > 0)) {
      say('This move needs a nonzero timeline to step both views.');
      return;
    }
    timeline.value = String(t);
    timeline.dispatchEvent(new Event('input'));
    sync();
  }
  btn(actions, 'Previous clip frame', () => step(-1));
  btn(actions, 'Next clip frame', () => step(1));
  btn(actions, 'Export draft request', async () => {
    const move = current(),
      c = attachment;
    if (!move || !c || c.moveId !== move.id) throw new Error('Attach a reference to this move first.');
    const r = await store.request(move, c);
    const bundle = await packet(r, c);
    download(move.id + '.clip-request.json', bundle);
    say(
      'Downloaded the clip, current move and request ID. Share this bundle with your agent; no agent has been contacted.'
    );
  });
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    const headers = { 'x-suplex-editor': 'clip-job-v1', 'content-type': 'application/json' };
    btn(actions, 'Queue for local agent', async () => {
      const move = current(),
        c = attachment;
      if (!move || !c || c.moveId !== move.id) throw Error('Attach a clip first.');
      const r = await store.request(move, c);
      const res = await fetch('/clip-drafts/queue', {
        method: 'POST',
        headers,
        body: JSON.stringify(await packet(r, c)),
      });
      if (!res.ok) throw Error('Could not queue locally. Export a draft request instead.');
      say('Saved to the private local agent inbox: ' + r.requestId + '. Drafting is not instant.');
    });
    btn(actions, 'Load local result', async () => {
      const m = current(),
        c = attachment;
      if (!m || !c) return;
      const r = await store.pending(m.id);
      if (!r || r.clipId !== c.clipId) throw Error('No matching request for this reference.');
      const res = await fetch('/clip-drafts/' + encodeURIComponent(r.requestId) + '/result', { headers });
      if (res.status === 202) {
        say('No returned draft yet.');
        return;
      }
      if (!res.ok) throw Error('Could not read the local result. Import the returned file instead.');
      const draft = returnedDraft(await res.json(), r, c);
      if (current()?.id !== m.id || attachment?.clipId !== c.clipId) throw Error('The active move or clip changed.');
      apply(draft);
      say('Loaded the local agent’s draft. Undo is available.');
    });
  }
  btn(actions, 'Import agent draft', () => imported.click());
  imported.onchange = run(async () => {
    const f = imported.files?.[0];
    imported.value = '';
    const m = current();
    if (!f || !m) return;
    const value: unknown = JSON.parse(await f.text());
    const requestId =
      value && typeof value === 'object' && 'requestId' in value && typeof value.requestId === 'string'
        ? value.requestId
        : '';
    if (!requestId) throw new Error('This returned draft does not match the active request and clip.');
    const req = await store.requestById(requestId);
    if (!req) throw new Error('No matching draft request on this device.');
    if (req.moveId !== m.id) throw new Error('This returned draft belongs to a different move.');
    const c = await store.clip(req.moveId, req.clipId);
    if (!c) throw new Error('The reference clip for this request is no longer on this device.');
    const next = returnedDraft(value, req, c);
    if (current()?.id !== m.id) throw new Error('The active move has changed.');
    apply(next);
    say('Imported the returned move as a draft. Undo is available.');
  });
  return { visibility };
}
