// The moment after a win: a face salutes the crowd, a heel rubs it in.
import type { ResultsState } from './results';

export function rollPostMatchMoment(gs: ResultsState): {
  kind: 'celebration' | 'humiliation';
  title: string;
  description: string;
  moralityDelta: number;
  popDelta: number;
} {
  const isHeel = gs.data.morality < 0;
  if (isHeel) {
    const humiliations = [
      {
        title: 'POST-BELL CHAIR BEATDOWN!',
        description: 'You fold a steel chair over your fallen rival after the 3-count while the crowd rains down boos!',
        moralityDelta: -4,
        popDelta: -2,
      },
      {
        title: 'MOCKING FOOT-ON-CHEST POSE!',
        description: 'You plant a boot on your defeated opponent’s chest and trash-talk the front row!',
        moralityDelta: -3,
        popDelta: -1,
      },
      {
        title: 'RUTHLESS SPOTLIGHT STEAL!',
        description: 'You snatch the house mic and bury your rival’s entire stable in front of the cameras!',
        moralityDelta: -4,
        popDelta: -2,
      },
      {
        title: 'STOMP-OUT HUMILIATION!',
        description: 'You toss your defeated rival under the bottom rope and laugh as security scrambles!',
        moralityDelta: -5,
        popDelta: -2,
      },
    ];
    const pick = humiliations[Math.floor(Math.random() * humiliations.length)];
    gs.adjustMorality(pick.moralityDelta);
    gs.data.popularity = Math.max(0, gs.data.popularity + pick.popDelta);
    return { kind: 'humiliation', ...pick };
  }

  const celebrations = [
    {
      title: 'TURNBUCKLE CROWD SALUTE!',
      description: 'You climb the top turnbuckle and pump your fists as the entire arena chants your name!',
      moralityDelta: 3,
      popDelta: 3,
    },
    {
      title: 'RINGSIDE HIGH-FIVE LAP!',
      description: 'You slap hands with fans all around the guardrail in a pure babyface celebration!',
      moralityDelta: 4,
      popDelta: 4,
    },
    {
      title: 'RESPECTFUL HANDSHAKE!',
      description: 'You help your beaten opponent to their feet and shake hands — the crowd applauds!',
      moralityDelta: 5,
      popDelta: 3,
    },
    {
      title: 'PYRO VICTORY POSE-DOWN!',
      description: 'Gold sparks erupt behind you as you strike a championship pose center-ring!',
      moralityDelta: 2,
      popDelta: 4,
    },
  ];
  const pick = celebrations[Math.floor(Math.random() * celebrations.length)];
  gs.adjustMorality(pick.moralityDelta);
  gs.data.popularity += pick.popDelta;
  gs.checkPopularityTitleShots();
  return { kind: 'celebration', ...pick };
}
