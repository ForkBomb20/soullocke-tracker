"use client";

import { useState } from "react";
import { getPokemon, getMove, searchPokemon } from "@/lib/pokeapi";

const VERSION_GROUPS = [
  "red-blue", "yellow", "gold-silver", "crystal", "ruby-sapphire", "emerald",
  "firered-leafgreen", "diamond-pearl", "platinum", "heartgold-soulsilver",
  "black-white", "black-2-white-2", "x-y", "omega-ruby-alpha-sapphire",
  "sun-moon", "ultra-sun-ultra-moon", "sword-shield", "scarlet-violet",
];

function bulbapediaUrl(moveName: string): string {
  const formatted = moveName.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("_");
  return `https://bulbapedia.bulbagarden.net/wiki/${formatted}_(move)`;
}

const TYPE_COLORS: Record<string, string> = {
  normal: "#A8A878", fire: "#F08030", water: "#6890F0", electric: "#F8D030",
  grass: "#78C850", ice: "#98D8D8", fighting: "#C03028", poison: "#A040A0",
  ground: "#E0C068", flying: "#A890F0", psychic: "#F85888", bug: "#A8B820",
  rock: "#B8A038", ghost: "#705898", dragon: "#7038F8", dark: "#705848",
  steel: "#B8B8D0", fairy: "#EE99AC",
};

interface MoveEntry {
  name: string;
  level: number;
  type: string;
  category: string;
  power: number | null;
  accuracy: number | null;
  pp: number;
  description: string;
}

export default function LearnsetPage() {
  const [pokemon, setPokemon] = useState("");
  const [game, setGame] = useState("black-white");
  const [moves, setMoves] = useState<MoveEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [suggestions, setSuggestions] = useState<{ name: string; id: number }[]>([]);
  const [showSugg, setShowSugg] = useState(false);

  const handleSearch = async (q: string) => {
    setPokemon(q);
    if (q.length >= 2) { setSuggestions(await searchPokemon(q)); setShowSugg(true); }
    else setShowSugg(false);
  };

  const fetchLearnset = async () => {
    setError("");
    setMoves([]);
    setLoading(true);

    try {
      const pokeData = await getPokemon(pokemon.toLowerCase());

      const levelUpMoves = pokeData.moves
        .map((m) => {
          const detail = m.version_group_details.find(
            (d) => d.version_group.name === game && d.move_learn_method.name === "level-up"
          );
          if (!detail) return null;
          return { name: m.move.name, level: detail.level_learned_at, url: m.move.url };
        })
        .filter(Boolean) as { name: string; level: number; url: string }[];

      levelUpMoves.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));

      const moveDetails = await Promise.all(
        levelUpMoves.map(async (m) => {
          const data = await getMove(m.name);
          const flavorEntry = data.flavor_text_entries?.find(
            (e) => e.language.name === "en" && e.version_group.name === game
          ) || data.flavor_text_entries?.find((e) => e.language.name === "en");
          const description = flavorEntry?.flavor_text.replace(/\n|\f/g, " ") ||
            data.effect_entries?.find((e) => e.language.name === "en")?.short_effect || "";
          return {
            name: m.name,
            level: m.level,
            type: data.type.name,
            category: data.damage_class.name,
            power: data.power,
            accuracy: data.accuracy,
            pp: data.pp,
            description,
          };
        })
      );

      setMoves(moveDetails);
      if (moveDetails.length === 0) {
        setError(`No level-up moves found for ${pokemon} in ${game}.`);
      }
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Learnset</h1>
      <p className="text-sm text-gray-400">Level-up moves by game version</p>

      <div className="grid grid-cols-2 gap-4">
        <div className="relative">
          <label className="block text-sm text-gray-400 mb-1">Pokemon</label>
          <input
            type="text" value={pokemon}
            onChange={(e) => handleSearch(e.target.value)}
            onBlur={() => setTimeout(() => setShowSugg(false), 200)}
            placeholder="Pokemon name"
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
          {showSugg && suggestions.length > 0 && (
            <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-48 overflow-y-auto z-10">
              {suggestions.map((r) => (
                <button key={r.id} onMouseDown={() => { setPokemon(r.name); setShowSugg(false); }}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 capitalize">{r.name.replace("-", " ")}</button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Game Version</label>
          <select value={game} onChange={(e) => setGame(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
            {VERSION_GROUPS.map((g) => (
              <option key={g} value={g}>{g.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}</option>
            ))}
          </select>
        </div>
      </div>

      <button onClick={fetchLearnset} disabled={!pokemon.trim() || loading}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-3 rounded-lg text-sm font-medium transition-colors">
        {loading ? "Loading..." : "Get Learnset"}
      </button>

      {error && <div className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded px-3 py-2">{error}</div>}

      {moves.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-gray-400">
                <th className="text-left px-3 py-2 w-12">Lv</th>
                <th className="text-left px-3 py-2">Move</th>
                <th className="text-left px-3 py-2 w-20">Type</th>
                <th className="text-center px-3 py-2 w-16">Cat</th>
                <th className="text-right px-3 py-2 w-14">Pow</th>
                <th className="text-right px-3 py-2 w-14">Acc</th>
                <th className="text-right px-3 py-2 w-12">PP</th>
              </tr>
            </thead>
            <tbody>
              {moves.map((m, i) => (
                <tr key={`${m.name}-${i}`} className="border-b border-gray-800/30 hover:bg-gray-800/30">
                  <td className="px-3 py-1.5 text-gray-400">{m.level || "—"}</td>
                  <td className="px-3 py-1.5 font-medium capitalize relative group/move">
                    <a href={bulbapediaUrl(m.name)} target="_blank" rel="noopener noreferrer"
                      className="text-indigo-400 hover:text-indigo-300 hover:underline">{m.name.replace(/-/g, " ")}</a>
                    {m.description && (
                      <div className={`absolute left-0 hidden group-hover/move:block z-20 w-64 px-3 py-2 text-xs text-gray-200 bg-gray-800 border border-gray-700 rounded shadow-lg pointer-events-none normal-case ${
                        i < moves.length / 2 ? "top-full mt-1" : "bottom-full mb-1"
                      }`}>
                        {m.description}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-1.5">
                    <span className="px-1.5 py-0.5 rounded text-[10px] capitalize font-medium"
                      style={{ backgroundColor: TYPE_COLORS[m.type] + "30", color: TYPE_COLORS[m.type] }}>
                      {m.type}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 text-center text-xs text-gray-400 capitalize">{m.category === "status" ? "—" : m.category.slice(0, 4)}</td>
                  <td className="px-3 py-1.5 text-right">{m.power ?? "—"}</td>
                  <td className="px-3 py-1.5 text-right">{m.accuracy ?? "—"}</td>
                  <td className="px-3 py-1.5 text-right text-gray-400">{m.pp}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
