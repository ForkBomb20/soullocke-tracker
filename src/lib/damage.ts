import { getType, TypeData } from "./pokeapi";

const GENERATIONS = [
  "generation-i", "generation-ii", "generation-iii", "generation-iv",
  "generation-v", "generation-vi", "generation-vii", "generation-viii", "generation-ix",
];

const ALL_TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

// Gen-specific default games for learnset lookup
export const GEN_DEFAULT_GAMES: Record<number, string> = {
  1: "red-blue", 2: "gold-silver", 3: "ruby-sapphire", 4: "diamond-pearl",
  5: "black-white", 6: "x-y", 7: "sun-moon", 8: "sword-shield", 9: "scarlet-violet",
};

const typeChartCache: Record<number, Record<string, number>> = {};

export async function getTypeChart(gen: number): Promise<Record<string, number>> {
  if (typeChartCache[gen]) return typeChartCache[gen];

  const allTypeData = await Promise.all(ALL_TYPES.map((t) => getType(t)));
  const genIndex = gen - 1;
  const chart: Record<string, number> = {};

  for (const typeData of allTypeData) {
    const atkType = typeData.name;
    let dr = typeData.damage_relations;

    for (const past of typeData.past_damage_relations || []) {
      const pastGenIndex = GENERATIONS.indexOf(past.generation.name);
      if (genIndex <= pastGenIndex) {
        dr = past.damage_relations;
        break;
      }
    }

    for (const t of dr.double_damage_to) chart[`${atkType}:${t.name}`] = 2.0;
    for (const t of dr.half_damage_to) chart[`${atkType}:${t.name}`] = 0.5;
    for (const t of dr.no_damage_to) chart[`${atkType}:${t.name}`] = 0.0;
  }

  typeChartCache[gen] = chart;
  return chart;
}

export function getEffectiveness(moveType: string, defTypes: string[], chart: Record<string, number>): number {
  let mult = 1.0;
  for (const defType of defTypes) {
    const key = `${moveType}:${defType}`;
    mult *= chart[key] ?? 1.0;
  }
  return mult;
}

interface StatBlock {
  hp: number; attack: number; defense: number;
  "special-attack": number; "special-defense": number; speed: number;
}

export function computeStats(baseStats: StatBlock, level: number, gen: number): StatBlock {
  if (gen <= 2) return computeStatsGen12(baseStats, level);
  return computeStatsGen3Plus(baseStats, level);
}

function computeStatsGen12(base: StatBlock, level: number): StatBlock {
  const calcHP = (b: number) => Math.floor(((b + 15) * 2 + Math.floor(Math.sqrt(65535) / 4)) * level / 100) + level + 10;
  const calcStat = (b: number) => Math.floor(((b + 15) * 2 + Math.floor(Math.sqrt(65535) / 4)) * level / 100) + 5;

  return {
    hp: calcHP(base.hp),
    attack: calcStat(base.attack),
    defense: calcStat(base.defense),
    "special-attack": calcStat(base["special-attack"]),
    "special-defense": calcStat(base["special-defense"]),
    speed: calcStat(base.speed),
  };
}

function computeStatsGen3Plus(base: StatBlock, level: number): StatBlock {
  // 31 IVs, 0 EVs, neutral nature
  const calcHP = (b: number) => Math.floor((2 * b + 31) * level / 100) + level + 10;
  const calcStat = (b: number) => Math.floor((Math.floor((2 * b + 31) * level / 100) + 5) * 1.0);

  return {
    hp: calcHP(base.hp),
    attack: calcStat(base.attack),
    defense: calcStat(base.defense),
    "special-attack": calcStat(base["special-attack"]),
    "special-defense": calcStat(base["special-defense"]),
    speed: calcStat(base.speed),
  };
}

function pokeRound(n: number): number {
  return n % 1 > 0.5 ? Math.ceil(n) : Math.floor(n);
}

export interface MoveCalcInput {
  name: string;
  type: string;
  category: string; // "physical" | "special" | "status"
  power: number;
}

export interface DamageResult {
  move: string;
  minDamage: number;
  maxDamage: number;
  minPct: number;
  maxPct: number;
  effectiveness: number;
}

