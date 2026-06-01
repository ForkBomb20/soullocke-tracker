"use client";

import { useState } from "react";
import { addLocation, addPokemon, removeLocation, updateLocationName, addFailedCatch, removeFailedCatch } from "@/lib/runs";
import { searchPokemon } from "@/lib/pokeapi";
import { searchLocations } from "@/lib/locations";
import type { Run, Pokemon, FailedCatch } from "@/types/run";

interface Props {
  run: Run;
}

export function TimelineView({ run }: Props) {
  const [newLocationName, setNewLocationName] = useState("");
  const [locationSuggestions, setLocationSuggestions] = useState<string[]>([]);
  const [showLocationSugg, setShowLocationSugg] = useState(false);
  const [editingLocation, setEditingLocation] = useState<{ id: string; name: string } | null>(null);
  const [addingPokemon, setAddingPokemon] = useState<{ locationId: string; playerId: string } | null>(null);
  const [pokemonSearch, setPokemonSearch] = useState("");
  const [searchResults, setSearchResults] = useState<{ name: string; id: number }[]>([]);
  const [nickname, setNickname] = useState("");

  const locations = Object.values(run.locations || {}).sort((a, b) => a.order - b.order);
  const players = Object.values(run.players || {});
  const allPokemon = Object.values(run.pokemon || {});
  const allFailedCatches = Object.values(run.failedCatches || {}) as FailedCatch[];

  const handleLocationInput = (query: string) => {
    setNewLocationName(query);
    setLocationSuggestions(searchLocations(run.game, query));
    setShowLocationSugg(true);
  };

  const handleAddLocation = async (name?: string) => {
    const locName = (name || newLocationName).trim();
    if (!locName) return;
    await addLocation(run.id, locName, locations.length);
    setNewLocationName("");
    setShowLocationSugg(false);
  };

  const handleDeleteLocation = async (locationId: string) => {
    if (!confirm("Delete this location and all Pokemon caught here?")) return;
    await removeLocation(run.id, locationId, run);
  };

  const handleEditLocation = (loc: { id: string; name: string }) => {
    setEditingLocation({ id: loc.id, name: loc.name });
  };

  const handleSaveEdit = async () => {
    if (!editingLocation || !editingLocation.name.trim()) return;
    await updateLocationName(run.id, editingLocation.id, editingLocation.name.trim());
    setEditingLocation(null);
  };

  const handleSearch = async (query: string) => {
    setPokemonSearch(query);
    if (query.length >= 2) {
      const results = await searchPokemon(query);
      setSearchResults(results);
    } else {
      setSearchResults([]);
    }
  };

  const handleAddPokemon = async (speciesId: number, speciesName: string) => {
    if (!addingPokemon) return;

    // Check if other players have pokemon at this location to create soul link
    const locationPokemon = allPokemon.filter(
      (p) => p.locationId === addingPokemon.locationId && p.playerId !== addingPokemon.playerId
    );
    const soulLink = locationPokemon.length > 0 ? locationPokemon[0].soulLink || crypto.randomUUID().slice(0, 8) : undefined;

    // If linking, update existing pokemon to share the link
    if (soulLink && locationPokemon.length > 0 && !locationPokemon[0].soulLink) {
      const { updatePokemon } = await import("@/lib/runs");
      await updatePokemon(run.id, locationPokemon[0].id, { soulLink });
    }

    await addPokemon(
      run.id,
      speciesId,
      nickname.trim() || speciesName,
      addingPokemon.playerId,
      addingPokemon.locationId,
      soulLink,
    );

    setAddingPokemon(null);
    setPokemonSearch("");
    setSearchResults([]);
    setNickname("");
  };

  const getPokemonAt = (locationId: string, playerId: string): Pokemon[] => {
    return allPokemon.filter((p) => p.locationId === locationId && p.playerId === playerId);
  };

  const getFailedCatchAt = (locationId: string, playerId: string): FailedCatch | undefined => {
    return allFailedCatches.find((fc) => fc.locationId === locationId && fc.playerId === playerId);
  };

  const handleFailedCatch = async () => {
    if (!addingPokemon) return;
    await addFailedCatch(run.id, addingPokemon.playerId, addingPokemon.locationId);
    setAddingPokemon(null);
    setPokemonSearch("");
    setSearchResults([]);
    setNickname("");
  };

  return (
    <div className="space-y-4">
      {/* Location table */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left px-4 py-2 text-sm text-gray-400 w-40">Location</th>
              {players.map((p) => (
                <th key={p.id} className="text-left px-4 py-2 text-sm" style={{ color: p.color }}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {locations.map((loc) => (
              <tr key={loc.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 group">
                <td className="px-4 py-3 text-sm font-medium">
                  {editingLocation?.id === loc.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={editingLocation.name}
                        onChange={(e) => setEditingLocation({ ...editingLocation, name: e.target.value })}
                        onKeyDown={(e) => { if (e.key === "Enter") handleSaveEdit(); if (e.key === "Escape") setEditingLocation(null); }}
                        className="bg-gray-800 border border-gray-600 rounded px-2 py-0.5 text-sm w-28 focus:outline-none focus:border-indigo-500"
                        autoFocus
                      />
                      <button onClick={handleSaveEdit} className="text-green-400 hover:text-green-300 text-xs">Save</button>
                      <button onClick={() => setEditingLocation(null)} className="text-gray-500 hover:text-gray-300 text-xs">Cancel</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>{loc.name}</span>
                      <div className="opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity">
                        <button onClick={() => handleEditLocation(loc)} className="text-gray-500 hover:text-indigo-400 text-xs" title="Edit">✎</button>
                        <button onClick={() => handleDeleteLocation(loc.id)} className="text-gray-500 hover:text-red-400 text-xs" title="Delete">✕</button>
                      </div>
                    </div>
                  )}
                </td>
                {players.map((player) => {
                  const pokemon = getPokemonAt(loc.id, player.id);
                  const failedCatch = getFailedCatchAt(loc.id, player.id);
                  return (
                    <td key={player.id} className="px-4 py-3">
                      {pokemon.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {pokemon.map((p) => (
                            <PokemonChip key={p.id} pokemon={p} color={player.color} runId={run.id} />
                          ))}
                        </div>
                      ) : failedCatch ? (
                        <div className="group/fail flex items-center gap-1">
                          <span className="text-xs text-red-400/70 italic bg-red-900/20 border border-red-800/30 rounded px-2 py-1">
                            Failed
                          </span>
                          <button
                            onClick={() => removeFailedCatch(run.id, failedCatch.id)}
                            className="opacity-0 group-hover/fail:opacity-100 text-gray-500 hover:text-red-400 text-[10px] transition-opacity"
                            title="Remove failed catch"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setAddingPokemon({ locationId: loc.id, playerId: player.id })}
                          className="text-xs text-gray-600 hover:text-gray-400 border border-dashed border-gray-700 hover:border-gray-500 rounded px-2 py-1 transition-colors"
                        >
                          + Add
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add location */}
      <div className="relative flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="New location (e.g. Route 1, Viridian Forest)"
            value={newLocationName}
            onChange={(e) => handleLocationInput(e.target.value)}
            onFocus={() => { setLocationSuggestions(searchLocations(run.game, newLocationName)); setShowLocationSugg(true); }}
            onBlur={() => setTimeout(() => setShowLocationSugg(false), 200)}
            onKeyDown={(e) => e.key === "Enter" && handleAddLocation()}
            className="w-full bg-gray-900 border border-gray-800 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
          {showLocationSugg && locationSuggestions.length > 0 && (
            <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-48 overflow-y-auto z-20">
              {locationSuggestions.map((loc) => (
                <button
                  key={loc}
                  onMouseDown={() => handleAddLocation(loc)}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 transition-colors"
                >
                  {loc}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={() => handleAddLocation()}
          disabled={!newLocationName.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-2 rounded text-sm font-medium transition-colors"
        >
          Add Location
        </button>
      </div>

      {/* Add pokemon modal */}
      {addingPokemon && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setAddingPokemon(null)}>
          <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 w-full max-w-sm space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">Add Pokemon</h3>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Nickname (optional)</label>
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Leave blank for species name"
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Pokemon</label>
              <input
                type="text"
                value={pokemonSearch}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder="Search pokemon..."
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                autoFocus
              />
              {searchResults.length > 0 && (
                <div className="mt-1 bg-gray-800 border border-gray-700 rounded max-h-48 overflow-y-auto">
                  {searchResults.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => handleAddPokemon(r.id, r.name)}
                      className="w-full text-left px-3 py-2 text-sm hover:bg-gray-700 transition-colors flex items-center gap-2"
                    >
                      <img
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${r.id}.png`}
                        alt={r.name}
                        className="w-8 h-8"
                      />
                      <span className="capitalize">{r.name.replace("-", " ")}</span>
                      <span className="text-gray-500 text-xs">#{r.id}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={handleFailedCatch}
              className="w-full text-sm text-red-400 hover:text-red-300 border border-red-800/50 hover:border-red-700 bg-red-900/20 rounded py-2 transition-colors"
            >
              Mark as Failed Catch
            </button>
            <button
              onClick={() => setAddingPokemon(null)}
              className="w-full text-sm text-gray-400 hover:text-white border border-gray-700 rounded py-2 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PokemonChip({ pokemon, color, runId }: { pokemon: Pokemon; color: string; runId: string }) {
  const [editing, setEditing] = useState(false);
  const [editNickname, setEditNickname] = useState(pokemon.nickname);
  const [editSearch, setEditSearch] = useState("");
  const [editResults, setEditResults] = useState<{ name: string; id: number }[]>([]);
  const isDead = pokemon.location === "grave";

  const handleSaveNickname = async () => {
    if (editNickname.trim() && editNickname !== pokemon.nickname) {
      const { updatePokemon } = await import("@/lib/runs");
      await updatePokemon(runId, pokemon.id, { nickname: editNickname.trim() });
    }
    setEditing(false);
  };

  const handleSpeciesSearch = async (q: string) => {
    setEditSearch(q);
    if (q.length >= 2) {
      const results = await searchPokemon(q);
      setEditResults(results);
    } else {
      setEditResults([]);
    }
  };

  const handleChangeSpecies = async (speciesId: number, speciesName: string) => {
    const { updatePokemon } = await import("@/lib/runs");
    await updatePokemon(runId, pokemon.id, { speciesId, nickname: editNickname === pokemon.nickname ? speciesName : editNickname });
    setEditSearch("");
    setEditResults([]);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="bg-gray-800 border border-indigo-500 rounded p-2 text-xs space-y-2 min-w-[160px]">
        <div>
          <label className="text-gray-500 text-[10px]">Nickname</label>
          <input
            type="text"
            value={editNickname}
            onChange={(e) => setEditNickname(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSaveNickname(); if (e.key === "Escape") setEditing(false); }}
            className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-indigo-500"
            autoFocus
          />
        </div>
        <div className="relative">
          <label className="text-gray-500 text-[10px]">Change Pokemon</label>
          <input
            type="text"
            value={editSearch}
            onChange={(e) => handleSpeciesSearch(e.target.value)}
            placeholder="Search..."
            className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1 text-xs focus:outline-none focus:border-indigo-500"
          />
          {editResults.length > 0 && (
            <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-32 overflow-y-auto z-10">
              {editResults.map((r) => (
                <button
                  key={r.id}
                  onClick={() => handleChangeSpecies(r.id, r.name)}
                  className="w-full text-left px-2 py-1 text-xs hover:bg-gray-800 capitalize flex items-center gap-1"
                >
                  <img src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${r.id}.png`} className="w-4 h-4" alt="" />
                  {r.name.replace("-", " ")}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-1">
          <button onClick={handleSaveNickname} className="text-green-400 hover:text-green-300 text-[10px]">Save</button>
          <button onClick={() => setEditing(false)} className="text-gray-500 hover:text-gray-300 text-[10px]">Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-1 rounded px-2 py-0.5 text-xs border cursor-pointer group/chip ${
        isDead ? "opacity-40 border-gray-700 bg-gray-800" : "border-gray-700 bg-gray-800 hover:border-gray-600"
      }`}
      style={{ borderLeftColor: color, borderLeftWidth: 3 }}
      onClick={() => setEditing(true)}
      title="Click to edit"
    >
      <img
        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.speciesId}.png`}
        alt={pokemon.nickname}
        className="w-5 h-5"
      />
      <span className={isDead ? "line-through" : ""}>{pokemon.nickname}</span>
      {pokemon.soulLink && <span className="text-pink-400" title="Soul-linked">♥</span>}
      <span className="opacity-0 group-hover/chip:opacity-100 text-gray-500 text-[10px] ml-0.5">✎</span>
    </div>
  );
}
