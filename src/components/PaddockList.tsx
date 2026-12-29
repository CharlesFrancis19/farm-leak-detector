import type { PaddockSummary } from "@/lib/calculations";
import PaddockCard from "./PaddockCard";

/** All paddocks, worst first, so the problem is always at the top. */
export default function PaddockList({ summaries }: { summaries: PaddockSummary[] }) {
  return (
    <section className="panel" id="paddocks" aria-label="Paddocks">
      <p className="label-caps">Paddocks · 3 months</p>
      <h2>How each paddock went</h2>
      <p className="plain">
        One line per paddock. If milk was close to expected, the paddock is fine. P12 is not fine.
      </p>
      <div className="paddock-list">
        {summaries.map((s) => (
          <PaddockCard key={s.paddockId} summary={s} />
        ))}
      </div>
    </section>
  );
}
