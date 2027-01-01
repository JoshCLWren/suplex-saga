import { gameState } from '../../systems/gameState';
import { gymStandings } from '../../systems/gymStandings';

/** Native disclosure keeps the ordinary booking list near the top on a small screen. */
export function renderGymStandings(host: HTMLElement): void {
  const rows = gymStandings(gameState.getRankings());
  const player = rows.find((row) => row.isPlayer);
  if (!player) {
    host.replaceChildren();
    return;
  }
  const disclosure = document.createElement('details');
  disclosure.className = 'gym-standings';
  const summary = document.createElement('summary');
  summary.dataset.gymStandings = 'true';
  summary.textContent =
    'Gym standings · ' + (player.tied ? 'Tied #' : '#') + player.place + ' · ' + player.points + ' pts';

  const table = document.createElement('table');
  table.setAttribute('aria-label', 'First-gym singles standings');
  const head = document.createElement('thead');
  const header = document.createElement('tr');
  for (const title of ['Rank', 'Wrestler', 'W–L', 'Pts']) {
    const cell = document.createElement('th');
    cell.setAttribute('scope', 'col');
    cell.textContent = title;
    header.append(cell);
  }
  head.append(header);
  const body = document.createElement('tbody');
  for (const row of rows) {
    const line = document.createElement('tr');
    line.dataset.gymStanding = row.id;
    line.dataset.gymPlace = String(row.place);
    if (row.isPlayer) line.className = 'gym-standing-player';
    for (const text of [
      (row.tied ? 'T-' : '') + row.place,
      row.name + (row.isPlayer ? ' (You)' : ''),
      row.wins + '–' + row.losses,
      String(row.points),
    ]) {
      const cell = document.createElement('td');
      cell.textContent = text;
      line.append(cell);
    }
    body.append(line);
  }
  table.append(head, body);
  disclosure.append(summary, table);
  if (gameState.data.gymRecentRivalResults?.length) {
    const caption = document.createElement('p');
    caption.textContent = 'Other bouts since your match';
    const results = document.createElement('ul');
    for (const result of gameState.data.gymRecentRivalResults) {
      const row = document.createElement('li');
      row.textContent = result;
      results.append(row);
    }
    disclosure.append(caption, results);
  }
  host.replaceChildren(disclosure);
}
