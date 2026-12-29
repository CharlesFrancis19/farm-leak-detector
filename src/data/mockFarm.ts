/**
 * mockFarm.ts — SAMPLE DATA for the demo.
 *
 * A made-up Waikato dairy farm with 92 days of records (1 Oct – 31 Dec 2026),
 * as if the farmer has been using the app for about three months.
 * Everything is generated from a fixed seed, so the numbers are identical on
 * every load. Nothing here is a real farm's data.
 *
 * The story in the data (all synthetic, from report section 09):
 * - Paddock P12 is grazed 9 times. Every time, milk drops well below expected.
 * - All other paddocks behave normally (actual ≈ expected).
 * - Grass growth slows from spring (Oct) into summer (Dec), so the feed bank
 *   slowly shrinks — the farmer can watch "days of feed left" fall.
 */

import type { DayRecord } from "@/lib/calculations";

export interface Paddock {
  id: string;
  name: string;
  sizeHa: number;
  note: string;
}

export const FARM = {
  name: "Willow Creek Farm",
  region: "Waikato",
  cows: 350,
  areaHa: 120,
  dataFrom: "2026-10-01",
  dataTo: "2026-12-31",
};

export const PADDOCKS: Paddock[] = [
  { id: "P1", name: "P1 · Home paddock", sizeHa: 10, note: "Close to the shed." },
  { id: "P2", name: "P2 · River flat", sizeHa: 10, note: "Flat, near the river." },
  { id: "P3", name: "P3 · Hill block", sizeHa: 10, note: "Rolling hill country." },
  { id: "P4", name: "P4 · Creek paddock", sizeHa: 10, note: "Creek runs along one fence." },
  { id: "P5", name: "P5 · Front paddock", sizeHa: 10, note: "By the road." },
  { id: "P6", name: "P6 · Back flat", sizeHa: 10, note: "Big flat at the back." },
  { id: "P7", name: "P7 · Gully paddock", sizeHa: 10, note: "Gully through the middle." },
  { id: "P8", name: "P8 · Race paddock", sizeHa: 10, note: "Along the main race." },
  { id: "P9", name: "P9 · Tank paddock", sizeHa: 10, note: "Under the water tank hill." },
  { id: "P10", name: "P10 · South flat", sizeHa: 10, note: "South boundary flat." },
  { id: "P11", name: "P11 · Bush edge", sizeHa: 10, note: "Bush along one side." },
  {
    id: "P12",
    name: "P12 · Far paddock",
    sizeHa: 10,
    note: "The far paddock — a long walk from the shed, one water trough.",
  },
];

/** Deterministic pseudo-random generator (mulberry32) — same seed, same data. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function shortLabel(d: Date): string {
  return `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
}
export function monthNameOf(dateIso: string): string {
  const d = new Date(`${dateIso}T00:00:00Z`);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The nine P12 grazing days. Expected milk and the shortfall are set by hand so
 * the averages match the report's worked example exactly:
 * expected averages 1.60, actual averages 1.48, gap 0.12 kgMS/cow.
 * The shortfall grows a little over the three months — the leak is getting worse.
 * Keyed by day index (0 = 1 Oct 2026).
 */
const P12_EVENTS = new Map<number, { expected: number; deficit: number }>([
  [5, { expected: 1.72, deficit: 0.1 }], // 6 Oct
  [16, { expected: 1.69, deficit: 0.11 }], // 17 Oct
  [27, { expected: 1.66, deficit: 0.11 }], // 28 Oct
  [38, { expected: 1.62, deficit: 0.12 }], // 8 Nov
  [49, { expected: 1.6, deficit: 0.12 }], // 19 Nov — the report's example day
  [60, { expected: 1.58, deficit: 0.12 }], // 30 Nov
  [69, { expected: 1.55, deficit: 0.13 }], // 9 Dec
  [78, { expected: 1.51, deficit: 0.13 }], // 18 Dec
  [87, { expected: 1.47, deficit: 0.14 }], // 27 Dec
]);

const TOTAL_DAYS = 92; // 1 Oct – 31 Dec 2026
const NORMAL_PADDOCK_COUNT = 11; // P1–P11 graze in rotation; P12 only on event days

function generateDays(): DayRecord[] {
  const rand = mulberry32(20261222);
  const days: DayRecord[] = [];
  const start = new Date(Date.UTC(2026, 9, 1)); // 1 Oct 2026
  let cover = 2350; // starting average grass cover, kg DM/ha

  for (let i = 0; i < TOTAL_DAYS; i++) {
    const date = new Date(start.getTime() + i * 86_400_000);
    const month = date.getUTCMonth(); // 9 = Oct, 10 = Nov, 11 = Dec

    // Weather: warmer and drier into summer, with seeded day-to-day wobble.
    const tempBase = month === 9 ? 19 : month === 10 ? 22 : 25;
    const tempMaxC = round2(tempBase + (rand() * 6 - 3));
    const rainMm = rand() < 0.28 ? round2(2 + rand() * 16) : 0;

    // Grass growth: strong in spring, slowing into summer; rain helps a little.
    const growthBase = month === 9 ? 58 : month === 10 ? 46 : 29;
    const growthKgHaDay = round2(
      Math.max(12, growthBase + (rand() * 10 - 5) + (rainMm > 0 ? 4 : 0)),
    );

    // Grass cover: yesterday's cover + growth − what the herd ate per hectare.
    const eatenPerHa = (FARM.cows * 16) / FARM.areaHa; // 46.7 kg DM/ha/day
    if (i > 0) {
      cover = Math.min(2950, Math.max(1500, cover + growthKgHaDay - eatenPerHa));
    }
    const coverKgHa = round2(cover);

    // Bought-in feed only comes out when the grass bank gets low (late December).
    const supplementKgPerCow = coverKgHa < 2200 ? 1.5 : 0;

    // Milk: expected follows the season (high in spring, easing into summer).
    const seasonalExpected = 1.78 - 0.27 * (i / (TOTAL_DAYS - 1));
    const p12 = P12_EVENTS.get(i);

    let paddockId: string;
    let expectedPerCow: number;
    let actualPerCow: number;
    if (p12) {
      paddockId = "P12";
      expectedPerCow = p12.expected;
      actualPerCow = round2(p12.expected - p12.deficit);
    } else {
      paddockId = `P${(i % NORMAL_PADDOCK_COUNT) + 1}`;
      expectedPerCow = round2(seasonalExpected);
      // Normal days land close to expected — a little above or below.
      actualPerCow = round2(expectedPerCow + (rand() * 0.045 - 0.02));
    }

    days.push({
      date: isoDate(date),
      label: shortLabel(date),
      paddockId,
      expectedPerCow,
      actualPerCow,
      coverKgHa,
      growthKgHaDay,
      rainMm,
      tempMaxC,
      supplementKgPerCow,
    });
  }
  return days;
}

/** All 92 days, oldest first. Identical on every load. */
export const DAYS: DayRecord[] = generateDays();

/** Days grouped by calendar month, oldest month first. */
export function daysByMonth(): { name: string; days: DayRecord[] }[] {
  const groups = new Map<string, DayRecord[]>();
  for (const day of DAYS) {
    const name = monthNameOf(day.date);
    const list = groups.get(name) ?? [];
    list.push(day);
    groups.set(name, list);
  }
  return [...groups.entries()].map(([name, days]) => ({ name, days }));
}

/** The most recent day in the data — "today" for the demo. */
export const LATEST_DAY: DayRecord = DAYS[DAYS.length - 1];
