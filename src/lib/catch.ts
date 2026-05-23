export interface CatchResult {
  ball: string;
  probability: number;
  shakes: string;
}

export interface CatchConditions {
  night?: boolean;
  cave?: boolean;
  water?: boolean;
  fishing?: boolean;
  firstTurn?: boolean;
  registered?: boolean;
  heavyPokemon?: boolean;
  moonStone?: boolean;
  oppositeGender?: boolean;
  fastPokemon?: boolean;
  ultraBeast?: boolean;
}

const BALL_MULTIPLIERS: Record<string, (conditions: CatchConditions, types: string[]) => number> = {
  "poke-ball": () => 1,
  "great-ball": () => 1.5,
  "ultra-ball": () => 2,
  "master-ball": () => 255,
  "net-ball": (_, types) => (types.includes("water") || types.includes("bug") ? 3.5 : 1),
  "dive-ball": (c) => (c.water || c.fishing ? 3.5 : 1),
  "nest-ball": () => 1, // computed separately based on level
  "repeat-ball": (c) => (c.registered ? 3.5 : 1),
  "timer-ball": () => 1, // turn-dependent, use max=4
  "dusk-ball": (c) => (c.night || c.cave ? 3 : 1),
  "quick-ball": (c) => (c.firstTurn ? 5 : 1),
  "fast-ball": (c) => (c.fastPokemon ? 4 : 1),
  "level-ball": () => 1, // level-dependent
  "love-ball": (c) => (c.oppositeGender ? 8 : 1),
  "moon-ball": (c) => (c.moonStone ? 4 : 1),
  "heavy-ball": () => 1, // weight-dependent, returns flat modifier
  "beast-ball": (c) => (c.ultraBeast ? 5 : 0.1),
};

const STATUS_MULTIPLIERS: Record<string, Record<number, number>> = {
  none: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1, 9: 1 },
  asleep: { 1: 1, 2: 2, 3: 2, 4: 2, 5: 2.5, 6: 2.5, 7: 2.5, 8: 2.5, 9: 2.5 },
  frozen: { 1: 1, 2: 2, 3: 2, 4: 2, 5: 2.5, 6: 2.5, 7: 2.5, 8: 2.5, 9: 2.5 },
  paralyzed: { 1: 1, 2: 1, 3: 1.5, 4: 1.5, 5: 1.5, 6: 1.5, 7: 1.5, 8: 1.5, 9: 1.5 },
  poisoned: { 1: 1, 2: 1, 3: 1.5, 4: 1.5, 5: 1.5, 6: 1.5, 7: 1.5, 8: 1.5, 9: 1.5 },
  burned: { 1: 1, 2: 1, 3: 1.5, 4: 1.5, 5: 1.5, 6: 1.5, 7: 1.5, 8: 1.5, 9: 1.5 },
};

export function calculateCatchRate(
  captureRate: number,
  gen: number,
  hpPercent: number,
  ball: string,
  status: string,
  level: number,
  types: string[],
  conditions: CatchConditions,
): CatchResult {
  if (ball === "master-ball") {
    return { ball, probability: 1, shakes: "Guaranteed" };
  }

  const ballMult = getBallMultiplier(ball, conditions, types);
  const statusMult = STATUS_MULTIPLIERS[status]?.[gen] ?? 1;

  if (gen === 1) {
    return calcGen1(captureRate, ballMult, status);
  } else if (gen === 2) {
    return calcGen2(captureRate, ballMult, statusMult, hpPercent, ball);
  } else if (gen <= 4) {
    return calcGen34(captureRate, ballMult, statusMult, hpPercent, ball);
  } else if (gen === 5) {
    return calcGen5(captureRate, ballMult, statusMult, hpPercent, ball);
  } else {
    return calcGen6Plus(captureRate, ballMult, statusMult, hpPercent, level, gen, ball);
  }
}

function getBallMultiplier(ball: string, conditions: CatchConditions, types: string[]): number {
  return BALL_MULTIPLIERS[ball]?.(conditions, types) ?? 1;
}

