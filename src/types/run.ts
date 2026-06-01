export type PokemonLocation = "team" | "box" | "grave" | "daycare";

export type StatusCondition = "none" | "burned" | "frozen" | "paralyzed" | "poisoned" | "asleep";

export interface Pokemon {
  id: string;
  speciesId: number;
  nickname: string;
  playerId: string;
  locationId: string;
  location: PokemonLocation;
  soulLink?: string; // UUID shared by linked partners
  killedBy?: string; // player name who caused the death
  level?: number;
  nature?: string;
  ability?: string;
  notes?: string;
  caughtAt?: number; // timestamp
}

export interface FailedCatch {
  id: string;
  playerId: string;
  locationId: string;
  timestamp: number;
}

export interface LocationEntry {
  id: string;
  name: string;
  order: number;
}

export interface Player {
  id: string;
  name: string;
  color: string;
}

export interface Run {
  id: string;
  name: string;
  region: string;
  game: string;
  createdAt: number;
  players: Record<string, Player>;
  locations: Record<string, LocationEntry>;
  pokemon: Record<string, Pokemon>;
  failedCatches?: Record<string, FailedCatch>;
}

export const REGIONS = [
  "kanto",
  "johto",
  "hoenn",
  "sinnoh",
  "unova",
  "kalos",
  "alola",
  "galar",
  "paldea",
] as const;

export type Region = (typeof REGIONS)[number];

export const GAMES: Record<Region, string[]> = {
  kanto: ["red", "blue", "yellow", "firered", "leafgreen", "lets-go-pikachu", "lets-go-eevee"],
  johto: ["gold", "silver", "crystal", "heartgold", "soulsilver"],
  hoenn: ["ruby", "sapphire", "emerald", "omega-ruby", "alpha-sapphire"],
  sinnoh: ["diamond", "pearl", "platinum", "brilliant-diamond", "shining-pearl"],
  unova: ["black", "white", "black-2", "white-2"],
  kalos: ["x", "y"],
  alola: ["sun", "moon", "ultra-sun", "ultra-moon"],
  galar: ["sword", "shield"],
  paldea: ["scarlet", "violet"],
};
