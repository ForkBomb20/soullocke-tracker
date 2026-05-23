"use client";

import { useState, useMemo } from "react";
import { moveLinkedPokemon } from "@/lib/runs";
import { optimizeTeam, type EncounterGroup, type PlayerConfig, type TeamResult, type PokemonSlot } from "@/lib/team-optimizer";
import type { Run, Pokemon } from "@/types/run";

interface Props {
  run: Run;
}

const GAME_TO_GEN: Record<string, number> = {
  red: 1, blue: 1, yellow: 1, "firered": 3, "leafgreen": 3,
  "lets-go-pikachu": 7, "lets-go-eevee": 7,
  gold: 2, silver: 2, crystal: 2, heartgold: 4, soulsilver: 4,
  ruby: 3, sapphire: 3, emerald: 3, "omega-ruby": 6, "alpha-sapphire": 6,
  diamond: 4, pearl: 4, platinum: 4, "brilliant-diamond": 8, "shining-pearl": 8,
  black: 5, white: 5, "black-2": 5, "white-2": 5,
  x: 6, y: 6,
  sun: 7, moon: 7, "ultra-sun": 7, "ultra-moon": 7,
  sword: 8, shield: 8,
  scarlet: 9, violet: 9,
};

export function TeamBuilderView({ run }: Props) {
  const [skillWeights, setSkillWeights] = useState<Record<string, number>>({});
  const [result, setResult] = useState<TeamResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [lockedGroups, setLockedGroups] = useState<Set<string>>(new Set());
  const [applied, setApplied] = useState(false);

  const players = Object.values(run.players || {});
  const allPokemon = Object.values(run.pokemon || {});
  const gen = GAME_TO_GEN[run.game] || 4;

  const encounterGroups = useMemo(() => {
    const groups: Map<string, Pokemon[]> = new Map();

    for (const poke of allPokemon) {
      if (poke.location === "grave") continue;
      const key = poke.soulLink || `solo_${poke.id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(poke);
    }

    const result: EncounterGroup[] = [];
    for (const [key, pokemon] of groups) {
      result.push({
        soulLink: key.startsWith("solo_") ? null : key,
        pokemon: pokemon.map((p) => ({
          id: p.id,
          speciesId: p.speciesId,
          nickname: p.nickname,
          playerId: p.playerId,
        })),
      });
    }

    return result;
  }, [allPokemon]);

  const getSkillWeight = (playerId: string) => skillWeights[playerId] ?? 0.5;

  const handleOptimize = async () => {
    setLoading(true);
    setResult(null);
    setApplied(false);

    try {
      const playerConfigs: PlayerConfig[] = players.map((p) => ({
        id: p.id,
        name: p.name,
        skillWeight: getSkillWeight(p.id),
      }));

      const optimized = await optimizeTeam(encounterGroups, playerConfigs, gen);
      setResult(optimized);
    } catch (e) {
      console.error("Optimization failed:", e);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!result) return;
    setApplied(true);

    const selectedIds = new Set(
      result.selectedGroups.flatMap((g) => g.pokemon.map((p) => p.id))
    );

    for (const poke of allPokemon) {
      if (poke.location === "grave") continue;
      const shouldBeOnTeam = selectedIds.has(poke.id);
      const currentlyOnTeam = poke.location === "team";

      if (shouldBeOnTeam && !currentlyOnTeam) {
        await moveLinkedPokemon(run.id, poke.id, "team", run);
      } else if (!shouldBeOnTeam && currentlyOnTeam) {
        await moveLinkedPokemon(run.id, poke.id, "box", run);
      }
    }
  };

  const toggleLock = (groupKey: string) => {
    setLockedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const getGroupKey = (group: EncounterGroup) => group.soulLink || group.pokemon[0]?.id || "";

  const isGroupSelected = (group: EncounterGroup) => {
    if (!result) return false;
    const key = getGroupKey(group);
    return result.selectedGroups.some((g) => getGroupKey(g) === key);
  };

  if (encounterGroups.length === 0) {
    return (
      <div className="text-center py-12 text-gray-400">
        <p>No available Pokemon to build a team from.</p>
        <p className="text-sm mt-2">Catch some Pokemon in the Timeline tab first.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Skill Weights */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
        <h3 className="text-sm font-medium text-gray-300 mb-3">Player Skill Weights</h3>
        <p className="text-xs text-gray-500 mb-4">
          Higher skill = player can handle weaker Pokemon. The optimizer gives better Pokemon to less skilled players.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {players.map((p) => (
            <div key={p.id} className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
              <span className="text-sm w-24 truncate">{p.name}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={getSkillWeight(p.id) * 100}
                onChange={(e) => setSkillWeights((prev) => ({ ...prev, [p.id]: Number(e.target.value) / 100 }))}
                className="flex-1 accent-indigo-500"
              />
              <span className="text-xs text-gray-400 w-8 text-right">
                {Math.round(getSkillWeight(p.id) * 100)}%
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Available Encounter Groups */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-gray-300">
            Available Encounter Groups ({encounterGroups.length})
          </h3>
          {encounterGroups.length > 6 && (
            <span className="text-xs text-gray-500">
              Lock groups to force them on/off team
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {encounterGroups.map((group) => {
            const key = getGroupKey(group);
            const locked = lockedGroups.has(key);
            const selected = isGroupSelected(group);
            return (
              <div
                key={key}
                className={`border rounded p-2 transition-colors ${
                  selected
                    ? "border-green-500/50 bg-green-500/5"
                    : "border-gray-700 bg-gray-800"
                } ${locked ? "ring-1 ring-yellow-400/50" : ""}`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1">
                    {group.pokemon.length > 1 && (
                      <span className="text-[10px] text-pink-400">♥ linked</span>
                    )}
                  </div>
                  {encounterGroups.length > 6 && (
                    <button
                      onClick={() => toggleLock(key)}
                      className={`text-xs px-1.5 py-0.5 rounded transition-colors ${
                        locked
                          ? "bg-yellow-500/20 text-yellow-300 border border-yellow-500/50"
                          : "text-gray-500 hover:text-gray-300 border border-gray-700"
                      }`}
                    >
                      {locked ? "🔒" : "🔓"}
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {group.pokemon.map((slot) => {
                    const player = players.find((p) => p.id === slot.playerId);
                    return (
                      <div key={slot.id} className="flex items-center gap-2">
                        <img
                          src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${slot.speciesId}.png`}
                          alt={slot.nickname}
                          className="w-8 h-8"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium truncate">{slot.nickname}</div>
                          <div className="text-[10px] truncate" style={{ color: player?.color || "#888" }}>
                            {player?.name}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Optimize Button */}
      <button
        onClick={handleOptimize}
        disabled={loading}
        className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-3 rounded-lg text-sm font-medium transition-colors"
      >
        {loading ? "Optimizing..." : encounterGroups.length <= 6 ? "Score Current Team" : "Find Optimal Team"}
      </button>

      {/* Results */}
      {result && (
        <div className="space-y-4">
          <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-300">Recommended Team</h3>
              <div className="text-xs text-gray-400">
                Score: <span className="text-green-400 font-mono">{result.totalScore.toFixed(1)}</span>
              </div>
            </div>

            {/* Selected groups */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-4">
              {result.selectedGroups.map((group) => (
                <div key={getGroupKey(group)} className="border border-green-500/30 bg-green-500/5 rounded p-2">
                  {group.pokemon.map((slot) => {
                    const player = players.find((p) => p.id === slot.playerId);
                    return (
                      <div key={slot.id} className="flex items-center gap-2">
                        <img
                          src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${slot.speciesId}.png`}
                          alt={slot.nickname}
                          className="w-8 h-8"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium truncate">{slot.nickname}</div>
                          <div className="text-[10px]" style={{ color: player?.color || "#888" }}>
                            {player?.name}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Per-player scores */}
            <div className="border-t border-gray-800 pt-3">
              <h4 className="text-xs text-gray-500 mb-2">Player Scores</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {players.map((p) => {
                  const score = result.playerScores[p.id] || 0;
                  return (
                    <div key={p.id} className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color }} />
                      <span className="text-xs flex-1">{p.name}</span>
                      <span className="text-xs font-mono text-gray-400">{score.toFixed(1)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Score breakdown */}
            <div className="border-t border-gray-800 pt-3 mt-3">
              <h4 className="text-xs text-gray-500 mb-2">Score Breakdown</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                {players.map((p) => (
                  <div key={p.id} className="space-y-1">
                    <div className="text-xs font-medium" style={{ color: p.color }}>{p.name}</div>
                    <BreakdownRow label="Defensive" value={result.breakdown.defensiveCoverage[p.id]} />
                    <BreakdownRow label="Offensive" value={result.breakdown.offensiveCoverage[p.id]} />
                    <BreakdownRow label="Roles" value={result.breakdown.roleBalance[p.id]} />
                    <BreakdownRow label="Abilities" value={result.breakdown.abilityScore[p.id]} />
                    <BreakdownRow label="BST" value={result.breakdown.bstScore[p.id]} />
                  </div>
                ))}
              </div>
              {result.breakdown.balancePenalty !== 0 && (
                <div className="mt-2 text-xs text-red-400">
                  Balance penalty: {result.breakdown.balancePenalty.toFixed(1)}
                </div>
              )}
            </div>
          </div>

          {/* Apply button */}
          <button
            onClick={handleApply}
            disabled={applied}
            className={`w-full px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              applied
                ? "bg-green-800 text-green-300 cursor-default"
                : "bg-green-600 hover:bg-green-500"
            }`}
          >
            {applied ? "Applied! Check the Box tab." : "Apply to Team"}
          </button>
        </div>
      )}
    </div>
  );
}

function BreakdownRow({ label, value }: { label: string; value: number | undefined }) {
  const v = value ?? 0;
  return (
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-gray-500">{label}</span>
      <span className={`font-mono ${v >= 0 ? "text-green-400" : "text-red-400"}`}>
        {v >= 0 ? "+" : ""}{v.toFixed(1)}
      </span>
    </div>
  );
}
