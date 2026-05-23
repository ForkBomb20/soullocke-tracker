"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { REGIONS, GAMES, type Region } from "@/types/run";
import { getRecentRuns, removeRecentRun, type RecentRun } from "@/lib/recent-runs";

const PLAYER_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316"];

export default function Home() {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [joinId, setJoinId] = useState("");
  const [recentRuns, setRecentRuns] = useState<RecentRun[]>([]);

  useEffect(() => {
    setRecentRuns(getRecentRuns());
  }, []);

  // Create run form state
  const [runName, setRunName] = useState("");
  const [region, setRegion] = useState<Region>("kanto");
  const [game, setGame] = useState(GAMES.kanto[0]);
  const [players, setPlayers] = useState([
    { name: "Player 1", color: PLAYER_COLORS[0] },
    { name: "Player 2", color: PLAYER_COLORS[1] },
  ]);

  const handleRegionChange = (r: Region) => {
    setRegion(r);
    setGame(GAMES[r][0]);
  };

  const addPlayer = () => {
    if (players.length >= 6) return;
    setPlayers([...players, { name: `Player ${players.length + 1}`, color: PLAYER_COLORS[players.length] }]);
  };

  const removePlayer = (idx: number) => {
    if (players.length <= 2) return;
    setPlayers(players.filter((_, i) => i !== idx));
  };

  const handleCreate = async () => {
    if (!runName.trim()) return;
    const { createRun } = await import("@/lib/runs");
    const id = await createRun(runName.trim(), region, game, players);
    router.push(`/run/${id}`);
  };

  const handleJoin = () => {
    if (joinId.trim()) {
      router.push(`/run/${joinId.trim()}`);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8 py-12">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Soullocke Tracker</h1>
        <p className="text-gray-400">Track your soullocke runs with friends. Battle tools included.</p>
      </div>

      {/* Recent runs */}
      {recentRuns.length > 0 && (
        <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-semibold mb-3">Your Recent Runs</h2>
          <div className="space-y-2">
            {recentRuns.map((r) => (
              <div key={r.id} className="flex items-center gap-3 bg-gray-800 border border-gray-700 rounded px-3 py-2">
                <a href={`/run/${r.id}`} className="flex-1 hover:text-indigo-400 transition-colors">
                  <div className="text-sm font-medium">{r.name}</div>
                  <div className="text-xs text-gray-500">
                    {r.game.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}
                  </div>
                </a>
                <button
                  onClick={() => { removeRecentRun(r.id); setRecentRuns(getRecentRuns()); }}
                  className="text-gray-500 hover:text-red-400 text-xs transition-colors"
                  title="Remove from recents"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Join existing run */}
      <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-semibold mb-3">Join Existing Run</h2>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Run ID"
            value={joinId}
            onChange={(e) => setJoinId(e.target.value)}
            className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
          />
          <button
            onClick={handleJoin}
            className="bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded text-sm font-medium transition-colors"
          >
            Join
          </button>
        </div>
      </div>

      {/* Create new run */}
      {!creating ? (
        <button
          onClick={() => setCreating(true)}
          className="bg-green-600 hover:bg-green-500 px-6 py-3 rounded-lg text-lg font-medium transition-colors"
        >
          Create New Run
        </button>
      ) : (
        <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-lg p-6 space-y-4">
          <h2 className="text-lg font-semibold">New Soullocke Run</h2>

          <div>
            <label className="block text-sm text-gray-400 mb-1">Run Name</label>
            <input
              type="text"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              placeholder="e.g. Nathan & Alex's Emerald Run"
              className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Region</label>
              <select
                value={region}
                onChange={(e) => handleRegionChange(e.target.value as Region)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Game</label>
              <select
                value={game}
                onChange={(e) => setGame(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
              >
                {GAMES[region].map((g) => (
                  <option key={g} value={g}>{g.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Players</label>
            <div className="space-y-2">
              {players.map((p, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={p.color}
                    onChange={(e) => {
                      const updated = [...players];
                      updated[idx] = { ...p, color: e.target.value };
                      setPlayers(updated);
                    }}
                    className="w-8 h-8 rounded cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) => {
                      const updated = [...players];
                      updated[idx] = { ...p, name: e.target.value };
                      setPlayers(updated);
                    }}
                    className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-indigo-500"
                  />
                  {players.length > 2 && (
                    <button onClick={() => removePlayer(idx)} className="text-red-400 hover:text-red-300 text-sm">
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            {players.length < 6 && (
              <button onClick={addPlayer} className="mt-2 text-sm text-indigo-400 hover:text-indigo-300">
                + Add Player
              </button>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              onClick={handleCreate}
              disabled={!runName.trim()}
              className="flex-1 bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 px-4 py-2 rounded text-sm font-medium transition-colors"
            >
              Create Run
            </button>
            <button
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded text-sm text-gray-400 hover:text-white border border-gray-700 hover:border-gray-600 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Tools section */}
      <div className="w-full max-w-2xl mt-8">
        <h2 className="text-lg font-semibold mb-4 text-center">Battle Tools</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {[
            { href: "/tools/matchup", label: "Damage Calc", desc: "Calculate move damage" },
            { href: "/tools/catch", label: "Catch Rate", desc: "Catch probability" },
            { href: "/tools/types", label: "Type Chart", desc: "Type effectiveness" },
            { href: "/tools/learnset", label: "Learnset", desc: "Moves by level" },
          ].map((tool) => (
            <a
              key={tool.href}
              href={tool.href}
              className="bg-gray-900 border border-gray-800 rounded-lg p-4 hover:border-indigo-500/50 transition-colors"
            >
              <div className="font-medium text-sm">{tool.label}</div>
              <div className="text-xs text-gray-500 mt-1">{tool.desc}</div>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
