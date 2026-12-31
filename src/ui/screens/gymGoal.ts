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
  description.textContent = good.description;
  const reward = document.createElement('p');
  reward.textContent = 'Reward: ' + good.rewardLabel.replace(' (ALL)', '') + ' · +' + good.faceDelta + ' FACE';
  const count = document.createElement('p');
  count.textContent = 'Goals completed: ' + gameState.data.goalsCompleted;
  host.replaceChildren(heading, target, description, reward, count);
  const last = gameState.data.recentNews.find((news) => news.startsWith('GOAL COMPLETE:'));
  if (last) {
    const receipt = document.createElement('p');
    receipt.className = 'gym-goal-complete';
    receipt.setAttribute('role', 'status');
    receipt.textContent = last;
    host.append(receipt);
  }
}
