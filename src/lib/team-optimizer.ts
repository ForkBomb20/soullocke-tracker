import { getPokemon, type PokemonData } from "./pokeapi";
import { getTypeChart, getEffectiveness } from "./damage";

const ALL_TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

// Ability tiers for scoring
const ABILITY_TIERS: Record<string, number> = {
  "intimidate": 8, "levitate": 8, "magic-guard": 8, "regenerator": 8,
  "speed-boost": 8, "multiscale": 8, "sturdy": 6,
  "adaptability": 5, "huge-power": 5, "pure-power": 5, "drizzle": 5,
  "drought": 5, "natural-cure": 5, "technician": 5, "moxie": 5,
  "guts": 3, "thick-fat": 3, "flash-fire": 3, "water-absorb": 3,
  "volt-absorb": 3, "iron-fist": 3, "serene-grace": 3, "marvel-scale": 3,
  "poison-heal": 5, "magic-bounce": 5, "prankster": 5, "protean": 5,
  "truant": -3, "slow-start": -3, "defeatist": -3, "stall": -3,
};

export interface EncounterGroup {
  soulLink: string | null;
  pokemon: PokemonSlot[];
}

export interface PokemonSlot {
  id: string;
  speciesId: number;
  nickname: string;
  playerId: string;
  data?: PokemonData;
}

export interface PlayerConfig {
  id: string;
  name: string;
  skillWeight: number; // 0.0 to 1.0, higher = more skilled (can accept worse pokemon)
}

export interface TeamResult {
  selectedGroups: EncounterGroup[];
  totalScore: number;
  playerScores: Record<string, number>;
  breakdown: ScoreBreakdown;
}

export interface ScoreBreakdown {
  defensiveCoverage: Record<string, number>;
  offensiveCoverage: Record<string, number>;
  roleBalance: Record<string, number>;
  abilityScore: Record<string, number>;
  bstScore: Record<string, number>;
  balancePenalty: number;
}

type Role = "physical-attacker" | "special-attacker" | "physical-wall" | "special-wall" | "speed-demon" | "tank" | "support";

function classifyRole(stats: Record<string, number>): Role[] {
  const roles: Role[] = [];
  const atk = stats["attack"] || 0;
  const spa = stats["special-attack"] || 0;
  const def = stats["defense"] || 0;
  const spd = stats["special-defense"] || 0;
  const hp = stats["hp"] || 0;
  const spe = stats["speed"] || 0;
  const bst = atk + spa + def + spd + hp + spe;

  if (atk >= 100 && atk > spa + 20) roles.push("physical-attacker");
  if (spa >= 100 && spa > atk + 20) roles.push("special-attacker");
  if (atk >= 90 && spa >= 90) { roles.push("physical-attacker"); roles.push("special-attacker"); }
  if (def >= 100 && hp >= 80) roles.push("physical-wall");
  if (spd >= 100 && hp >= 80) roles.push("special-wall");
  if (spe >= 110 && (atk >= 80 || spa >= 80)) roles.push("speed-demon");
  if (hp >= 90 && def >= 80 && spd >= 80 && (atk >= 80 || spa >= 80)) roles.push("tank");
  if (roles.length === 0) roles.push("support");

  return roles;
}

function scoreDefensiveCoverage(team: PokemonData[], gen: number, typeChart: Record<string, number>): number {
  let score = 0;

  for (const atkType of ALL_TYPES) {
    let resistCount = 0;
    let hasImmunity = false;
    let weakCount = 0;

    for (const poke of team) {
      const defTypes = poke.types.map((t) => t.type.name);
      const eff = getEffectiveness(atkType, defTypes, typeChart);
      if (eff === 0) { hasImmunity = true; resistCount++; }
      else if (eff < 1) resistCount++;
      else if (eff > 1) weakCount++;
    }

    if (resistCount === 0 && !hasImmunity) score -= 10;
    else if (resistCount >= 2) score += 2;
    if (hasImmunity) score += 5;
    if (weakCount >= 3) score -= 8 * (weakCount - 2);
  }

  return score;
}

function scoreOffensiveCoverage(team: PokemonData[], typeChart: Record<string, number>): number {
  let score = 0;

  // Use STAB types for offensive coverage
  const teamStabTypes = new Set<string>();
  for (const poke of team) {
    for (const t of poke.types) {
      teamStabTypes.add(t.type.name);
    }
  }

  for (const defType of ALL_TYPES) {
    let hitsSuper = 0;
    for (const stabType of teamStabTypes) {
      const eff = typeChart[`${stabType}:${defType}`] ?? 1.0;
      if (eff >= 2) hitsSuper++;
    }

    if (hitsSuper === 0) score -= 5;
    else if (hitsSuper >= 2) score += 1;
  }

  return score;
}

