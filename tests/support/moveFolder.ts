import bodySlam from '../fixtures/body_slam.json';

const entries: ReadonlyArray<readonly [string, unknown]> = [
  ['body_slam.json', bodySlam],
  ['ready_slam.json', { ...bodySlam, id: 'ready_slam', name: 'Ready Slam', status: 'ready' }],
];

export default entries;
