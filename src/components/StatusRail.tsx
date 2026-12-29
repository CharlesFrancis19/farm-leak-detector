import { FARM, LATEST_DAY } from "@/data/mockFarm";
import {
  daysOfFeedLeft,
  formatNumber,
  formatPerCow,
  milkGapPerCow,
  type LeakFinding,
} from "@/lib/calculations";

/** Left floating rail: the herd and farm status at a glance, values on the right. */
export default function StatusRail({ leak }: { leak: LeakFinding | null }) {
  const gap = milkGapPerCow(LATEST_DAY);
  const feedDays = daysOfFeedLeft({
    coverKgHa: LATEST_DAY.coverKgHa,
    areaHa: FARM.areaHa,
    cows: FARM.cows,
    growthKgHaDay: LATEST_DAY.growthKgHaDay,
    supplementKgPerCow: LATEST_DAY.supplementKgPerCow,
  });

  const rows = [
    {
      name: "Cows milking",
      sub: "whole herd",
      value: `${FARM.cows}`,
      dot: "lime",
    },
    {
      name: "Milk today",
      sub: `${LATEST_DAY.label} · grazed ${LATEST_DAY.paddockId}`,
      value: `${formatPerCow(LATEST_DAY.actualPerCow)} kg`,
      dot: gap >= 0.08 ? "salmon" : "lime",
    },
    {
      name: "Grass in the bank",
      sub: "average per hectare",
      value: `${formatNumber(LATEST_DAY.coverKgHa)} kg`,
      dot: "lime",
    },
    {
      name: "Grass growth",
      sub: "per hectare, per day",
      value: `${Math.round(LATEST_DAY.growthKgHaDay)} kg`,
      dot: "amber",
    },
    {
      name: "Feed left",
      sub: "at today's eating rate",
      value: Number.isFinite(feedDays) ? `${feedDays} days` : "Plenty",
      dot: Number.isFinite(feedDays) && feedDays < 35 ? "amber" : "lime",
    },
    {
      name: "Problem paddock",
      sub: leak ? `${leak.summary.leakEvents} bad days in 3 months` : "none found",
      value: leak ? leak.summary.paddockId : "—",
      dot: leak ? "salmon" : "lime",
    },
  ];

  return (
    <section className="panel" aria-label="Farm status">
      <p className="label-caps">Farm status · {LATEST_DAY.label}</p>
      <ul className="status-list">
        {rows.map((r) => (
          <li key={r.name}>
            <span className="s-name">
              <span className={`dot ${r.dot}`} aria-hidden="true" />
              <span>
                {r.name}
                <span className="s-sub">{r.sub}</span>
              </span>
            </span>
            <span className="s-value">{r.value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
