/**
 * calculations.ts — ALL of the maths for Farm Leak Detector lives in this one file.
 *
 * The farmer never has to work anything out. Every number shown on screen and
 * every number the AI assistant says comes from these functions, applied to the
 * data in src/data/mockFarm.ts. Formulas follow section 07 of the project report.
 */

/** One day on the farm. */
export interface DayRecord {
  /** ISO date, e.g. "2026-12-18" */
  date: string;
  /** Short label, e.g. "18 Dec" */
  label: string;
  /** Paddock the herd grazed that day, e.g. "P12" */
  paddockId: string;
  /** Milk the herd was expected to make, kgMS per cow */
  expectedPerCow: number;
  /** Milk the herd actually made, kgMS per cow */
  actualPerCow: number;
  /** Average grass cover on the farm that day, kg DM per hectare */
  coverKgHa: number;
  /** Grass growth that day, kg DM per hectare per day */
  growthKgHaDay: number;
  /** Rain that day, mm */
  rainMm: number;
  /** Highest temperature that day, °C */
  tempMaxC: number;
  /** Bought-in feed given that day, kg DM per cow */
  supplementKgPerCow: number;
}

/** Contracted milk price used across the app, NZD per kgMS (report section 09). */
export const MILK_PRICE_PER_KGMS = 10.1;

/** Planned feed a milking cow eats each day, kg DM (report section 07). */
export const FEED_KG_PER_COW_PER_DAY = 16;

/** Grass that must stay behind after grazing — cows cannot eat below this. */
export const RESIDUAL_COVER_KG_HA = 1500;

/** A day counts as a "leak event" when milk falls at least this far below expected. */
export const LEAK_EVENT_GAP_PER_COW = 0.08;

/** A paddock is flagged as a leak after at least this many bad days (report section 09). */
export const LEAK_MIN_EVENTS = 3;

const round2 = (n: number) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ */
/* Milk                                                                */
/* ------------------------------------------------------------------ */

/** Milk missing per cow on one day. Never negative — a good day is not a leak. */
export function milkGapPerCow(day: DayRecord): number {
  return round2(Math.max(0, day.expectedPerCow - day.actualPerCow));
}

/** Extra milk per cow on a good day (actual above expected). Never negative. */
export function milkSurplusPerCow(day: DayRecord): number {
  return round2(Math.max(0, day.actualPerCow - day.expectedPerCow));
}

/** Total milk missing for the whole herd on one day, kgMS. */
export function milkGapKg(day: DayRecord, cows: number): number {
  return round2(milkGapPerCow(day) * cows);
}

/** Money value of one day's missing milk, NZD. (Gross milk gap × price, report 07.) */
export function moneyLost(day: DayRecord, cows: number): number {
  return round2(milkGapKg(day, cows) * MILK_PRICE_PER_KGMS);
}

/** Money value of one day's extra milk on a good day, NZD. */
export function moneyGained(day: DayRecord, cows: number): number {
  return round2(milkSurplusPerCow(day) * cows * MILK_PRICE_PER_KGMS);
}

/** Is this day a "leak event" — milk well below expected? */
export function isLeakEvent(day: DayRecord): boolean {
  return milkGapPerCow(day) >= LEAK_EVENT_GAP_PER_COW;
}

/* ------------------------------------------------------------------ */
/* Feed                                                                */
/* ------------------------------------------------------------------ */

/** How much grass the herd needs each day, kg DM. (Feed demand, report 07.) */
export function feedDemandKg(cows: number, kgPerCow = FEED_KG_PER_COW_PER_DAY): number {
  return cows * kgPerCow;
}

/** How much new grass the farm grows each day, kg DM. */
export function feedGrowthKg(growthKgHaDay: number, areaHa: number): number {
  return round2(growthKgHaDay * areaHa);
}

/** Everything the cows can eat in a day: new grass + bought-in feed, kg DM. */
export function feedSupplyKg(day: DayRecord, areaHa: number, cows: number): number {
  return round2(feedGrowthKg(day.growthKgHaDay, areaHa) + day.supplementKgPerCow * cows);
}

export interface FeedState {
  coverKgHa: number;
  areaHa: number;
  cows: number;
  growthKgHaDay: number;
  supplementKgPerCow: number;
}

/**
 * Days of feed left: the grass bank above the grazing residual, divided by the
 * amount the herd eats each day beyond what grows (and beyond any supplement).
 * Returns Infinity when growth + supplement fully cover demand.
 */
export function daysOfFeedLeft(state: FeedState): number {
  const usableKg = Math.max(0, state.coverKgHa - RESIDUAL_COVER_KG_HA) * state.areaHa;
  const dailyShortfall =
    feedDemandKg(state.cows) -
    feedGrowthKg(state.growthKgHaDay, state.areaHa) -
    state.supplementKgPerCow * state.cows;
  if (dailyShortfall <= 0) return Infinity;
  return Math.floor(usableKg / dailyShortfall);
}

/* ------------------------------------------------------------------ */
/* Summaries                                                           */
/* ------------------------------------------------------------------ */

