"use client";

import type { Run, Pokemon, FailedCatch } from "@/types/run";

interface Props {
  run: Run;
}

export function SummaryView({ run }: Props) {
  const players = Object.values(run.players || {});
  const allPokemon = Object.values(run.pokemon || {});
  const allFailedCatches = Object.values(run.failedCatches || {}) as FailedCatch[];
  const locations = Object.values(run.locations || {}).sort((a, b) => a.order - b.order);

  const getTeam = (playerId: string): Pokemon[] =>
    allPokemon.filter((p) => p.playerId === playerId && p.location === "team");

  const getGraveyard = (playerId: string): Pokemon[] =>
    allPokemon.filter((p) => p.playerId === playerId && p.location === "grave");

  const getBoxCount = (playerId: string): number =>
    allPokemon.filter((p) => p.playerId === playerId && p.location === "box").length;

  // Count unique encounters (soul-linked groups count as 1)
  const countUniqueEncounters = (): number => {
    const counted = new Set<string>();
    let count = 0;
    for (const p of allPokemon) {
      if (p.soulLink) {
        if (!counted.has(p.soulLink)) {
          counted.add(p.soulLink);
          count++;
        }
      } else {
        count++;
      }
    }
    return count;
  };

  // Count unique deaths (linked deaths = 1 death event)
  const countUniqueDeaths = (): number => {
    const deadPokemon = allPokemon.filter((p) => p.location === "grave");
    const counted = new Set<string>();
    let count = 0;
    for (const p of deadPokemon) {
      if (p.soulLink) {
        if (!counted.has(p.soulLink)) {
          counted.add(p.soulLink);
          count++;
        }
      } else {
        count++;
      }
    }
    return count;
  };

  // Kill stats: who killed the most pokemon
  const getKillStats = (): { name: string; kills: number }[] => {
    const killMap: Record<string, number> = {};
    const counted = new Set<string>();

    for (const p of allPokemon) {
      if (p.location === "grave" && p.killedBy) {
        // Count linked deaths as one kill event
        const key = p.soulLink || p.id;
        if (!counted.has(key)) {
          counted.add(key);
          killMap[p.killedBy] = (killMap[p.killedBy] || 0) + 1;
        }
      }
    }

    return Object.entries(killMap)
      .map(([name, kills]) => ({ name, kills }))
      .sort((a, b) => b.kills - a.kills);
  };

  const getFailedCatchStats = (): { name: string; fails: number }[] => {
    const failMap: Record<string, number> = {};
    for (const fc of allFailedCatches) {
      const player = run.players[fc.playerId];
      const name = player?.name || "Unknown";
      failMap[name] = (failMap[name] || 0) + 1;
    }
    return Object.entries(failMap)
      .map(([name, fails]) => ({ name, fails }))
      .sort((a, b) => b.fails - a.fails);
  };

  const totalEncounters = countUniqueEncounters();
  const totalDeaths = countUniqueDeaths();
  const totalFailedCatches = allFailedCatches.length;
  const killStats = getKillStats();
  const failedCatchStats = getFailedCatchStats();

  return (
    <div className="space-y-6">
      {/* Run stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <StatCard label="Locations" value={locations.length} />
        <StatCard label="Encounters" value={totalEncounters} />
        <StatCard label="Deaths" value={totalDeaths} />
        <StatCard label="Failed Catches" value={totalFailedCatches} />
        <StatCard label="Players" value={players.length} />
      </div>

      {/* Kill leaderboard */}
      {killStats.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <h3 className="text-sm font-medium text-gray-400 mb-3">Kill Attribution</h3>
          <div className="space-y-2">
            {killStats.map(({ name, kills }) => (
              <div key={name} className="flex items-center justify-between text-sm">
                <span>{name}</span>
                <span className="text-red-400 font-medium">{kills} kill{kills !== 1 ? "s" : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Failed catch leaderboard */}
      {failedCatchStats.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-4">
          <h3 className="text-sm font-medium text-gray-400 mb-3">Failed Catch Attribution</h3>
          <div className="space-y-2">
            {failedCatchStats.map(({ name, fails }) => (
              <div key={name} className="flex items-center justify-between text-sm">
                <span>{name}</span>
                <span className="text-orange-400 font-medium">{fails} failed catch{fails !== 1 ? "es" : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-player summary */}
      {players.map((player) => {
        const team = getTeam(player.id);
        const graveyard = getGraveyard(player.id);
        const boxCount = getBoxCount(player.id);

        return (
          <div key={player.id} className="bg-gray-900 border border-gray-800 rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3" style={{ color: player.color }}>
              {player.name}
            </h3>

            {/* Team */}
            <div className="mb-4">
              <h4 className="text-sm text-gray-400 mb-2">Team ({team.length}/6)</h4>
              <div className="flex flex-wrap gap-2">
                {team.map((p) => (
                  <div key={p.id} className="flex items-center gap-1.5 bg-gray-800 border border-gray-700 rounded px-2 py-1">
                    <img
                      src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.speciesId}.png`}
                      alt={p.nickname}
                      className="w-8 h-8"
                    />
                    <div>
                      <div className="text-xs font-medium">{p.nickname}</div>
                      {p.level && <div className="text-[10px] text-gray-500">Lv.{p.level}</div>}
                    </div>
                  </div>
                ))}
                {team.length === 0 && <span className="text-sm text-gray-600">No team members</span>}
              </div>
            </div>

            {/* Box & Graveyard counts */}
            <div className="flex gap-6 text-sm text-gray-400">
              <span>📦 {boxCount} in box</span>
              <span>💀 {graveyard.length} dead</span>
            </div>

            {/* Graveyard */}
            {graveyard.length > 0 && (
              <div className="mt-3">
                <h4 className="text-sm text-gray-500 mb-1">Graveyard</h4>
                <div className="flex flex-wrap gap-1">
                  {graveyard.map((p) => (
                    <div key={p.id} className="flex items-center gap-1 bg-gray-800/50 border border-gray-700/50 rounded px-1.5 py-0.5 opacity-60">
                      <img
                        src={`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${p.speciesId}.png`}
                        alt={p.nickname}
                        className="w-5 h-5 grayscale"
                      />
                      <span className="text-[10px] line-through">{p.nickname}</span>
                      {p.killedBy && <span className="text-[10px] text-red-400/60 ml-0.5">({p.killedBy})</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg px-4 py-3 text-center">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs text-gray-400">{label}</div>
    </div>
  );
}
