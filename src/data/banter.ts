/** Short things wrestlers shout in the ring. Shown in speech balloons between moves. */
export type BanterEvent =
  | 'bighit' | 'hit' | 'dodge' | 'reversal' | 'kickout' | 'tag' | 'taunt' | 'weapon' | 'down' | 'save' | 'humiliate' | 'celebrate' | 'drink' | 'low';

const LINES: Record<BanterEvent, readonly string[]> = {
  bighit: ['Stay down!', 'Feel that?!', 'Goodnight!', 'That one had your name on it!', 'Who wants some more?'],
  hit: ['Come on!', 'Is that all?', 'Wake up!', 'My ring!', 'Too easy!'],
  dodge: ['Too slow!', 'Missed me!', 'Nice try!', 'Over here!'],
  reversal: ['Not today!', 'I saw that coming!', 'Get off me!'],
  kickout: ['I am not done!', 'Not yet!', 'You will need more than that!'],
  tag: ['You take him!', 'He is all yours!', 'Get in there!', 'My turn!'],
  taunt: ['Make some noise!', 'Who is the best?!', 'Watch this!'],
  weapon: ['Look what I found!', 'This will hurt!', 'Say hello to my friend!'],
  down: ['Ugh... my back...', 'I cannot... feel...', 'Give me a second...'],
  save: ['Not on my watch!', 'Get off him!'],
  humiliate: ['Kiss the boot!', 'Somebody sweep him up!', 'Tell your friends about me!'],
  celebrate: ['This one is for you!', 'Great fight. Respect.', 'We did it!'],
  drink: ['Glug glug... ahh!', 'That hits the spot!'],
  low: ['Ref! Ref, did you see that?!', 'Oooof...'],
};

export function banter(event: BanterEvent): string {
  const lines = LINES[event];
  return lines[Math.floor(Math.random() * lines.length)];
}