export function calculateMoveDamage(
  move: MoveCalcInput,
  atkStats: StatBlock,
  defStats: StatBlock,
  atkTypes: string[],
  defTypes: string[],
  level: number,
  gen: number,
  typeChart: Record<string, number>,
): DamageResult | null {
  if (move.category === "status" || !move.power) return null;

  const effectiveness = getEffectiveness(move.type, defTypes, typeChart);
  if (effectiveness === 0) {
    return { move: move.name, minDamage: 0, maxDamage: 0, minPct: 0, maxPct: 0, effectiveness: 0 };
  }

  let atk: number, def: number;

  if (gen <= 3) {
    // Gen 1-3: physical/special determined by type
    const physicalTypes = ["normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel"];
    const isPhysical = physicalTypes.includes(move.type);
    atk = isPhysical ? atkStats.attack : atkStats["special-attack"];
    def = isPhysical ? defStats.defense : defStats["special-defense"];
  } else {
    atk = move.category === "physical" ? atkStats.attack : atkStats["special-attack"];
    def = move.category === "physical" ? defStats.defense : defStats["special-defense"];
  }

  const stab = atkTypes.includes(move.type) ? 1.5 : 1.0;

  if (gen <= 2) {
    return calcDamageGen12(move, atk, def, level, stab, effectiveness, defStats.hp, defTypes, typeChart);
  } else if (gen <= 4) {
    return calcDamageGen34(move, atk, def, level, stab, effectiveness, defStats.hp, defTypes, typeChart);
  } else {
    return calcDamageGen5Plus(move, atk, def, level, stab, effectiveness, defStats.hp, defTypes, typeChart);
  }
}

function calcDamageGen12(
  move: MoveCalcInput, atk: number, def: number, level: number,
  stab: number, effectiveness: number, defHP: number,
  defTypes: string[], typeChart: Record<string, number>,
): DamageResult {
  const base = Math.floor(Math.floor(Math.floor(2 * level / 5 + 2) * atk * move.power / def) / 50) + 2;
  const afterStab = Math.floor(base * stab);

  // Apply type effectiveness per type with floor between
  let minDmg = afterStab;
  let maxDmg = afterStab;
  for (const defType of defTypes) {
    const eff = typeChart[`${move.type}:${defType}`] ?? 1.0;
    minDmg = Math.floor(minDmg * eff);
    maxDmg = Math.floor(maxDmg * eff);
  }

  // Random factor: 217-255 / 255
  const finalMin = Math.floor(minDmg * 217 / 255);
  const finalMax = minDmg; // max roll = no random reduction in gen 1-2

  return {
    move: move.name,
    minDamage: finalMin,
    maxDamage: finalMax,
    minPct: (finalMin / defHP) * 100,
    maxPct: (finalMax / defHP) * 100,
    effectiveness,
  };
}

function calcDamageGen34(
  move: MoveCalcInput, atk: number, def: number, level: number,
  stab: number, effectiveness: number, defHP: number,
  defTypes: string[], typeChart: Record<string, number>,
): DamageResult {
  const base = Math.floor(Math.floor(Math.floor(2 * level / 5 + 2) * atk * move.power / def) / 50) + 2;

  // Random first (85-100 / 100)
  const afterRandMin = Math.floor(base * 85 / 100);
  const afterRandMax = base;

  const afterStabMin = Math.floor(afterRandMin * stab);
  const afterStabMax = Math.floor(afterRandMax * stab);

  // Type effectiveness per type with floor
  let minDmg = afterStabMin;
  let maxDmg = afterStabMax;
  for (const defType of defTypes) {
    const eff = typeChart[`${move.type}:${defType}`] ?? 1.0;
    minDmg = Math.floor(minDmg * eff);
    maxDmg = Math.floor(maxDmg * eff);
  }

  return {
    move: move.name,
    minDamage: minDmg,
    maxDamage: maxDmg,
    minPct: (minDmg / defHP) * 100,
    maxPct: (maxDmg / defHP) * 100,
    effectiveness,
  };
}

function calcDamageGen5Plus(
  move: MoveCalcInput, atk: number, def: number, level: number,
  stab: number, effectiveness: number, defHP: number,
  defTypes: string[], typeChart: Record<string, number>,
): DamageResult {
  const base = Math.floor(Math.floor(Math.floor(2 * level / 5 + 2) * atk * move.power / def) / 50) + 2;

  // Random (85-100 / 100)
  const afterRandMin = Math.floor(base * 85 / 100);
  const afterRandMax = base;

  // STAB with pokeRound
  const afterStabMin = pokeRound(afterRandMin * stab);
  const afterStabMax = pokeRound(afterRandMax * stab);

  // Type effectiveness per type with floor
  let minDmg = afterStabMin;
  let maxDmg = afterStabMax;
  for (const defType of defTypes) {
    const eff = typeChart[`${move.type}:${defType}`] ?? 1.0;
    minDmg = Math.floor(minDmg * eff);
    maxDmg = Math.floor(maxDmg * eff);
  }

  return {
    move: move.name,
    minDamage: minDmg,
    maxDamage: maxDmg,
    minPct: (minDmg / defHP) * 100,
    maxPct: (maxDmg / defHP) * 100,
    effectiveness,
  };
}
