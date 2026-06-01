import { ref, set, get, update, remove, push, onValue, off } from "firebase/database";
import { getDb } from "./firebase";
import { v4 as uuidv4 } from "uuid";
import type { Run, Player, LocationEntry, Pokemon, PokemonLocation, FailedCatch } from "@/types/run";

export async function createRun(name: string, region: string, game: string, players: { name: string; color: string }[]): Promise<string> {
  const runId = uuidv4().slice(0, 8);
  const now = Date.now();

  const playersMap: Record<string, Player> = {};
  for (const p of players) {
    const pid = uuidv4().slice(0, 6);
    playersMap[pid] = { id: pid, name: p.name, color: p.color };
  }

  const run: Run = {
    id: runId,
    name,
    region,
    game,
    createdAt: now,
    players: playersMap,
    locations: {},
    pokemon: {},
  };

  await set(ref(getDb(), `runs/${runId}`), run);
  return runId;
}

export async function getRun(runId: string): Promise<Run | null> {
  const snapshot = await get(ref(getDb(), `runs/${runId}`));
  return snapshot.exists() ? (snapshot.val() as Run) : null;
}

export function subscribeToRun(runId: string, callback: (run: Run | null) => void): () => void {
  const runRef = ref(getDb(), `runs/${runId}`);
  onValue(runRef, (snapshot) => {
    callback(snapshot.exists() ? (snapshot.val() as Run) : null);
  });
  return () => off(runRef);
}

export async function addLocation(runId: string, name: string, order: number): Promise<string> {
  const locId = uuidv4().slice(0, 6);
  const location: LocationEntry = { id: locId, name, order };
  await set(ref(getDb(), `runs/${runId}/locations/${locId}`), location);
  return locId;
}

export async function updateLocationName(runId: string, locationId: string, name: string): Promise<void> {
  await update(ref(getDb(), `runs/${runId}/locations/${locationId}`), { name });
}

export async function removeLocation(runId: string, locationId: string, run?: Run): Promise<void> {
  const flatUpdates: Record<string, null> = {
    [`runs/${runId}/locations/${locationId}`]: null,
  };

  if (run) {
    for (const [id, p] of Object.entries(run.pokemon || {})) {
      if (p.locationId === locationId) {
        flatUpdates[`runs/${runId}/pokemon/${id}`] = null;
      }
    }
    for (const [id, fc] of Object.entries(run.failedCatches || {})) {
      if (fc.locationId === locationId) {
        flatUpdates[`runs/${runId}/failedCatches/${id}`] = null;
      }
    }
  }

  await update(ref(getDb()), flatUpdates);
}

export async function updateLocationOrder(runId: string, locations: Record<string, LocationEntry>): Promise<void> {
  await set(ref(getDb(), `runs/${runId}/locations`), locations);
}

export async function addPokemon(
  runId: string,
  speciesId: number,
  nickname: string,
  playerId: string,
  locationId: string,
  soulLink?: string,
): Promise<string> {
  const pokeId = uuidv4().slice(0, 8);
  const pokemon: Record<string, unknown> = {
    id: pokeId,
    speciesId,
    nickname,
    playerId,
    locationId,
    location: "team",
    caughtAt: Date.now(),
  };
  if (soulLink) pokemon.soulLink = soulLink;
  await set(ref(getDb(), `runs/${runId}/pokemon/${pokeId}`), pokemon);
  return pokeId;
}

export async function updatePokemon(runId: string, pokemonId: string, updates: Partial<Pokemon>): Promise<void> {
  await update(ref(getDb(), `runs/${runId}/pokemon/${pokemonId}`), updates);
}

// Moves a pokemon AND all its soul-linked partners to the same location
export async function moveLinkedPokemon(runId: string, pokemonId: string, location: PokemonLocation, run: Run): Promise<void> {
  const pokemon = run.pokemon[pokemonId];
  if (!pokemon) return;

  const flatUpdates: Record<string, unknown> = {
    [`runs/${runId}/pokemon/${pokemonId}/location`]: location,
  };

  if (pokemon.soulLink) {
    for (const [id, p] of Object.entries(run.pokemon)) {
      if (id !== pokemonId && p.soulLink === pokemon.soulLink) {
        flatUpdates[`runs/${runId}/pokemon/${id}/location`] = location;
      }
    }
  }

  await update(ref(getDb()), flatUpdates);
}

export async function killLinkedPokemon(runId: string, pokemonId: string, run: Run, killedBy?: string): Promise<void> {
  const pokemon = run.pokemon[pokemonId];
  if (!pokemon) return;

  const flatUpdates: Record<string, unknown> = {
    [`runs/${runId}/pokemon/${pokemonId}/location`]: "grave",
  };
  if (killedBy) {
    flatUpdates[`runs/${runId}/pokemon/${pokemonId}/killedBy`] = killedBy;
  }

  if (pokemon.soulLink) {
    for (const [id, p] of Object.entries(run.pokemon)) {
      if (id !== pokemonId && p.soulLink === pokemon.soulLink) {
        flatUpdates[`runs/${runId}/pokemon/${id}/location`] = "grave";
        if (killedBy) {
          flatUpdates[`runs/${runId}/pokemon/${id}/killedBy`] = killedBy;
        }
      }
    }
  }

  await update(ref(getDb()), flatUpdates);
}

export async function removePokemon(runId: string, pokemonId: string): Promise<void> {
  await remove(ref(getDb(), `runs/${runId}/pokemon/${pokemonId}`));
}

export async function addPlayer(runId: string, name: string, color: string): Promise<string> {
  const pid = uuidv4().slice(0, 6);
  const player: Player = { id: pid, name, color };
  await set(ref(getDb(), `runs/${runId}/players/${pid}`), player);
  return pid;
}

export async function removePlayer(runId: string, playerId: string): Promise<void> {
  await remove(ref(getDb(), `runs/${runId}/players/${playerId}`));
}

export async function updateRunName(runId: string, name: string): Promise<void> {
  await update(ref(getDb(), `runs/${runId}`), { name });
}

export async function addFailedCatch(runId: string, playerId: string, locationId: string): Promise<string> {
  const fcId = uuidv4().slice(0, 8);
  const failedCatch: FailedCatch = { id: fcId, playerId, locationId, timestamp: Date.now() };
  await set(ref(getDb(), `runs/${runId}/failedCatches/${fcId}`), failedCatch);
  return fcId;
}

export async function removeFailedCatch(runId: string, failedCatchId: string): Promise<void> {
  await remove(ref(getDb(), `runs/${runId}/failedCatches/${failedCatchId}`));
}
