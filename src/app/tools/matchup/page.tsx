"use client";

import { useState } from "react";
import { getPokemon, getMove, searchPokemon, searchMoves } from "@/lib/pokeapi";
import { computeStats, calculateMoveDamage, getTypeChart, type DamageResult } from "@/lib/damage";

interface MoveSlot {
  value: string;
  suggestions: string[];
  showSugg: boolean;
}

const emptySlots = (): MoveSlot[] => [
  { value: "", suggestions: [], showSugg: false },
  { value: "", suggestions: [], showSugg: false },
  { value: "", suggestions: [], showSugg: false },
  { value: "", suggestions: [], showSugg: false },
];

export default function MatchupPage() {
  const [pokemon1, setPokemon1] = useState("");
  const [pokemon2, setPokemon2] = useState("");
  const [gen, setGen] = useState(5);
  const [level1, setLevel1] = useState("50");
  const [level2, setLevel2] = useState("50");
  const [moves1, setMoves1] = useState<MoveSlot[]>(emptySlots());
  const [moves2, setMoves2] = useState<MoveSlot[]>(emptySlots());
  const [results1v2, setResults1v2] = useState<DamageResult[]>([]);
  const [results2v1, setResults2v1] = useState<DamageResult[]>([]);
  const [hp1, setHp1] = useState(0);
  const [hp2, setHp2] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [sugg1, setSugg1] = useState<{ name: string; id: number }[]>([]);
  const [sugg2, setSugg2] = useState<{ name: string; id: number }[]>([]);
  const [showSugg1, setShowSugg1] = useState(false);
  const [showSugg2, setShowSugg2] = useState(false);

  const handleSearch1 = async (q: string) => {
    setPokemon1(q);
    if (q.length >= 2) { setSugg1(await searchPokemon(q)); setShowSugg1(true); }
    else setShowSugg1(false);
  };

  const handleSearch2 = async (q: string) => {
    setPokemon2(q);
    if (q.length >= 2) { setSugg2(await searchPokemon(q)); setShowSugg2(true); }
    else setShowSugg2(false);
  };

  const updateMoveSlot = async (side: 1 | 2, index: number, value: string) => {
    const setter = side === 1 ? setMoves1 : setMoves2;
    const slots = side === 1 ? [...moves1] : [...moves2];
    slots[index] = { ...slots[index], value };

    if (value.length >= 2) {
      const suggestions = await searchMoves(value);
      slots[index].suggestions = suggestions;
      slots[index].showSugg = true;
    } else {
      slots[index].suggestions = [];
      slots[index].showSugg = false;
    }
    setter(slots);
  };

  const selectMove = (side: 1 | 2, index: number, name: string) => {
    const setter = side === 1 ? setMoves1 : setMoves2;
    const slots = side === 1 ? [...moves1] : [...moves2];
    slots[index] = { value: name, suggestions: [], showSugg: false };
    setter(slots);
  };

  const hideSuggestions = (side: 1 | 2, index: number) => {
    setTimeout(() => {
      const setter = side === 1 ? setMoves1 : setMoves2;
      const slots = side === 1 ? [...moves1] : [...moves2];
      slots[index] = { ...slots[index], showSugg: false };
      setter(slots);
    }, 200);
  };

  const calculate = async () => {
    setError("");
    setResults1v2([]);
    setResults2v1([]);
    setLoading(true);

    try {
      const [data1, data2] = await Promise.all([
        getPokemon(pokemon1.toLowerCase()),
        getPokemon(pokemon2.toLowerCase()),
      ]);

      const types1 = data1.types.map((t) => t.type.name);
      const types2 = data2.types.map((t) => t.type.name);

      const base1 = Object.fromEntries(data1.stats.map((s) => [s.stat.name, s.base_stat])) as any;
      const base2 = Object.fromEntries(data2.stats.map((s) => [s.stat.name, s.base_stat])) as any;

      const lvl1 = Number(level1) || 50;
      const lvl2 = Number(level2) || 50;
      const stats1 = computeStats(base1, lvl1, gen);
      const stats2 = computeStats(base2, lvl2, gen);
      setHp1(stats1.hp);
      setHp2(stats2.hp);

      const typeChart = await getTypeChart(gen);

      const fetchMoves = async (slots: MoveSlot[]) => {
        const filled = slots.filter((s) => s.value.trim());
        if (filled.length === 0) return [];
        const moveData = await Promise.all(filled.map((s) => getMove(s.value.trim().toLowerCase())));
        return moveData
          .filter((m) => m.power)
          .map((m) => ({ name: m.name, type: m.type.name, category: m.damage_class.name, power: m.power! }));
      };

      const [movesData1, movesData2] = await Promise.all([
        fetchMoves(moves1),
        fetchMoves(moves2),
      ]);

      const calcSide = (moves: typeof movesData1, atkStats: typeof stats1, defStats: typeof stats2, atkTypes: string[], defTypes: string[], level: number) => {
        const results: DamageResult[] = [];
        for (const move of moves) {
          const r = calculateMoveDamage(move, atkStats, defStats, atkTypes, defTypes, level, gen, typeChart);
          if (r) results.push(r);
        }
        results.sort((a, b) => b.maxDamage - a.maxDamage);
        return results;
      };

      setResults1v2(calcSide(movesData1, stats1, stats2, types1, types2, lvl1));
      setResults2v1(calcSide(movesData2, stats2, stats1, types2, types1, lvl2));
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const hasMoves = moves1.some((s) => s.value.trim()) || moves2.some((s) => s.value.trim());

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Damage Calculator</h1>
      <p className="text-sm text-gray-400">
        Blank set: 31 IVs, 0 EVs, neutral nature. Enter up to 4 moves per side.
      </p>

      {/* Simplification notice */}
      <div className="bg-yellow-900/20 border border-yellow-700/40 rounded px-3 py-2 text-xs text-yellow-200/80">
        <strong>Simplifications:</strong> No items, no abilities, no weather, no terrain, no critical hits, no stat boosts.
        For full accuracy, use{" "}
        <a href="https://calc.pokemonshowdown.com" target="_blank" rel="noopener noreferrer" className="text-yellow-300 underline hover:text-yellow-200">
          Pokemon Showdown's Damage Calculator
        </a>.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Pokemon 1 */}
        <div className="space-y-3">
          <div className="relative">
            <label className="block text-sm text-gray-400 mb-1">Pokemon 1</label>
            <input
              type="text" value={pokemon1}
              onChange={(e) => handleSearch1(e.target.value)}
              onBlur={() => setTimeout(() => setShowSugg1(false), 200)}
              placeholder="Pokemon name"
              className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
            />
            {showSugg1 && sugg1.length > 0 && (
              <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-48 overflow-y-auto z-10">
                {sugg1.map((r) => (
                  <button key={r.id} onMouseDown={() => { setPokemon1(r.name); setShowSugg1(false); }}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 capitalize">{r.name.replace(/-/g, " ")}</button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Level</label>
            <input type="number" value={level1} onChange={(e) => setLevel1(e.target.value)} min={1} max={100}
              className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-sm focus:outline-none focus:border-indigo-500" />
          </div>
          <MoveSlots slots={moves1} side={1} onUpdate={updateMoveSlot} onSelect={selectMove} onBlur={hideSuggestions} />
        </div>

        {/* Pokemon 2 */}
        <div className="space-y-3">
          <div className="relative">
            <label className="block text-sm text-gray-400 mb-1">Pokemon 2</label>
            <input
              type="text" value={pokemon2}
              onChange={(e) => handleSearch2(e.target.value)}
              onBlur={() => setTimeout(() => setShowSugg2(false), 200)}
              placeholder="Pokemon name"
              className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
            />
            {showSugg2 && sugg2.length > 0 && (
              <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-48 overflow-y-auto z-10">
                {sugg2.map((r) => (
                  <button key={r.id} onMouseDown={() => { setPokemon2(r.name); setShowSugg2(false); }}
                    className="w-full text-left px-3 py-1.5 text-sm hover:bg-gray-800 capitalize">{r.name.replace(/-/g, " ")}</button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Level</label>
            <input type="number" value={level2} onChange={(e) => setLevel2(e.target.value)} min={1} max={100}
              className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-sm focus:outline-none focus:border-indigo-500" />
          </div>
          <MoveSlots slots={moves2} side={2} onUpdate={updateMoveSlot} onSelect={selectMove} onBlur={hideSuggestions} />
        </div>
      </div>

      {/* Generation */}
      <div className="flex justify-center">
        <div>
          <label className="block text-sm text-gray-400 mb-1 text-center">Generation</label>
          <select value={gen} onChange={(e) => setGen(Number(e.target.value))}
            className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => <option key={g} value={g}>Gen {g}</option>)}
          </select>
        </div>
      </div>

      <button onClick={calculate} disabled={!pokemon1 || !pokemon2 || !hasMoves || loading}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-3 rounded-lg text-sm font-medium transition-colors">
        {loading ? "Calculating..." : "Calculate"}
      </button>

      {error && <div className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded px-3 py-2">{error}</div>}

      {/* Results */}
      {(results1v2.length > 0 || results2v1.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results1v2.length > 0 && (
            <ResultPanel title={`${pokemon1} → ${pokemon2} (${hp2} HP)`} results={results1v2} />
          )}
          {results2v1.length > 0 && (
            <ResultPanel title={`${pokemon2} → ${pokemon1} (${hp1} HP)`} results={results2v1} />
          )}
        </div>
      )}
    </div>
  );
}

function MoveSlots({
  slots,
  side,
  onUpdate,
  onSelect,
  onBlur,
}: {
  slots: MoveSlot[];
  side: 1 | 2;
  onUpdate: (side: 1 | 2, index: number, value: string) => void;
  onSelect: (side: 1 | 2, index: number, name: string) => void;
  onBlur: (side: 1 | 2, index: number) => void;
}) {
  return (
    <div>
      <label className="block text-xs text-gray-500 mb-1">Moves (0-4)</label>
      <div className="space-y-1.5">
        {slots.map((slot, i) => (
          <div key={i} className="relative">
            <input
              type="text"
              value={slot.value}
              onChange={(e) => onUpdate(side, i, e.target.value)}
              onBlur={() => onBlur(side, i)}
              placeholder={`Move ${i + 1}`}
              className="w-full bg-gray-900 border border-gray-700 rounded px-2 py-1.5 text-xs focus:outline-none focus:border-indigo-500"
            />
            {slot.showSugg && slot.suggestions.length > 0 && (
              <div className="absolute top-full mt-1 w-full bg-gray-900 border border-gray-700 rounded max-h-32 overflow-y-auto z-10">
                {slot.suggestions.map((name) => (
                  <button
                    key={name}
                    onMouseDown={() => onSelect(side, i, name)}
                    className="w-full text-left px-2 py-1 text-xs hover:bg-gray-800 capitalize"
                  >
                    {name.replace(/-/g, " ")}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ResultPanel({ title, results }: { title: string; results: DamageResult[] }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="px-4 py-2 border-b border-gray-800 text-sm font-medium capitalize">{title.replace(/-/g, " ")}</div>
      <div className="divide-y divide-gray-800/50">
        {results.map((r) => (
          <div key={r.move} className="px-4 py-2 flex items-center gap-3 text-sm">
            <span className="w-5 text-center">{effectivenessIcon(r.effectiveness)}</span>
            <span className="flex-1 capitalize font-medium">{r.move.replace(/-/g, " ")}</span>
            <span className="font-mono text-right">
              <span className="font-bold">{r.minDamage}-{r.maxDamage}</span>
              <span className="text-gray-500 ml-2">({r.minPct.toFixed(1)}-{r.maxPct.toFixed(1)}%)</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function effectivenessIcon(eff: number): string {
  if (eff === 0) return "⛔";
  if (eff >= 4) return "💥";
  if (eff >= 2) return "✨";
  if (eff <= 0.5) return "🛡️";
  return "▪️";
}
