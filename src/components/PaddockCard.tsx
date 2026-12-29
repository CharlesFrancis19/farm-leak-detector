import { PADDOCKS } from "@/data/mockFarm";
import { formatMoney, formatPerCow, type PaddockSummary } from "@/lib/calculations";

/** One paddock row: how the milk went there, and a plain OK / problem tag. */
export default function PaddockCard({ summary }: { summary: PaddockSummary }) {
  const info = PADDOCKS.find((p) => p.id === summary.paddockId);
  return (
    <div className={`paddock-card${summary.isLeak ? " is-leak" : ""}`}>
      <div className="p-main">
        <h3>{info?.name ?? summary.paddockId}</h3>
        <p className="p-note">{info?.note}</p>
        <p className="p-nums">
          Grazed {summary.grazings} times · cows gave {formatPerCow(summary.avgActualPerCow)} kg
          per cow (expected {formatPerCow(summary.avgExpectedPerCow)} kg)
          {summary.isLeak && (
            <>
              {" "}· lost about {formatMoney(summary.totalLostMoney)} here
            </>
          )}
        </p>
      </div>
      <span className={`status-pill ${summary.isLeak ? "bad" : "ok"}`}>
        {summary.isLeak ? "Problem" : "OK"}
      </span>
    </div>
  );
}
