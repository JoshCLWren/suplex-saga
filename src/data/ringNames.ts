import { base, en, Faker } from '@faker-js/faker';

/** Ring names are generated from Faker's word lists, shaped like wrestling gimmicks. */
const JOBS = ['Doctor', 'Sheriff', 'Captain', 'Professor', 'Reverend', 'Sergeant', 'Judge', 'Baron', 'King', 'Big'] as const;
/** Faker's animals include plenty nobody would be scared of. */
const TOO_GENTLE = /cat|rabbit|cow|bird|fish|penguin|panda|dog|insect|horse|cetacean|duck|hamster/i;
const NAME_TRIES = 200;
const LONGEST_NAME = 18;

const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const oneWord = (make: () => string, longest: number, avoid?: RegExp): string => {
  for (let i = 0; i < NAME_TRIES; i++) {
    const word = make();
    if (/^[A-Za-z]+$/.test(word) && word.length <= longest && !avoid?.test(word)) return title(word.toLowerCase());
  }
  return title(make());
};

function gimmick(f: Faker): string {
  const beast = () => oneWord(() => f.animal.type(), 10, TOO_GENTLE);
  const metal = () => oneWord(() => f.science.chemicalElement().name, 9);
  const surname = () => oneWord(() => f.person.lastName(), 8);
  const first = () => oneWord(() => f.person.firstName('male'), 7);
  return f.helpers.arrayElement([
    () => `${f.helpers.arrayElement(JOBS)} ${f.helpers.arrayElement([beast, metal, surname])()}`,
    () => `${metal()} ${first()}`,
    () => `${f.helpers.arrayElement(JOBS)} ${f.helpers.arrayElement([metal, surname])()}`,
    () => `${metal()} ${beast()}`,
    () => `${beast()} ${surname()}`,
  ])();
}

/** The same seed always gives the same names, so a saved game keeps its wrestlers. */
export function makeRingNames(count: number, seed: number): string[] {
  const f = new Faker({ locale: [en, base], seed });
  const names = new Set<string>();
  while (names.size < count) {
    const name = gimmick(f);
    if (name.length <= LONGEST_NAME) names.add(name);
  }
  return [...names];
}

export function randomRingName(): string {
  return makeRingNames(1, Math.floor(Math.random() * Number.MAX_SAFE_INTEGER))[0];
}
