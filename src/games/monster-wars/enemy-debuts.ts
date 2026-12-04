type CampaignDifficulty='easy'|'normal'|'hard'|'hardest'|'inferno';

const difficultyRank: Record<CampaignDifficulty, number> = {
  easy: 0, normal: 1, hard: 2, hardest: 3, inferno: 4,
};

// Names that still lack runtime IDs are design keys, scoped to this table.
export const enemyDebuts = [
  ['K01','easy',1], ['K03','easy',1], ['K04','easy',2], ['K06','easy',2],
  ['K27','easy',3], ['K28','easy',4], ['K29','easy',7], ['K11','easy',9],
  ['K14','easy',10], ['K15','easy',10], ['K10','easy',11], ['K08','easy',11],
  ['K13','easy',12], ['K12','easy',13], ['K16','easy',14],
  ['R01','easy',17], ['R02','easy',17], ['R03','easy',17],
  ['R04','easy',18], ['R05','easy',18], ['R07','easy',19], ['R10','easy',21],
  ['K30','easy',23], ['K31','easy',23], ['ヴァルネック','easy',25], ['スパイノス','easy',25],
  ['R11','easy',27], ['B01','easy',30],
  ['R06','normal',19], ['クリスタルガ','normal',25], ['R12','normal',26], ['エアメデュラ','normal',27],
  ['R15','hard',22], ['R16','hard',29], ['シールドロン','hard',29], ['B02','hard',30],
  ['サイバーワイバー','hard',31], ['バイオジャガー','hard',36],
  ['バイオピラー','hardest',31], ['レジストライカー','hardest',34],
  ['K22','easy',15,true], ['K21','easy',16,true], ['R18','easy',24,true],
  ['R17','easy',26,true], ['B03','easy',32,true], ['B04','easy',40,true],
  ['R19','normal',28,true], ['K23','hard',35,true], ['K26','hard',37,true], ['R20','hardest',38,true],
] as const satisfies readonly (readonly [string, CampaignDifficulty, number, true?])[];

const debuts = new Map<string, (typeof enemyDebuts)[number]>(enemyDebuts.map(row => [row[0], row]));

export function canEnemyAppear(key: string, difficulty: CampaignDifficulty, mission: number): boolean {
  const debut = debuts.get(key);
  return !!debut && Number.isInteger(mission) && mission >= debut[2] && mission <= 40
    && difficultyRank[difficulty] >= difficultyRank[debut[1]];
}

type Encounter = {
  initial: readonly {id: string; model: string}[];
  waves: readonly {id: string; model: string}[];
  generated: readonly string[];
  targets: readonly string[];
};

// Report invalid data before play. Never remove a unit or an objective.
export function validateEnemyEncounter(difficulty: CampaignDifficulty, mission: number, encounter: Encounter): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const {id, model} of [...encounter.initial, ...encounter.waves]) {
    if (ids.has(id)) issues.push('Duplicate enemy entity: ' + id);
    ids.add(id);
    if (!canEnemyAppear(model, difficulty, mission)) issues.push('Enemy unavailable: ' + id + ' (' + model + ')');
  }
  for (const model of encounter.generated) {
    if (!canEnemyAppear(model, difficulty, mission)) issues.push('Generated enemy unavailable: ' + model);
  }
  for (const target of encounter.targets) {
    if (!ids.has(target)) issues.push('Missing objective: ' + target);
  }
  return issues;
}
