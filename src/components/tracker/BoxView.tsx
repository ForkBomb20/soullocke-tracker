"use client";

import { useState } from "react";
import { moveLinkedPokemon, killLinkedPokemon } from "@/lib/runs";
import type { Run, Pokemon, PokemonLocation } from "@/types/run";

interface Props {
  run: Run;
}

const LOCATIONS: { key: PokemonLocation; label: string; icon: string }[] = [
  { key: "team", label: "Team", icon: "⚔️" },
  { key: "box", label: "Box", icon: "📦" },
  { key: "daycare", label: "Daycare", icon: "🏠" },
  { key: "grave", label: "Graveyard", icon: "💀" },
];

export function BoxView({ run }: Props) {
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<PokemonLocation | null>(null);
  const [pendingKill, setPendingKill] = useState<string | null>(null);

  const players = Object.values(run.players || {});
  const allPokemon = Object.values(run.pokemon || {});
  const activePlayer = selectedPlayer || players[0]?.id;

  const getPokemonByLocation = (playerId: string, location: PokemonLocation): Pokemon[] => {
    return allPokemon
      .filter((p) => p.playerId === playerId && p.location === location)
      .sort((a, b) => (a.caughtAt || 0) - (b.caughtAt || 0));
  };

  const handleDrop = async (targetLocation: PokemonLocation) => {
    setDragOver(null);
    if (!draggingId) return;

    const pokemon = allPokemon.find((p) => p.id === draggingId);
    if (!pokemon || pokemon.location === targetLocation) {
      setDraggingId(null);
      return;
    }

    if (targetLocation === "grave") {
      setPendingKill(draggingId);
    } else {
      await moveLinkedPokemon(run.id, draggingId, targetLocation, run);
    }
    setDraggingId(null);
  };

  const handleConfirmKill = async (killedBy: string) => {
    if (!pendingKill) return;
    await killLinkedPokemon(run.id, pendingKill, run, killedBy);
    setPendingKill(null);
  };

  const getLinkedIds = (pokemonId: string): string[] => {
    const pokemon = allPokemon.find((p) => p.id === pokemonId);
    if (!pokemon?.soulLink) return [pokemonId];
    return allPokemon.filter((p) => p.soulLink === pokemon.soulLink).map((p) => p.id);
  };

  const draggedLinkedIds = draggingId ? getLinkedIds(draggingId) : [];

  return (
    <div className="space-y-4">
      {/* Player tabs */}
      <div className="flex gap-2">
        {players.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelectedPlayer(p.id)}
            className={`px-4 py-2 rounded text-sm font-medium transition-colors border ${
              activePlayer === p.id
                ? "border-indigo-500 bg-indigo-500/10 text-white"
                : "border-gray-700 text-gray-400 hover:text-white"
            }`}
            style={activePlayer === p.id ? { borderColor: p.color } : {}}
          >
            {p.name}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-500">Drag to move. All soul-linked Pokemon move together.</p>

      {/* Boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {LOCATIONS.map(({ key, label, icon }) => (
          <div
            key={key}
            onDragOver={(e) => { e.preventDefault(); setDragOver(key); }}
            onDragLeave={() => setDragOver(null)}
            onDrop={() => handleDrop(key)}
            className={`bg-gray-900 border rounded-lg p-4 transition-colors ${
              dragOver === key ? "border-indigo-500 bg-indigo-500/5" : draggingId ? "border-gray-600 border-dashed" : "border-gray-800"
            }`}
          >
            <h3 className="text-sm font-medium text-gray-400 mb-3">
              {icon} {label}
              {key === "team" && " (6 max)"}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 min-h-[80px]">
              {getPokemonByLocation(activePlayer, key).map((pokemon) => (
                <div
                  key={pokemon.id}
                  draggable
                  onDragStart={() => setDraggingId(pokemon.id)}
                  onDragEnd={() => { setDraggingId(null); setDragOver(null); }}
                  className={`relative bg-gray-800 border rounded p-2 text-center cursor-grab active:cursor-grabbing ${
                    pokemon.location === "grave" ? "opacity-50 border-gray-700" : "border-gray-700 hover:border-gray-600"
                  } ${draggedLinkedIds.includes(pokemon.id) && pokemon.id !== draggingId ? "ring-1 ring-pink-400/50 opacity-50" : ""}
                  ${pokemon.id === draggingId ? "opacity-30" : ""}`}
                  style={{ borderTopColor: players.find((p) => p.id === activePlayer)?.color || "#fff", borderTopWidth: 2 }}
                >
                  <img
                    src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${pokemon.speciesId}.png`}
                    alt={pokemon.nickname}
                    className="w-12 h-12 mx-auto pointer-events-none"
                  />
                  <div className="text-xs font-medium truncate">{pokemon.nickname}</div>
                  {pokemon.soulLink && allPokemon.find((p) => p.id !== pokemon.id && p.soulLink === pokemon.soulLink) && (
                    <div className="text-[10px] text-pink-400 truncate">
                      ♥ {allPokemon.find((p) => p.id !== pokemon.id && p.soulLink === pokemon.soulLink)!.nickname}
                    </div>
                  )}
                  {pokemon.location === "grave" && pokemon.killedBy && (
                    <div className="text-[10px] text-red-400 truncate mt-0.5">
                      Killed by: {pokemon.killedBy}
                    </div>
                  )}
                </div>
              ))}
              {getPokemonByLocation(activePlayer, key).length === 0 && (
                <div className="col-span-full text-center text-gray-600 text-sm py-4">
                  {draggingId ? "Drop here" : "Empty"}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Kill confirmation modal */}
      {pendingKill && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setPendingKill(null)}>
          <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 w-full max-w-xs space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold">Who killed this Pokemon?</h3>
            <p className="text-sm text-gray-400">All soul-linked Pokemon will also be sent to the graveyard.</p>
            <div className="space-y-2">
              {players.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleConfirmKill(p.name)}
                  className="w-full text-left px-3 py-2 rounded text-sm hover:bg-gray-800 border border-gray-700 transition-colors"
                  style={{ borderLeftColor: p.color, borderLeftWidth: 3 }}
                >
                  {p.name}
                </button>
              ))}
              <button
                onClick={() => handleConfirmKill("")}
                className="w-full text-left px-3 py-2 rounded text-sm text-gray-400 hover:bg-gray-800 border border-gray-700 transition-colors"
              >
                Unknown / Skip
              </button>
            </div>
            <button
              onClick={() => setPendingKill(null)}
              className="w-full text-sm text-gray-500 hover:text-white border border-gray-700 rounded py-2 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
