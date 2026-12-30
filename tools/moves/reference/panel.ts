import type { Move } from '../../../src/data/moveFile/move';
import { hasLocalInbox } from '../editorLocalInbox';
import { type ReferenceMedia } from './gifFrames';
import { mediaFor } from './media';
import { referenceIndex } from './movieFrames';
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
    nav = document.getElementById('scene-extra') ?? document.getElementById('export')?.parentElement;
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
 .reference-preview[hidden]{display:none}.reference-preview:not([hidden]){flex-direction:column;align-items:stretch;font-size:12px}
 .reference-preview input{width:100%;min-width:0}
 @media(max-width:700px){.reference-side:not([hidden]){width:38%}}
 `;
  document.head.append(style);
  const screen = el('div');
  screen.className = 'reference-screen';
  const msg = el('output'),
    clock = el('output');
  clock.setAttribute('aria-label', 'Reference frame');
  const actions = el('div');
  actions.className = 'reference-actions';
  // A clip attached to an empty or single-pose Draft has no shared time range yet.
  const preview = el('label', 'Reference only · no move timeline');
  preview.className = 'reference-preview';
  const seek = el('input');
  seek.type = 'range';
  seek.min = '0';
  seek.step = '1';
  seek.setAttribute('aria-label', 'Reference preview frame');
  preview.append(seek);
  preview.hidden = true;
  side.append(screen, clock, preview, actions, msg);
  const say = (s: string) => (msg.textContent = s);
  const run = (fn: () => void | Promise<void>) => () => {
    try {
      void Promise.resolve(fn()).catch((e) => say(String(e)));
    } catch (e) {
      say(String(e));
    }
  };
  // Serialize reference changes so a second click cannot supersede an unresolved confirmation.
  let changing = false;
  const exclusive = (fn: () => Promise<void>) => async () => {
    if (changing) {
      say('Reference operation in progress. Try again when it finishes.');
      return;
    }
    changing = true;
    try {
      await fn();
    } finally {
      changing = false;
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
  // Use an in-page dialog: the editor also runs in a hosted iframe where window.confirm may be unavailable.
  const confirmDialog = el('dialog');
  confirmDialog.setAttribute('aria-label', 'Confirm reference change');
  confirmDialog.style.cssText =
    'max-width:min(30rem,85vw);color:inherit;background:#172437;padding:1rem;border:1px solid #8497af';
  const confirmationText = el('p');
  const cancel = el('button', 'Keep existing');
  cancel.type = 'button';
  cancel.onclick = () => confirmDialog.close('keep');
  const proceed = el('button', 'Replace');
  proceed.type = 'button';
  proceed.onclick = () => confirmDialog.close('replace');
  confirmDialog.append(confirmationText, cancel, proceed);
  document.body.append(confirmDialog);
  const confirmChange = (message: string, acceptLabel = 'Replace clip') =>
    new Promise<boolean>((resolve) => {
      confirmationText.textContent = message;
      proceed.textContent = acceptLabel;
      confirmDialog.returnValue = '';
      confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'replace'), { once: true });
      confirmDialog.showModal();
      cancel.focus();
    });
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
    preview.hidden = true;
  }
  function showFrame(i: number) {
    if (!media || i === frame) return;
    frame = i;
    media.show(i);
    seek.value = String(i);
    clock.value = 'Frame ' + (i + 1) + ' / ' + media.starts.length + ' · ' + media.starts[i].toFixed(3) + ' s';
  }
  function sync() {
    if (!media) return;
    const duration = Number(timeline.max);
    if (preview.hidden !== duration > 0) preview.hidden = duration > 0;
    const max = String(media.starts.length - 1);
    if (seek.max !== max) seek.max = max;
    showFrame(referenceIndex(media.starts, media.duration, Number(timeline.value), duration, frame));
  }
  seek.oninput = () => {
    if (!media || Number(timeline.max) > 0) return;
    showFrame(referenceIndex(media.starts, media.duration, 0, 0, seek.valueAsNumber));
  };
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
    const prior = await store.get(id);
    if (id !== current()?.id) return;
    if (
      prior &&
      !(await confirmChange(
        'Replace the reference clip "' + prior.name + '"? Returns for the old clip will no longer import.'
      ))
    ) {
      say('Reference kept. The previous clip and draft request are unchanged.');
      return;
    }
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
  file.onchange = run(() => {
    const picked = file.files?.[0];
    file.value = '';
    if (picked) return exclusive(() => attach(picked))();
  });
  btn(actions, 'Attach clip', () => file.click());
  side.ondragover = (e) => e.preventDefault();
  side.ondrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer?.files[0];
    if (f) void exclusive(() => attach(f))().catch((e) => say(String(e)));
  };
  function step(dir: number) {
    if (!media) return;
    sync();
    const i = Math.max(0, Math.min(media.starts.length - 1, frame + dir));
    const t = (media.starts[i] / media.duration) * Number(timeline.max);
    if (!(Number(timeline.max) > 0)) {
      showFrame(i);
      return;
    }
    timeline.value = String(t);
    timeline.dispatchEvent(new Event('input'));
    sync();
  }
  btn(actions, 'Previous clip frame', () => step(-1));
  btn(actions, 'Next clip frame', () => step(1));
  async function requestDraft(move: Move, c: Attachment) {
    const previous = await store.pending(move.id);
    if (current()?.id !== move.id || attachment?.clipId !== c.clipId)
      throw new Error('The active move or clip changed.');
    if (
      previous?.clipId === c.clipId &&
      !(await confirmChange(
        'Create a new draft request? This will supersede the previous request. Older returned drafts will no longer import.',
        'Replace request'
      ))
    ) {
      say('Draft request kept. The previous return still matches.');
      return null;
    }
    return store.request(move, c);
  }
  btn(
    actions,
    'Export draft request',
    exclusive(async () => {
      const move = current(),
        c = attachment;
      if (!move || !c || c.moveId !== move.id) throw new Error('Attach a reference to this move first.');
      const r = await requestDraft(move, c);
      if (!r) return;
      const bundle = await packet(r, c);
      download(move.id + '.clip-request.json', bundle);
      say(
        'Downloaded the clip, current move and request ID. Share this bundle with your agent; no agent has been contacted.'
      );
    })
  );
  if (hasLocalInbox()) {
    const headers = {
      'x-suplex-editor': 'clip-job-v1',
      'content-type': 'application/json',
    };
    btn(
      actions,
      'Queue for local agent',
      exclusive(async () => {
        const move = current(),
          c = attachment;
        if (!move || !c || c.moveId !== move.id) throw Error('Attach a clip first.');
        const r = await requestDraft(move, c);
        if (!r) return;
        const res = await fetch('/clip-drafts/queue', {
          method: 'POST',
          headers,
          body: JSON.stringify(await packet(r, c)),
        });
        if (!res.ok) throw Error('Could not queue locally. Export a draft request instead.');
        say('Saved to the private local agent inbox: ' + r.requestId + '. Drafting is not instant.');
      })
    );
    btn(
      actions,
      'Load local result',
      exclusive(async () => {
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
      })
    );
  }
  btn(actions, 'Import agent draft', () => imported.click());
  imported.onchange = run(() => {
    const f = imported.files?.[0];
    imported.value = '';
    return exclusive(async () => {
      const c = attachment,
        m = current();
      if (!f || !c || m?.id !== c.moveId) return;
      const req = await store.pending(m.id);
      if (!req) throw new Error('No matching draft request on this device.');
      const next = returnedDraft(JSON.parse(await f.text()), req, c);
      if (current()?.id !== m.id || attachment?.clipId !== c.clipId)
        throw new Error('The active move or reference has changed.');
      apply(next);
      say('Imported the returned move as a draft. Undo is available.');
    })();
  });
  return { visibility };
}
