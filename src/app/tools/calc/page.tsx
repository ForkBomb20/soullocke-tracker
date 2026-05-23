"use client";

import { redirect } from "next/navigation";

// Calc page is disabled — the Matchup page handles both one-sided and two-sided calculations.
// Enter moves for only one side to use it as a one-directional damage calc.
export default function CalcPage() {
  redirect("/tools/matchup");
}
