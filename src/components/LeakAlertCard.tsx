import { formatMoney, formatPerCow, type LeakFinding } from "@/lib/calculations";

/**
 * The centrepiece alert, in plain words: what happened, what it cost,
 * what to check. It never claims a proven cause.
 */
const CHECKS = [
  "Water flow — is the trough filling fast?",
  "Grass quality — is the grass good in there?",
  "Shade — can the cows get out of the sun?",
  "Walking distance — how far do cows walk?",
];

export default function LeakAlertCard({ leak }: { leak: LeakFinding | null }) {
  if (!leak) {
    return (
      <section className="panel" aria-label="Farm leak alert">
        <p className="label-caps">Leak check</p>
        <h2>No leak found</h2>
        <p className="plain">
          Milk has stayed close to expected on every paddock for the last three months. Nothing
          needs checking right now.
        </p>
      </section>
    );
  }
  const s = leak.summary;
  return (
    <section className="panel leak-alert" aria-label="Farm leak alert">
      <p className="label-caps" style={{ color: "#e8a99f" }}>
        Leak found · check this
      </p>
      <h2>
        Milk dropped after grazing <span className="hl">{s.paddockId}</span> — again
      </h2>
      <p>
        It happened {s.leakEvents} times in three months. On those days each cow gave{" "}
        {formatPerCow(s.avgActualPerCow)} kg instead of {formatPerCow(s.avgExpectedPerCow)} kg.
      </p>
      <p>
        That is about <strong>{formatMoney(leak.avgMoneyLostPerEvent)} lost each time</strong> —{" "}
        {formatMoney(leak.totalMoneyLost)} all up.
      </p>
      <p>
        <strong>We don&rsquo;t know the cause yet.</strong> Check these four things first in{" "}
        {s.paddockId}:
      </p>
      <div className="check-grid">
        {CHECKS.map((c, i) => (
          <div className="check-item" key={c}>
            <span className="check-num">{i + 1}</span>
            {c}
          </div>
        ))}
      </div>
    </section>
  );
}
