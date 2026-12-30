import { STANCES } from '../../src/data/moveFile/move';
import type { Rules } from './editorCreate';

export const tag = <K extends keyof HTMLElementTagNameMap>(name: K, value?: string) => {
  const e = document.createElement(name);
  if (value !== undefined) e.textContent = value;
  return e;
};
export const label = <T extends HTMLElement>(text: string, element: T) => {
  const l = tag('label', text + ' ');
  l.append(element);
  return l;
};
export const input = (value: string, type = 'text') => {
  const e = tag('input');
  e.type = type;
  e.value = value;
  return e;
};
export const options = (s: HTMLSelectElement, items: readonly string[], selected?: string) => {
  s.replaceChildren(...items.map((i) => new Option(i, i)));
  if (selected && items.includes(selected)) s.value = selected;
};
export function choice<const T extends string>(items: readonly T[]) {
  const el = tag('select');
  options(el, items);
  return {
    el,
    value: () => {
      const v = items.find((i) => i === el.value);
      if (v === undefined) throw new Error('Select a value.');
      return v;
    },
  };
}
export const action = (text: string, fn: () => void) => {
  const b = tag('button', text);
  b.type = 'button';
  b.onclick = fn;
  return b;
};

const numericRules: readonly Exclude<keyof Rules, 'foe'>[] = [
  'stamina',
  'momentum',
  'foeHealthMax',
  'myStaminaMin',
  'power',
];
const ruleNames: Record<(typeof numericRules)[number], string> = {
  stamina: 'Stamina cost',
  momentum: 'Momentum cost',
  foeHealthMax: 'Maximum foe health (%)',
  myStaminaMin: 'Minimum stamina (%)',
  power: 'Power',
};
export function rulesForm(legend = 'Rules from a similar move') {
  const group = tag('fieldset');
  group.append(tag('legend', legend));
  const fields = numericRules.map((k) => {
    const e = input('0', 'number');
    e.min = '0';
    e.max = k === 'power' ? '10' : '100';
    e.step = 'any';
    group.append(label(ruleNames[k], e));
    return { k, e };
  });
  const foe = STANCES.map((v) => {
    const e = input('', 'checkbox');
    group.append(label('Foe ' + v, e));
    return { v, e };
  });
  return {
    group,
    set: (r: Rules) => {
      for (const { k, e } of fields) e.value = String(r[k]);
      for (const { v, e } of foe) e.checked = r.foe.includes(v);
    },
    read: (base: Rules) => {
      const result = structuredClone(base);
      for (const { k, e } of fields) {
        if (!Number.isFinite(e.valueAsNumber) || !e.checkValidity()) throw new Error('Check ' + ruleNames[k] + '.');
        result[k] = e.valueAsNumber;
      }
      result.foe = foe.filter((o) => o.e.checked).map((o) => o.v);
      return result;
    },
  };
}
