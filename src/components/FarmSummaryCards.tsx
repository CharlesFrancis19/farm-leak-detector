import {
  formatMoney,
  formatPerCow,
  type DayRecord,
  type LeakFinding,
} from "@/lib/calculations";

/**
 * The bottom KPI row from the reference design: three big-number cards.
 * Milk today vs expected · Money lost to the leak · Days of feed left.
 */
interface Props {
  latest: DayRecord;
  leak: LeakFinding | null;
  totalLostMoney: number;
  feedDays: number;
}

export default function FarmSummaryCards({ latest, leak, totalLostMoney, feedDays }: Props) {
  return (
    <div className="kpi-row">
      <section className="kpi-card good" aria-label="Milk today">
        <a className="arrow-btn" href="#milk" aria-label="See the milk chart">
          →
        </a>
        <p className="label-caps">Milk today · {latest.label}</p>
        <p className="big">{formatPerCow(latest.actualPerCow)} kg</p>
        <p className="sub">
          per cow. Expected {formatPerCow(latest.expectedPerCow)} kg — the milk solids you get
          paid for.
        </p>
      </section>

      <section className="kpi-card danger" aria-label="Money lost to the leak">
        <a className="arrow-btn" href="#paddocks" aria-label="See the paddocks">
          →
        </a>
        <p className="label-caps">Money lost to the leak</p>
        <p className="big">{formatMoney(totalLostMoney)}</p>
        <p className="sub">
          {leak
            ? `in 3 months — nearly all of it after grazing ${leak.summary.paddockId}.`
            : "in 3 months."}
        </p>
      </section>

      <section className="kpi-card" aria-label="Days of feed left">
        <a className="arrow-btn" href="#feed" aria-label="See the feed plan">
          →
        </a>
        <p className="label-caps">Days of feed left</p>
        <p className="big">{Number.isFinite(feedDays) ? feedDays : "Plenty"}</p>
        <p className="sub">days of grass in the bank, at today&rsquo;s eating and growing rates.</p>
      </section>
    </div>
  );
}
