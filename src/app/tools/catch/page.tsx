"use client";

import { useState } from "react";
import { getPokemon, getSpecies, searchPokemon } from "@/lib/pokeapi";
import { calculateComparisonTable, type CatchConditions, type CatchResult } from "@/lib/catch";

const BALLS = [
  "poke-ball", "great-ball", "ultra-ball", "net-ball", "dive-ball",
  "nest-ball", "repeat-ball", "timer-ball", "dusk-ball", "quick-ball",
  "fast-ball", "level-ball", "love-ball", "moon-ball", "heavy-ball", "beast-ball",
];

const STATUSES = ["none", "asleep", "frozen", "paralyzed", "poisoned", "burned"];

export default function CatchPage() {
  const [pokemon, setPokemon] = useState("");
  const [gen, setGen] = useState(5);
  const [ball, setBall] = useState("ultra-ball");
  const [hpPercent, setHpPercent] = useState(50);
  const [status, setStatus] = useState("none");
  const [level, setLevel] = useState(30);
  const [results, setResults] = useState<CatchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [conditions, setConditions] = useState<CatchConditions>({});

  const [suggestions, setSuggestions] = useState<{ name: string; id: number }[]>([]);
  const [showSugg, setShowSugg] = useState(false);

  const handleSearch = async (q: string) => {
    setPokemon(q);
    if (q.length >= 2) {
      const results = await searchPokemon(q);
      setSuggestions(results);
      setShowSugg(true);
    } else {
      setShowSugg(false);
    }
  };

  const calculate = async () => {
    setError("");
    setResults([]);
    setLoading(true);

    try {
      const [pokeData, speciesData] = await Promise.all([
        getPokemon(pokemon.toLowerCase()),
        getSpecies(pokemon.toLowerCase()),
      ]);

      const types = pokeData.types.map((t) => t.type.name);
      const captureRate = speciesData.capture_rate;

      const table = calculateComparisonTable(
        captureRate, gen, hpPercent, status, level, types, conditions, ball
      );
      setResults(table);
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const toggleCondition = (key: keyof CatchConditions) => {
    setConditions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Catch Rate Calculator</h1>
      <p className="text-sm text-gray-400">Gen-accurate catch probability with ball comparisons</p>

      <div className="grid grid-cols-2 gap-4">
        <div className="relative">
          <label className="block text-sm text-gray-400 mb-1">Pokemon</label>
          <input
            type="text"
            value={pokemon}
            onChange={(e) => handleSearch(e.target.value)}
            onBlur={() => setTimeout(() => setShowSugg(false), 200)}
            placeholder="Pokemon name"
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
          {showSugg && suggestions.length > 0 && (
            <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-48 overflow-y-auto z-10">
              {suggestions.map((r) => (
                <button
                  key={r.id}
                  onMouseDown={() => { setPokemon(r.name); setShowSugg(false); }}
                  className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 capitalize"
                >
                  {r.name.replace("-", " ")}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-1">Generation</label>
          <select
            value={gen}
            onChange={(e) => setGen(Number(e.target.value))}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
              <option key={g} value={g}>Gen {g}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Ball</label>
          <select
            value={ball}
            onChange={(e) => setBall(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          >
            {BALLS.map((b) => (
              <option key={b} value={b}>{b.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">HP %</label>
          <input
            type="number"
            value={hpPercent}
            onChange={(e) => setHpPercent(Number(e.target.value))}
            min={1}
            max={100}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-1">Level</label>
          <input
            type="number"
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            min={1}
            max={100}
            className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Conditions */}
      <div>
        <label className="block text-sm text-gray-400 mb-2">Conditions</label>
        <div className="flex flex-wrap gap-2">
          {(["night", "cave", "water", "fishing", "firstTurn", "registered", "oppositeGender", "moonStone", "fastPokemon", "ultraBeast"] as const).map((c) => (
            <button
              key={c}
              onClick={() => toggleCondition(c)}
              className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                conditions[c] ? "bg-indigo-600/20 border-indigo-500 text-indigo-300" : "border-gray-700 text-gray-500 hover:text-gray-300"
              }`}
            >
              {c.replace(/([A-Z])/g, " $1").toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <button
        onClick={calculate}
        disabled={!pokemon || loading}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-3 rounded-lg text-sm font-medium transition-colors"
      >
        {loading ? "Calculating..." : "Calculate"}
      </button>

      {error && <div className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded px-3 py-2">{error}</div>}

      {/* Results */}
      {results.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
          <div className="px-4 py-2 border-b border-gray-800 text-sm text-gray-400">Catch Probability</div>
          <div className="divide-y divide-gray-800/50">
            {results.map((r) => (
              <div key={r.ball} className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm capitalize font-medium">{r.ball.replace(/-/g, " ")}</span>
                <div className="flex items-center gap-3">
                  <div className="w-32 bg-gray-800 rounded-full h-2">
                    <div
                      className="h-2 rounded-full bg-green-500 transition-all"
                      style={{ width: `${Math.min(100, r.probability * 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-mono w-16 text-right">
                    {(r.probability * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