function scoreRoleBalance(team: PokemonData[]): number {
  let score = 0;
  const roleCounts: Record<Role, number> = {
    "physical-attacker": 0, "special-attacker": 0,
    "physical-wall": 0, "special-wall": 0,
    "speed-demon": 0, "tank": 0, "support": 0,
  };

  for (const poke of team) {
    const stats = Object.fromEntries(poke.stats.map((s) => [s.stat.name, s.base_stat]));
    const roles = classifyRole(stats);
    for (const role of roles) roleCounts[role]++;
  }

  // Must-haves
  if (roleCounts["physical-attacker"] === 0) score -= 8;
  if (roleCounts["special-attacker"] === 0) score -= 8;
  if (!team.some((p) => p.stats.find((s) => s.stat.name === "defense")!.base_stat >= 90)) score -= 8;
  if (!team.some((p) => p.stats.find((s) => s.stat.name === "special-defense")!.base_stat >= 90)) score -= 8;
  if (!team.some((p) => p.stats.find((s) => s.stat.name === "speed")!.base_stat >= 100)) score -= 5;

  return score;
}

function scoreAbilities(team: PokemonData[]): number {
  let score = 0;
  for (const poke of team) {
    // Take best ability score (assuming player picks the best one)
    let bestAbility = 1; // default C-tier
    for (const a of poke.abilities) {
      const tier = ABILITY_TIERS[a.ability.name] ?? 1;
      bestAbility = Math.max(bestAbility, tier);
    }
    score += bestAbility;
  }
  return score;
}

function scoreBST(team: PokemonData[]): number {
  let score = 0;
  for (const poke of team) {
    const bst = poke.stats.reduce((sum, s) => sum + s.base_stat, 0);
    score += (bst - 400) / 20;
  }
  return score;
}

function scoreDeathRisk(team: PokemonData[], typeChart: Record<string, number>): number {
  let score = 0;
  const commonOffensive = ["ground", "ice", "rock", "fire", "water", "electric"];

  for (const poke of team) {
    const defTypes = poke.types.map((t) => t.type.name);
    for (const atkType of commonOffensive) {
      const eff = getEffectiveness(atkType, defTypes, typeChart);
      if (eff >= 4) score -= 3;
    }
  }
  return score;
}

function scorePlayerTeam(team: PokemonData[], gen: number, typeChart: Record<string, number>): number {
  if (team.length === 0) return 0;
  return (
    scoreDefensiveCoverage(team, gen, typeChart) +
    scoreOffensiveCoverage(team, typeChart) +
    scoreRoleBalance(team) +
    scoreAbilities(team) +
    scoreBST(team) +
    scoreDeathRisk(team, typeChart)
  );
}

function scoreGroupSelection(
  groups: EncounterGroup[],
  players: PlayerConfig[],
  gen: number,
  typeChart: Record<string, number>,
): { total: number; perPlayer: Record<string, number> } {
  // Build per-player teams from selected groups
  const playerTeams: Record<string, PokemonData[]> = {};
  for (const p of players) playerTeams[p.id] = [];

  for (const group of groups) {
    for (const slot of group.pokemon) {
      if (slot.data && playerTeams[slot.playerId]) {
        playerTeams[slot.playerId].push(slot.data);
      }
    }
  }

  const perPlayer: Record<string, number> = {};
  for (const p of players) {
    perPlayer[p.id] = scorePlayerTeam(playerTeams[p.id], gen, typeChart);
  }

  // Weighted scoring: skilled players accept lower scores
  // Final = min(weighted_scores) + 0.3 * avg(weighted_scores)
  const weightedScores = players.map((p) => {
    const raw = perPlayer[p.id];
    // Skill weight reduces how much a low score hurts (good players tolerate worse teams)
    const penalty = 1.0 - p.skillWeight * 0.4; // 0 skill = full weight, 1.0 skill = 60% weight
    return raw * penalty;
  });

  const minScore = Math.min(...weightedScores);
  const avgScore = weightedScores.reduce((a, b) => a + b, 0) / weightedScores.length;
  const total = minScore + 0.3 * avgScore;

  return { total, perPlayer };
}

export async function optimizeTeam(
  availableGroups: EncounterGroup[],
  players: PlayerConfig[],
  gen: number,
): Promise<TeamResult> {
  // Fetch Pokemon data for all slots
  for (const group of availableGroups) {
    await Promise.all(
      group.pokemon.map(async (slot) => {
        try {
          slot.data = await getPokemon(slot.speciesId.toString());
        } catch { /* skip if fetch fails */ }
      })
    );
  }

  const typeChart = await getTypeChart(gen);

  // If <= 6 groups, select all
  if (availableGroups.length <= 6) {
    const { total, perPlayer } = scoreGroupSelection(availableGroups, players, gen, typeChart);
    return {
      selectedGroups: availableGroups,
      totalScore: total,
      playerScores: perPlayer,
      breakdown: buildBreakdown(availableGroups, players, gen, typeChart),
    };
  }

  // Optimization: try combinations
  // For small pools (<=12), brute force C(n, 6)
  // For larger pools, use greedy + local search
  let bestGroups: EncounterGroup[];
  if (availableGroups.length <= 12) {
    bestGroups = bruteForce(availableGroups, players, gen, typeChart);
  } else {
    bestGroups = greedyWithLocalSearch(availableGroups, players, gen, typeChart);
  }

  const { total, perPlayer } = scoreGroupSelection(bestGroups, players, gen, typeChart);
  return {
    selectedGroups: bestGroups,
    totalScore: total,
    playerScores: perPlayer,
    breakdown: buildBreakdown(bestGroups, players, gen, typeChart),
  };
}

