const BASE_URL = "https://pokeapi.co/api/v2";

const cache = new Map<string, unknown>();

async function fetchCached<T>(url: string): Promise<T> {
  if (cache.has(url)) return cache.get(url) as T;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`PokeAPI ${res.status}: ${url}`);
  const data = await res.json();
  cache.set(url, data);
  return data as T;
}

export async function getPokemon(name: string) {
  return fetchCached<PokemonData>(`${BASE_URL}/pokemon/${name.toLowerCase()}`);
}

export async function getSpecies(name: string) {
  return fetchCached<SpeciesData>(`${BASE_URL}/pokemon-species/${name.toLowerCase()}`);
}

export async function getMove(name: string) {
  return fetchCached<MoveData>(`${BASE_URL}/move/${name.toLowerCase()}`);
}

export async function getType(name: string) {
  return fetchCached<TypeData>(`${BASE_URL}/type/${name.toLowerCase()}`);
}

export async function getGrowthRate(id: number) {
  return fetchCached<GrowthRateData>(`${BASE_URL}/growth-rate/${id}`);
}

export async function getEvolutionChain(url: string) {
  return fetchCached<EvolutionChainData>(url);
}

export async function getAbility(url: string) {
  return fetchCached<AbilityData>(url);
}

export async function searchPokemon(query: string): Promise<{ name: string; id: number }[]> {
  if (!query || query.length < 2) return [];
  const list = await fetchCached<{ results: { name: string; url: string }[] }>(
    `${BASE_URL}/pokemon?limit=1025`
  );
  const lower = query.toLowerCase();
  return list.results
    .filter((p) => p.name.includes(lower))
    .slice(0, 10)
    .map((p) => ({
      name: p.name,
      id: parseInt(p.url.split("/").filter(Boolean).pop()!),
    }));
}

export async function searchMoves(query: string): Promise<string[]> {
  if (!query || query.length < 2) return [];
  const list = await fetchCached<{ results: { name: string }[] }>(
    `${BASE_URL}/move?limit=1000`
  );
  const lower = query.toLowerCase();
  return list.results
    .filter((m) => m.name.includes(lower))
    .slice(0, 15)
    .map((m) => m.name);
}

// Type definitions for API responses
export interface PokemonData {
  id: number;
  name: string;
  types: { slot: number; type: { name: string } }[];
  stats: { base_stat: number; stat: { name: string } }[];
  abilities: { ability: { name: string; url: string }; is_hidden: boolean }[];
  sprites: { front_default: string | null };
  moves: {
    move: { name: string; url: string };
    version_group_details: {
      level_learned_at: number;
      move_learn_method: { name: string };
      version_group: { name: string };
    }[];
  }[];
  past_types?: { generation: { name: string }; types: { slot: number; type: { name: string } }[] }[];
  species: { name: string; url: string };
}

export interface SpeciesData {
  id: number;
  name: string;
  generation: { name: string };
  growth_rate: { name: string; url: string };
  evolution_chain: { url: string };
  genera: { genus: string; language: { name: string } }[];
  flavor_text_entries: { flavor_text: string; language: { name: string }; version: { name: string } }[];
  varieties: { is_default: boolean; pokemon: { name: string; url: string } }[];
  capture_rate: number;
}

export interface MoveData {
  id: number;
  name: string;
  type: { name: string };
  damage_class: { name: string };
  power: number | null;
  accuracy: number | null;
  pp: number;
  effect_entries: { effect: string; short_effect: string; language: { name: string } }[];
  flavor_text_entries: { flavor_text: string; language: { name: string }; version_group: { name: string } }[];
  past_values: { accuracy: number | null; power: number | null; pp: number | null; type: { name: string } | null; generation: { name: string } }[];
}

export interface TypeData {
  name: string;
  damage_relations: DamageRelations;
  past_damage_relations?: { generation: { name: string }; damage_relations: DamageRelations }[];
}

interface DamageRelations {
  double_damage_to: { name: string }[];
  half_damage_to: { name: string }[];
  no_damage_to: { name: string }[];
  double_damage_from: { name: string }[];
  half_damage_from: { name: string }[];
  no_damage_from: { name: string }[];
}

export interface GrowthRateData {
  id: number;
  name: string;
  levels: { level: number; experience: number }[];
}

export interface EvolutionChainData {
  chain: EvolutionNode;
}

export interface EvolutionNode {
  species: { name: string; url: string };
  evolution_details: EvolutionDetail[];
  evolves_to: EvolutionNode[];
}

export interface EvolutionDetail {
  trigger: { name: string };
  min_level: number | null;
  item: { name: string } | null;
  held_item: { name: string } | null;
  min_happiness: number | null;
  time_of_day: string;
  location: { name: string } | null;
  trade_species: { name: string } | null;
}

export interface AbilityData {
  name: string;
  effect_entries: { effect: string; short_effect: string; language: { name: string } }[];
}
