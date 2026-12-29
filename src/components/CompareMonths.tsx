import { formatMoney, formatNumber, type MonthSummary } from "@/lib/calculations";

/**
 * Month by month: milk made, milk lost, money lost, and money from good days.
 * Plus a simple "lost vs gained" bar pair for the latest month.
 */
export default function CompareMonths({ months }: { months: MonthSummary[] }) {
  const latest = months[months.length - 1];
  const prev = months[months.length - 2];
  const barMax = Math.max(latest.lostMoney, latest.gainedMoney, 1);

  return (
    <section className="panel" id="months" aria-label="Month by month">
      <p className="label-caps">Compare · month by month</p>
      <h2>This month vs last month</h2>
      <p className="plain">
        {latest.name.split(" ")[0]} made {formatNumber(latest.actualKg)} kg of milk solids, and
        lost {formatMoney(latest.lostMoney)} to milk shortfalls. {prev.name.split(" ")[0]} lost{" "}
        {formatMoney(prev.lostMoney)}. The leak is getting worse, not better.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table className="month-table">
          <thead>
            <tr>
              <th>Month</th>
              <th>Milk made</th>
              <th>Milk lost</th>
              <th>Money lost</th>
              <th>Good-day extra</th>
              <th>Bad days</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.name}>
                <td>{m.name}</td>
                <td>{formatNumber(m.actualKg)} kg</td>
                <td>{formatNumber(m.lostKg)} kg</td>
                <td className="lost">{formatMoney(m.lostMoney)}</td>
                <td className="gained">{formatMoney(m.gainedMoney)}</td>
                <td>{m.leakEvents}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bar-row" style={{ marginTop: 18 }}>
        <div className="bar-label">
          <span>Money lost in {latest.name.split(" ")[0]}</span>
          <span className="bar-value">{formatMoney(latest.lostMoney)}</span>
        </div>
        <div className="bar-track">
          <div className="bar-fill salmon" style={{ width: `${(latest.lostMoney / barMax) * 100}%` }} />
        </div>
      </div>
      <div className="bar-row">
        <div className="bar-label">
          <span>Extra milk money on good days</span>
          <span className="bar-value">{formatMoney(latest.gainedMoney)}</span>
        </div>
        <div className="bar-track">
          <div className="bar-fill lime" style={{ width: `${(latest.gainedMoney / barMax) * 100}%` }} />
        </div>
      </div>
      <p className="plain" style={{ margin: 0 }}>
        Good days earn a little extra. Bad P12 days lose a lot more. Fixing the leak matters more
        than anything else on this page.
      </p>
    </section>
  );
}
