"use client";

import { useState } from "react";
import { getPokemon, searchPokemon } from "@/lib/pokeapi";
import { getTypeChart, getEffectiveness } from "@/lib/damage";

const ALL_TYPES = [
  "normal", "fire", "water", "electric", "grass", "ice",
  "fighting", "poison", "ground", "flying", "psychic", "bug",
  "rock", "ghost", "dragon", "dark", "steel", "fairy",
];

const TYPE_COLORS: Record<string, string> = {
  normal: "#A8A878", fire: "#F08030", water: "#6890F0", electric: "#F8D030",
  grass: "#78C850", ice: "#98D8D8", fighting: "#C03028", poison: "#A040A0",
  ground: "#E0C068", flying: "#A890F0", psychic: "#F85888", bug: "#A8B820",
  rock: "#B8A038", ghost: "#705898", dragon: "#7038F8", dark: "#705848",
  steel: "#B8B8D0", fairy: "#EE99AC",
};

export default function TypesPage() {
  const [pokemon, setPokemon] = useState("");
  const [gen, setGen] = useState(9);
  const [defTypes, setDefTypes] = useState<string[]>([]);
  const [matchups, setMatchups] = useState<{ type: string; mult: number }[]>([]);
  const [loading, setLoading] = useState(false);

  const [suggestions, setSuggestions] = useState<{ name: string; id: number }[]>([]);
  const [showSugg, setShowSugg] = useState(false);

  const handleSearch = async (q: string) => {
    setPokemon(q);
    if (q.length >= 2) {
      setSuggestions(await searchPokemon(q));
      setShowSugg(true);
    } else setShowSugg(false);
  };

  const calculate = async () => {
    setLoading(true);
    try {
      let types = defTypes;
      if (pokemon.trim()) {
        const data = await getPokemon(pokemon.toLowerCase());
        types = data.types.map((t) => t.type.name);
        setDefTypes(types);
      }

      if (types.length === 0) {
        setLoading(false);
        return;
      }

      const chart = await getTypeChart(gen);
      const results = ALL_TYPES.map((atkType) => ({
        type: atkType,
        mult: getEffectiveness(atkType, types, chart),
      }));
      setMatchups(results);
    } catch {
      setMatchups([]);
    } finally {
      setLoading(false);
    }
  };

  const toggleType = (type: string) => {
    setDefTypes((prev) => {
      if (prev.includes(type)) return prev.filter((t) => t !== type);
      if (prev.length >= 2) return [prev[1], type];
      return [...prev, type];
    });
  };

  const weaknesses = matchups.filter((m) => m.mult > 1);
  const resistances = matchups.filter((m) => m.mult > 0 && m.mult < 1);
  const immunities = matchups.filter((m) => m.mult === 0);
  const neutral = matchups.filter((m) => m.mult === 1);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Type Effectiveness</h1>
      <p className="text-sm text-gray-400">Check defensive matchups for any type combo or Pokemon</p>

      <div className="grid grid-cols-2 gap-4">
        <div className="relative">
          <label className="block text-sm text-gray-400 mb-1">Pokemon (optional)</label>
          <input
            type="text" value={pokemon}
            onChange={(e) => handleSearch(e.target.value)}
            onBlur={() => setTimeout(() => setShowSugg(false), 200)}
            placeholder="Auto-detects types"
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
          <label className="block text-sm text-gray-400 mb-1">Generation</label>
          <select value={gen} onChange={(e) => setGen(Number(e.target.value))}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => <option key={g} value={g}>Gen {g}</option>)}
          </select>
        </div>
      </div>

      {/* Type selector */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">Or select types manually (max 2)</label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => toggleType(type)}
              className={`px-2.5 py-1 rounded text-xs font-medium capitalize transition-all ${
                defTypes.includes(type) ? "ring-2 ring-white scale-105" : "opacity-80 hover:opacity-100"
              }`}
              style={{ backgroundColor: TYPE_COLORS[type] + "CC", color: "#fff" }}
            >
              {type}
            </button>
          ))}
        </div>
        {defTypes.length > 0 && (
          <div className="mt-2 text-sm text-gray-400">
            Selected: {defTypes.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join("/")}
          </div>
        )}
      </div>

      <button onClick={calculate} disabled={loading || (defTypes.length === 0 && !pokemon.trim())}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-3 rounded-lg text-sm font-medium transition-colors">
        {loading ? "Loading..." : "Check Effectiveness"}
      </button>

      {/* Results */}
      {matchups.length > 0 && (
        <div className="space-y-4">
          {weaknesses.length > 0 && (
            <Section title="Weak to" items={weaknesses} />
          )}
          {resistances.length > 0 && (
            <Section title="Resists" items={resistances} />
          )}
          {immunities.length > 0 && (
            <Section title="Immune to" items={immunities} />
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, items }: { title: string; items: { type: string; mult: number }[] }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
      <h3 className="text-sm font-medium text-gray-400 mb-2">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {items.map(({ type, mult }) => (
          <div key={type} className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium"
            style={{ backgroundColor: TYPE_COLORS[type] + "40", border: `1px solid ${TYPE_COLORS[type]}80` }}>
            <span className="capitalize" style={{ color: TYPE_COLORS[type] }}>{type}</span>
            <span className="text-gray-400">
              {mult === 4 ? "4x" : mult === 2 ? "2x" : mult === 0.5 ? "½x" : mult === 0.25 ? "¼x" : `${mult}x`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