function calcGen1(captureRate: number, ballMult: number, status: string): CatchResult {
  const statusThreshold = (status === "asleep" || status === "frozen") ? 25 : (status !== "none" ? 12 : 0);
  const f = Math.min(255, Math.floor(captureRate * ballMult));
  const p = Math.min(1, (statusThreshold + f) / 256);
  return { ball: "", probability: p, shakes: `${(p * 100).toFixed(1)}%` };
}

function calcGen2(captureRate: number, ballMult: number, statusMult: number, hpPct: number, ball: string): CatchResult {
  const hpMax = 100;
  const hpCurrent = Math.max(1, Math.floor(hpMax * hpPct / 100));
  const a = Math.floor(((3 * hpMax - 2 * hpCurrent) * captureRate * ballMult) / (3 * hpMax)) * statusMult;
  const prob = Math.min(1, a / 255);
  return { ball, probability: prob, shakes: `${(prob * 100).toFixed(1)}%` };
}

function calcGen34(captureRate: number, ballMult: number, statusMult: number, hpPct: number, ball: string): CatchResult {
  const hpMax = 100;
  const hpCurrent = Math.max(1, Math.floor(hpMax * hpPct / 100));
  const a = Math.floor(((3 * hpMax - 2 * hpCurrent) * captureRate * ballMult) / (3 * hpMax)) * statusMult;
  const clampedA = Math.min(255, Math.max(1, Math.floor(a)));

  const b = Math.floor(1048560 / Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / clampedA))))));
  const prob = Math.min(1, Math.pow(b / 65536, 4));
  return { ball, probability: prob, shakes: `${(prob * 100).toFixed(1)}%` };
}

function calcGen5(captureRate: number, ballMult: number, statusMult: number, hpPct: number, ball: string): CatchResult {
  const hpMax = 100;
  const hpCurrent = Math.max(1, Math.floor(hpMax * hpPct / 100));
  const a = Math.floor(((3 * hpMax - 2 * hpCurrent) * captureRate * ballMult) / (3 * hpMax)) * statusMult;
  const clampedA = Math.min(255, Math.max(1, Math.floor(a)));

  const b = Math.floor(1048560 / Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / clampedA))))));
  const prob = Math.min(1, Math.pow(b / 65536, 3));
  return { ball, probability: prob, shakes: `${(prob * 100).toFixed(1)}%` };
}

function calcGen6Plus(captureRate: number, ballMult: number, statusMult: number, hpPct: number, level: number, gen: number, ball: string): CatchResult {
  const hpMax = 100;
  const hpCurrent = Math.max(1, Math.floor(hpMax * hpPct / 100));
  let a = Math.floor(((3 * hpMax - 2 * hpCurrent) * captureRate * ballMult) / (3 * hpMax)) * statusMult;

  // Gen 8+ level bonus
  if (gen >= 8) {
    const levelBonus = level < 13 ? Math.max(1, Math.floor((36 - 2 * level) / 10))
      : level > 30 ? Math.floor((2 * level - Pokemon_level_thing(level)) / 10) : 1;
    a = Math.floor(a * levelBonus);
  }

  const clampedA = Math.min(255, Math.max(1, Math.floor(a)));
  const b = Math.floor(65536 / Math.pow(255 / clampedA, 0.1875));
  const prob = Math.min(1, Math.pow(b / 65536, 4));
  return { ball, probability: prob, shakes: `${(prob * 100).toFixed(1)}%` };
}

// Placeholder for gen8 level calculation complexity
function Pokemon_level_thing(level: number): number {
  return level;
}

export function calculateComparisonTable(
  captureRate: number,
  gen: number,
  hpPercent: number,
  status: string,
  level: number,
  types: string[],
  conditions: CatchConditions,
  selectedBall?: string,
): CatchResult[] {
  const standardBalls = ["poke-ball", "great-ball", "ultra-ball"];
  const balls = selectedBall && !standardBalls.includes(selectedBall)
    ? [...standardBalls, selectedBall]
    : standardBalls;

  return balls.map((ball) => ({
    ...calculateCatchRate(captureRate, gen, hpPercent, ball, status, level, types, conditions),
    ball,
  }));
}
