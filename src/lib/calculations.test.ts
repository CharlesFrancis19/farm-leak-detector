import { describe, expect, it } from "vitest";
import {
  MILK_PRICE_PER_KGMS,
  compareMonths,
  daysOfFeedLeft,
  feedDemandKg,
  findLeak,
  milkGapKg,
  milkGapPerCow,
  moneyLost,
  monthSummary,
  paddockSummaries,
  type DayRecord,
} from "./calculations";
import { DAYS, FARM, daysByMonth } from "@/data/mockFarm";

const COWS = FARM.cows; // 350

function day(partial: Partial<DayRecord>): DayRecord {
  return {
    date: "2026-11-19",
    label: "19 Nov",
    paddockId: "P12",
    expectedPerCow: 1.6,
    actualPerCow: 1.48,
    coverKgHa: 2400,
    growthKgHaDay: 30,
    rainMm: 0,
    tempMaxC: 22,
    supplementKgPerCow: 0,
    ...partial,
  };
}

describe("the report's worked example (section 09)", () => {
  it("gap per cow is 0.12 kgMS", () => {
    expect(milkGapPerCow(day({}))).toBe(0.12);
  });

  it("herd gap is 42 kgMS for 350 cows", () => {
    expect(milkGapKg(day({}), COWS)).toBe(42);
  });

  it("money lost is exactly $424.20 at $10.10/kgMS", () => {
    expect(MILK_PRICE_PER_KGMS).toBe(10.1);
    expect(moneyLost(day({}), COWS)).toBe(424.2);
  });

  it("the mock data contains that exact day (19 Nov, P12)", () => {
    const found = DAYS.find((d) => d.date === "2026-11-19");
    expect(found).toBeDefined();
    expect(found!.paddockId).toBe("P12");
    expect(found!.expectedPerCow).toBe(1.6);
    expect(found!.actualPerCow).toBe(1.48);
    expect(moneyLost(found!, COWS)).toBe(424.2);
  });
});

describe("feed maths (section 07)", () => {
  it("demand is 5,600 kg DM/day for 350 cows at 16 kg each", () => {
    expect(feedDemandKg(350)).toBe(5600);
  });

  it("days of feed left divides the usable grass bank by the daily shortfall", () => {
    // Usable bank: (2400 − 1500) × 120 ha = 108,000 kg.
    // Shortfall: 5,600 demand − (30 × 120) growth = 2,000 kg/day → 54 days.
    expect(
      daysOfFeedLeft({
        coverKgHa: 2400,
        areaHa: 120,
        cows: 350,
        growthKgHaDay: 30,
        supplementKgPerCow: 0,
      }),
    ).toBe(54);
  });

  it("supplement slows the drain", () => {
    const without = daysOfFeedLeft({
      coverKgHa: 2400, areaHa: 120, cows: 350, growthKgHaDay: 30, supplementKgPerCow: 0,
    });
    const withFeed = daysOfFeedLeft({
      coverKgHa: 2400, areaHa: 120, cows: 350, growthKgHaDay: 30, supplementKgPerCow: 2,
    });
    expect(withFeed).toBeGreaterThan(without);
  });

  it("returns Infinity when grass growth covers demand", () => {
    expect(
      daysOfFeedLeft({
        coverKgHa: 2400, areaHa: 120, cows: 350, growthKgHaDay: 60, supplementKgPerCow: 0,
      }),
    ).toBe(Infinity);
  });
});

describe("the leak in the mock data", () => {
  it("finds P12 as the leak paddock", () => {
    const leak = findLeak(DAYS, COWS);
    expect(leak).not.toBeNull();
    expect(leak!.summary.paddockId).toBe("P12");
  });

  it("P12 averages match the report: expected 1.60, actual 1.48, gap 0.12", () => {
    const leak = findLeak(DAYS, COWS)!;
    expect(leak.summary.avgExpectedPerCow).toBe(1.6);
    expect(leak.summary.avgActualPerCow).toBe(1.48);
    expect(leak.summary.avgGapPerCow).toBe(0.12);
    expect(leak.avgMoneyLostPerEvent).toBe(424.2);
  });

  it("P12 has at least 3 leak events, spread across all three months", () => {
    const leak = findLeak(DAYS, COWS)!;
    expect(leak.eventDays.length).toBeGreaterThanOrEqual(3);
    const months = new Set(leak.eventDays.map((d) => d.date.slice(5, 7)));
    expect(months).toEqual(new Set(["10", "11", "12"]));
  });

  it("no other paddock is flagged as a leak", () => {
    const leaks = paddockSummaries(DAYS, COWS).filter((s) => s.isLeak);
    expect(leaks.map((s) => s.paddockId)).toEqual(["P12"]);
  });

  it("normal paddocks stay close to expected (honest comparison)", () => {
    for (const s of paddockSummaries(DAYS, COWS)) {
      if (s.paddockId !== "P12") expect(s.avgGapPerCow).toBeLessThan(0.03);
    }
  });
});

describe("month summaries and comparison", () => {
  it("covers October, November and December 2026", () => {
    const groups = daysByMonth();
    expect(groups.map((g) => g.name)).toEqual([
      "October 2026",
      "November 2026",
      "December 2026",
    ]);
    expect(groups.reduce((s, g) => s + g.days.length, 0)).toBe(92);
  });

  it("December lost more money than October (the leak is worsening)", () => {
    const months = daysByMonth().map((g) => monthSummary(g.name, g.days, COWS));
    expect(months[2].lostMoney).toBeGreaterThan(months[0].lostMoney);
  });

  it("compareMonths reports the change in losses and leak days", () => {
    const months = daysByMonth().map((g) => monthSummary(g.name, g.days, COWS));
    const cmp = compareMonths(months[2], months[1]);
    expect(cmp.lostMoneyChange).toBe(
      Math.round((months[2].lostMoney - months[1].lostMoney) * 100) / 100,
    );
    expect(cmp.leakEventsChange).toBe(months[2].leakEvents - months[1].leakEvents);
  });
});

describe("data sanity", () => {
  it("has 92 days from 1 Oct to 31 Dec 2026", () => {
    expect(DAYS).toHaveLength(92);
    expect(DAYS[0].date).toBe("2026-10-01");
    expect(DAYS[DAYS.length - 1].date).toBe("2026-12-31");
  });

  it("is deterministic — regenerating gives the same first day", () => {
    expect(DAYS[0].expectedPerCow).toBe(1.78);
  });
});
