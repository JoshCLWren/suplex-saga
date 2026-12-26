/** Short things wrestlers shout in the ring. Shown in speech balloons between moves. */
export type BanterEvent =
  | 'bighit' | 'hit' | 'dodge' | 'reversal' | 'kickout' | 'tag' | 'taunt' | 'weapon' | 'down' | 'save' | 'humiliate' | 'celebrate' | 'drink' | 'low'
  | 'fightback' | 'stablemate' | 'even' | 'standover' | 'distract' | 'knux' | 'corner' | 'hangon' | 'assist' | 'breakup' | 'quit' | 'spooky';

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
  fightback: ['You want some?!', 'Big mistake!', 'Come here!', 'My turn!'],
  stablemate: ['Hey! I am on your side!', 'What was that for?!', 'Watch it, partner!'],
  even: ['Now we are even.', 'Do not do that again.'],
  standover: ['Stay down!', 'Thanks for the cash!', 'Pick on somebody your own size!'],
  distract: ['Ref! Ref! Look at this!', 'He pulled my jacket!', 'Are you blind?!', 'I want to file a complaint!'],
  knux: ['Take these. Hurry!', 'You did not get these from me.', 'Make it count!'],
  hangon: ['No! No! No!', 'Not today!', 'Let go of me!'],
  assist: ['Heave!', 'Out you go!', 'Get his legs!'],
  breakup: ['Leave him! He is mine!', 'Not so fast!', 'Break it up!'],
  corner: ['That is my boy!', 'Finish him!', 'Stick to the plan!', 'Now! Now!'],
  low: ['Ref! Ref, did you see that?!', 'Oooof...'],
  quit: ['I quit! I quit!', 'Enough! You win!', 'No more! No more!', 'Stop! I give up!'],
  spooky: ['Your soul is mine...', 'I have buried better men.', 'The grave is cold. Come and see.', 'Do you hear them whispering?', 'Death rides with me tonight.'],
};

export function banter(event: BanterEvent): string {
  const lines = LINES[event];
  return lines[Math.floor(Math.random() * lines.length)];
}
