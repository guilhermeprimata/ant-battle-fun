import type { AchievementData } from './schemas';

function tier(
  prefix: string,
  category: AchievementData['category'],
  metric: string,
  steps: [number, number][],
): AchievementData[] {
  return steps.map(([target, reward], i) => ({
    id: `ach_${prefix}_${i + 1}`,
    category,
    metric,
    target,
    reward,
  }));
}

/** 70 conquistas em 6 categorias (GDD 11). */
export const ACHIEVEMENTS: AchievementData[] = [
  // Combate (18)
  ...tier('kills', 'combat', 'kills', [[1, 10], [50, 10], [250, 15], [1000, 20], [5000, 35], [25000, 60]]),
  ...tier('wave', 'combat', 'maxWave', [[5, 10], [10, 15], [25, 20], [50, 35], [100, 50], [150, 65], [200, 80], [250, 100], [300, 100], [350, 100]]),
  ...tier('boss', 'combat', 'bossesKilled', [[1, 15], [5, 25], [20, 40], [50, 75]]),

  // Economia (12)
  ...tier('food', 'economy', 'totalFoodLog10', [[3, 10], [5, 15], [7, 25], [10, 40], [15, 60], [25, 100]]),
  ...tier('crumb', 'economy', 'crumbsCollected', [[1, 10], [25, 15], [100, 30], [500, 50]]),
  ...tier('upg', 'economy', 'upgradesDone', [[10, 10], [100, 25]]),

  // Colonia (14)
  ...tier('place', 'colony', 'antsPlaced', [[1, 10], [10, 15], [50, 30]]),
  ...tier('workers', 'colony', 'workers', [[1, 10], [10, 15], [25, 25], [50, 40]]),
  ...tier('chambers', 'colony', 'chambersBought', [[5, 10], [25, 20], [100, 40]]),
  ...tier('swarm', 'colony', 'swarms', [[1, 30], [3, 50], [10, 80]]),
  ...tier('research', 'colony', 'researchCount', [[1, 15]]),

  // Guerra (10)
  ...tier('warwin', 'war', 'warWins', [[1, 20], [5, 30], [15, 50], [30, 75]]),
  ...tier('terr', 'war', 'territories', [[1, 20], [5, 35], [10, 50], [20, 75], [25, 100], [30, 100]]),
  ...tier('trophy', 'war', 'trophies', [[3, 25]]),

  // Colecao (10)
  ...tier('queen', 'collection', 'queens', [[2, 20], [4, 35], [7, 60], [10, 100]]),
  ...tier('skin', 'collection', 'skins', [[1, 15], [5, 25], [15, 50], [30, 80]]),
  ...tier('res_many', 'collection', 'researchCount', [[10, 30], [25, 60]]),

  // Segredos (6)
  { id: 'ach_secret_1hp', category: 'secret', metric: 'closeCallWins', target: 1, reward: 50 },
  { id: 'ach_secret_sell', category: 'secret', metric: 'antsSold', target: 10, reward: 20 },
  { id: 'ach_secret_abil', category: 'secret', metric: 'abilitiesCast', target: 25, reward: 25 },
  { id: 'ach_secret_gems', category: 'secret', metric: 'gems', target: 1000, reward: 30 },
  { id: 'ach_secret_time', category: 'secret', metric: 'playTimeSec', target: 3600, reward: 35 },
  { id: 'ach_secret_evolve', category: 'secret', metric: 'evolvedAnts', target: 5, reward: 40 },
];
