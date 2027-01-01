import { gymGoalReward, earnedGymBenefits } from './gymBenefits';
import { gameState } from '../../systems/gameState';

/** One reachable goal, automatically rewards the existing match/training event. No reroll button. */
export function renderGymGoal(host: HTMLElement): void {
  const { good } = gameState.ensureGoalOffer();
  const heading = document.createElement('h2');
  heading.className = 'fight-head';
  heading.textContent = 'CAREER GOAL';
  const target = document.createElement('p');
  target.dataset.gymGoal = good.kind;
  target.textContent = good.title + ' · ' + good.progress + '/' + good.target;
  const description = document.createElement('p');
  description.textContent =
    good.kind === 'train_sets' && gameState.data.gym
      ? 'Complete ' + good.target + ' coach practices (one between matches).'
      : good.description;
  const reward = document.createElement('p');
  reward.textContent = 'Reward: ' + gymGoalReward(good);
  const count = document.createElement('p');
  count.textContent = 'Goals completed: ' + gameState.data.goalsCompleted;
  const benefits = document.createElement('p');
  benefits.textContent = earnedGymBenefits(gameState.data);
  const reputation = document.createElement('p');
  const { face, heel } = gameState.getMoralityInfo();
  reputation.textContent = `Face (sportsmanship) ${face}/100 · Heel (rule-breaking) ${heel}/100`;
  const explanation = document.createElement('p');
  explanation.textContent =
    'Goals reward automatically. Conduct shapes post-match behavior; cheating costs popularity and can reduce pay.';
  host.replaceChildren(heading, target, description, reward, count, benefits, reputation, explanation);
  const last = gameState.data.recentNews.find((news) => news.startsWith('GOAL COMPLETE:'));
  if (last) {
    const receipt = document.createElement('p');
    receipt.className = 'gym-goal-complete';
    receipt.setAttribute('role', 'status');
    receipt.textContent = last.replace('ALL STABLEMATES GAINED', 'YOU GAINED');
    host.append(receipt);
  }
}
