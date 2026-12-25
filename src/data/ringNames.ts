import { base, en, Faker } from '@faker-js/faker';

/** Ring names are generated from Faker's word lists, shaped like wrestling gimmicks. */
const JOBS = ['Doctor', 'Sheriff', 'Captain', 'Professor', 'Reverend', 'Sergeant', 'Judge', 'Baron', 'King', 'Big'] as const;
/** Faker's lists include plenty nobody would be scared of, so only words that sound like a fight get through. */
const BEASTS = /^(bear|crocodile|gorilla|lion|rhinoceros|shark|snake|tiger|wolf|eagle)$/i;
const METALS = /^(iron|titanium|cobalt|silver|gold|mercury|lead|tungsten|platinum|krypton|plutonium|copper)$/i;
const MOODS =
  /^(bulky|burly|cruel|crazy|deadly|evil|fearless|grim|grizzled|gruesome|haunting|infamous|ironclad|mad|mammoth|massive|menacing|rowdy|royal|savage|snarling|stormy|ugly|vengeful|violent|warlike|wicked|wrathful)$/i;
const TERRORS =
  /^(blight|cannon|casket|devil|ghost|giant|hawk|hornet|hyena|knight|monster|outlaw|ruin|scorn|siege|spear|thorn|tomb|trench|turret|tusk|venom)$/i;
/** Names the owner will not have. Each is swapped out on its own, so nobody else is renamed. */
const BANNED = new Set(['The Devil']);
export const isBannedName = (name: string): boolean => BANNED.has(name);
const NAME_TRIES = 2000;
const LONGEST_NAME = 18;

const title = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const oneWord = (make: () => string, longest: number, only?: RegExp): string => {
  let word = title(make());
  for (let i = 0; i < NAME_TRIES && !(/^[A-Za-z]+$/.test(word) && word.length <= longest && (only?.test(word) ?? true)); i++) {
    word = title(make().toLowerCase());
  }
  return word;
};

function gimmick(f: Faker): string {
  const beast = () => oneWord(() => f.animal.type(), 10, BEASTS);
  const metal = () => oneWord(() => f.science.chemicalElement().name, 9, METALS);
  const mood = () => oneWord(() => f.word.adjective(), 9, MOODS);
  const terror = () => oneWord(() => f.word.noun(), 8, TERRORS);
  const surname = () => oneWord(() => f.person.lastName(), 8);
  const job = () => f.helpers.arrayElement(JOBS);
  const one = (...from: Array<() => string>) => f.helpers.arrayElement(from)();
  return one(
    () => `${job()} ${one(terror, beast, surname)}`,
    () => `${mood()} ${one(terror, beast)}`,
    () => `${metal()} ${one(terror, beast)}`,
    () => `${one(terror, metal)} ${surname()}`,
    () => `The ${one(terror, beast)}`
  );
}

/** The same seed always gives the same names, so a saved game keeps its wrestlers. */
export function makeRingNames(count: number, seed: number): string[] {
  const f = new Faker({ locale: [en, base], seed });
  const names = new Set<string>();
  const draw = (until: number) => {
    while (names.size < until) {
      const name = gimmick(f);
      if (name.length <= LONGEST_NAME) names.add(name);
    }
  };
  draw(count);
  const list = [...names];
  for (const [i, name] of list.entries()) {
    if (!BANNED.has(name)) continue;
    do {
      draw(names.size + 1);
      list[i] = [...names][names.size - 1];
    } while (BANNED.has(list[i]));
  }
  return list;
}

export function randomRingName(): string {
  return makeRingNames(1, Math.floor(Math.random() * Number.MAX_SAFE_INTEGER))[0];
}
