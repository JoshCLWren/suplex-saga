import { ROLES } from '../../src/data/moveFile/body';
import type { Move, Result } from '../../src/data/moveFile/move';
import type { Size } from '../../src/data/moveFile/sample';
import type { Men } from '../../src/scenes/three/fromFile/pose';
import { input, report, timeline, key, stage } from './editorDom';
import { applyPreset, PRESETS } from './editorPosePresets';

type Context = { doc: Move; result: Result; time: number; men: Men; sizes: [Size, Size] };

export function presetPanel(
  context: () => Context | undefined,
  accept: (next: ReturnType<typeof applyPreset>) => void
) {
  const panel = document.createElement('nav');
  panel.setAttribute('aria-label', 'Quick poses');
  for (const who of ROLES) {
    const group = document.createElement('span');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', who + ' quick poses');
    const label = document.createElement('span');
    label.textContent = who === 'attacker' ? 'Attacker: ' : 'Defender: ';
    group.append(label);
    for (const preset of PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = preset;
      b.onclick = () => {
        const c = context();
        if (!c) {
          report('Load a move and wrestlers before posing.');
          return;
        }
        try {
          accept(applyPreset(c.doc, c.result, c.time, c.men, c.sizes, input('pairing').checked, who, preset));
          report(
            who + ': ' + preset + '. Its prior limb anchors were replaced; check any dependent grips and contact rules.'
          );
        } catch (e) {
          report(String(e));
        }
      };
      group.append(b);
    }
    panel.append(group);
  }
  (document.getElementById('quick-poses') ?? document.querySelector('.editor-controls'))?.append(panel);
}

export function scrubControls(
  seek: (id: string) => void,
  scrub: (seconds: number) => void,
  stop: () => void,
  draw: () => void
) {
  timeline.oninput = () => {
    stop();
    scrub(Number(timeline.value));
    draw();
  };
  key.onchange = () => seek(key.value);
  new ResizeObserver(draw).observe(stage);
}