function bruteForce(
  groups: EncounterGroup[],
  players: PlayerConfig[],
  gen: number,
  typeChart: Record<string, number>,
): EncounterGroup[] {
  const n = groups.length;
  const k = Math.min(6, n);
  let bestScore = -Infinity;
  let bestCombo: number[] = [];

  // Generate all C(n, k) combinations
  const combo: number[] = [];
  function search(start: number) {
    if (combo.length === k) {
      const selected = combo.map((i) => groups[i]);
      const { total } = scoreGroupSelection(selected, players, gen, typeChart);
      if (total > bestScore) {
        bestScore = total;
        bestCombo = [...combo];
      }
      return;
    }
    for (let i = start; i < n; i++) {
      combo.push(i);
      search(i + 1);
      combo.pop();
    }
  }
  search(0);

  return bestCombo.map((i) => groups[i]);
}

function greedyWithLocalSearch(
  groups: EncounterGroup[],
  players: PlayerConfig[],
  gen: number,
  typeChart: Record<string, number>,
): EncounterGroup[] {
  // Greedy: pick best single, then best addition, etc.
  const selected: EncounterGroup[] = [];
  const remaining = new Set(groups.map((_, i) => i));

  while (selected.length < 6 && remaining.size > 0) {
    let bestIdx = -1;
    let bestScore = -Infinity;

    for (const idx of remaining) {
      const candidate = [...selected, groups[idx]];
      const { total } = scoreGroupSelection(candidate, players, gen, typeChart);
      if (total > bestScore) {
        bestScore = total;
        bestIdx = idx;
      }
    }

    if (bestIdx >= 0) {
      selected.push(groups[bestIdx]);
      remaining.delete(bestIdx);
    } else break;
  }

  // Local search: try swapping each selected with each remaining
  let improved = true;
  while (improved) {
    improved = false;
    const currentScore = scoreGroupSelection(selected, players, gen, typeChart).total;

    for (let i = 0; i < selected.length; i++) {
      for (const idx of remaining) {
        const candidate = [...selected];
        const removedIdx = groups.indexOf(selected[i]);
        candidate[i] = groups[idx];
        const { total } = scoreGroupSelection(candidate, players, gen, typeChart);
        if (total > currentScore + 0.5) {
          remaining.delete(idx);
          remaining.add(removedIdx);
          selected[i] = groups[idx];
          improved = true;
          break;
        }
      }
      if (improved) break;
    }
  }

  return selected;
}

function buildBreakdown(
  groups: EncounterGroup[],
  players: PlayerConfig[],
  gen: number,
  typeChart: Record<string, number>,
): ScoreBreakdown {
  const breakdown: ScoreBreakdown = {
    defensiveCoverage: {},
    offensiveCoverage: {},
    roleBalance: {},
    abilityScore: {},
    bstScore: {},
    balancePenalty: 0,
  };

  const playerTeams: Record<string, PokemonData[]> = {};
  for (const p of players) playerTeams[p.id] = [];
  for (const group of groups) {
    for (const slot of group.pokemon) {
      if (slot.data && playerTeams[slot.playerId]) {
        playerTeams[slot.playerId].push(slot.data);
      }
    }
  }

  for (const p of players) {
    const team = playerTeams[p.id];
    breakdown.defensiveCoverage[p.id] = scoreDefensiveCoverage(team, gen, typeChart);
    breakdown.offensiveCoverage[p.id] = scoreOffensiveCoverage(team, typeChart);
    breakdown.roleBalance[p.id] = scoreRoleBalance(team);
    breakdown.abilityScore[p.id] = scoreAbilities(team);
    breakdown.bstScore[p.id] = scoreBST(team);
  }

  const scores = players.map((p) =>
    (breakdown.defensiveCoverage[p.id] || 0) +
    (breakdown.offensiveCoverage[p.id] || 0) +
    (breakdown.roleBalance[p.id] || 0) +
    (breakdown.abilityScore[p.id] || 0) +
    (breakdown.bstScore[p.id] || 0)
  );
  const maxDiff = Math.max(...scores) - Math.min(...scores);
  breakdown.balancePenalty = maxDiff > 30 ? -(maxDiff - 30) : 0;

  return breakdown;
}
