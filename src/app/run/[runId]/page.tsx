"use client";

import { use, useState, useEffect } from "react";
import { useRun } from "@/hooks/useRun";
import { addRecentRun } from "@/lib/recent-runs";
import { TimelineView } from "@/components/tracker/TimelineView";
import { BoxView } from "@/components/tracker/BoxView";
import { SummaryView } from "@/components/tracker/SummaryView";
import { TeamBuilderView } from "@/components/tracker/TeamBuilderView";

type View = "timeline" | "box" | "summary" | "builder";

export default function RunPage({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = use(params);
  const { run, loading } = useRun(runId);
  const [view, setView] = useState<View>("timeline");

  useEffect(() => {
    if (run) {
      addRecentRun({ id: run.id, name: run.name, game: run.game });
    }
  }, [run?.id, run?.name, run?.game]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-gray-400">Loading run...</div>
      </div>
    );
  }

  if (!run) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="text-gray-400">Run not found.</div>
        <a href="/" className="text-indigo-400 hover:text-indigo-300 text-sm">Back to home</a>
      </div>
    );
  }

  const players = Object.values(run.players || {});

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{run.name}</h1>
          <p className="text-sm text-gray-400">
            {run.game.split("-").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")} — {players.map(p => p.name).join(", ")}
          </p>
        </div>
        <div className="flex items-center gap-1 bg-gray-900 border border-gray-800 rounded-lg p-1">
          {(["timeline", "box", "summary", "builder"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                view === v ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {v === "builder" ? "Team Builder" : v.charAt(0).toUpperCase() + v.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Share link */}
      <div className="bg-gray-900 border border-gray-800 rounded px-3 py-2 flex items-center gap-2 text-sm">
        <span className="text-gray-500">Share:</span>
        <code className="text-indigo-400 flex-1">{typeof window !== "undefined" ? window.location.href : ""}</code>
        <button
          onClick={() => navigator.clipboard.writeText(window.location.href)}
          className="text-gray-400 hover:text-white text-xs"
        >
          Copy
        </button>
      </div>

      {/* View content */}
      {view === "timeline" && <TimelineView run={run} />}
      {view === "box" && <BoxView run={run} />}
      {view === "summary" && <SummaryView run={run} />}
      {view === "builder" && <TeamBuilderView run={run} />}
    </div>
  );
}