export interface MonthSummary {
  /** e.g. "December 2026" */
  name: string;
  days: number;
  expectedKg: number;
  actualKg: number;
  lostKg: number;
  lostMoney: number;
  gainedKg: number;
  gainedMoney: number;
  leakEvents: number;
  worstDay: DayRecord | null;
}

export function monthSummary(name: string, days: DayRecord[], cows: number): MonthSummary {
  let expectedKg = 0;
  let actualKg = 0;
  let lostKg = 0;
  let lostMoney = 0;
  let gainedKg = 0;
  let gainedMoney = 0;
  let leakEvents = 0;
  let worstDay: DayRecord | null = null;
  let worstGap = -1;

  for (const day of days) {
    expectedKg += day.expectedPerCow * cows;
    actualKg += day.actualPerCow * cows;
    lostKg += milkGapKg(day, cows);
    lostMoney += moneyLost(day, cows);
    gainedKg += milkSurplusPerCow(day) * cows;
    gainedMoney += moneyGained(day, cows);
    if (isLeakEvent(day)) leakEvents += 1;
    const gap = milkGapPerCow(day);
    if (gap > worstGap) {
      worstGap = gap;
      worstDay = day;
    }
  }

  return {
    name,
    days: days.length,
    expectedKg: round2(expectedKg),
    actualKg: round2(actualKg),
    lostKg: round2(lostKg),
    lostMoney: round2(lostMoney),
    gainedKg: round2(gainedKg),
    gainedMoney: round2(gainedMoney),
    leakEvents,
    worstDay,
  };
}

export interface MonthComparison {
  /** Change in money lost (this month minus last month). Negative is good. */
  lostMoneyChange: number;
  /** Change in actual milk made, kgMS. Positive is good. */
  actualKgChange: number;
  /** Change in leak event days. Negative is good. */
  leakEventsChange: number;
}

export function compareMonths(current: MonthSummary, previous: MonthSummary): MonthComparison {
  return {
    lostMoneyChange: round2(current.lostMoney - previous.lostMoney),
    actualKgChange: round2(current.actualKg - previous.actualKg),
    leakEventsChange: current.leakEvents - previous.leakEvents,
  };
}

export interface PaddockSummary {
  paddockId: string;
  grazings: number;
  avgExpectedPerCow: number;
  avgActualPerCow: number;
  avgGapPerCow: number;
  totalLostMoney: number;
  leakEvents: number;
  isLeak: boolean;
}

export function paddockSummaries(days: DayRecord[], cows: number): PaddockSummary[] {
  const byPaddock = new Map<string, DayRecord[]>();
  for (const day of days) {
    const list = byPaddock.get(day.paddockId) ?? [];
    list.push(day);
    byPaddock.set(day.paddockId, list);
  }

  const summaries: PaddockSummary[] = [];
  for (const [paddockId, list] of byPaddock) {
    const grazings = list.length;
    const avgExpected = list.reduce((s, d) => s + d.expectedPerCow, 0) / grazings;
    const avgActual = list.reduce((s, d) => s + d.actualPerCow, 0) / grazings;
    const leakEvents = list.filter(isLeakEvent).length;
    summaries.push({
      paddockId,
      grazings,
      avgExpectedPerCow: round2(avgExpected),
      avgActualPerCow: round2(avgActual),
      avgGapPerCow: round2(Math.max(0, avgExpected - avgActual)),
      totalLostMoney: round2(list.reduce((s, d) => s + moneyLost(d, cows), 0)),
      leakEvents,
      isLeak: leakEvents >= LEAK_MIN_EVENTS,
    });
  }

  // Worst paddock first, so the problem is always at the top of the list.
  return summaries.sort((a, b) => b.totalLostMoney - a.totalLostMoney);
}

export interface LeakFinding {
  summary: PaddockSummary;
  /** The leak-event days for this paddock, oldest first. */
  eventDays: DayRecord[];
  /** Money lost on an average bad day for this paddock, NZD. */
  avgMoneyLostPerEvent: number;
  /** Money lost across all the bad days, NZD. */
  totalMoneyLost: number;
}

/** The headline leak: the paddock with repeated bad days and the biggest loss. */
export function findLeak(days: DayRecord[], cows: number): LeakFinding | null {
  const summaries = paddockSummaries(days, cows);
  const leak = summaries.find((s) => s.isLeak);
  if (!leak) return null;
  const eventDays = days.filter((d) => d.paddockId === leak.paddockId && isLeakEvent(d));
  return {
    summary: leak,
    eventDays,
    avgMoneyLostPerEvent: eventDays.length
      ? round2(eventDays.reduce((s, d) => s + moneyLost(d, cows), 0) / eventDays.length)
      : 0,
    totalMoneyLost: leak.totalLostMoney,
  };
}

/* ------------------------------------------------------------------ */
/* Plain formatting helpers (so every screen shows numbers the same)  */
/* ------------------------------------------------------------------ */

/** "$424" or "$424.20" — cents only when they matter. */
export function formatMoney(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded)
    ? `$${rounded.toLocaleString("en-NZ")}`
    : `$${rounded.toLocaleString("en-NZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "1,234" with thousands separators. */
export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString("en-NZ");
}

/** "1.60" — always two decimals for kgMS per cow. */
export function formatPerCow(n: number): string {
  return n.toFixed(2);
}
