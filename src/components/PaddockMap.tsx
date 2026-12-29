import { PADDOCKS } from "@/data/mockFarm";
import { formatMoney, type LeakFinding } from "@/lib/calculations";

/**
 * A stylised map of the farm, drawn in code: twelve grass blocks in a grid.
 * P12 — the problem paddock — is picked out with a cream outline and a red
 * tint, with its frosted detail card underneath. No photos, no copied maps.
 */

// Deterministic grass shades so the blocks look like different fields.
const SHADES = [
  "#22392b", "#1e3325", "#263d2d", "#1c3023",
  "#243a2c", "#203628", "#27402f", "#1f3527",
  "#253b2c", "#1d3124", "#233829", "#5a2e28",
];

export default function PaddockMap({ leak }: { leak: LeakFinding | null }) {
  return (
    <section className="panel map-panel" aria-label="Farm map">
      <div className="map-grid" role="img" aria-label="Map of the farm's twelve paddocks. P12 is highlighted as the problem paddock.">
        {PADDOCKS.map((p, i) => (
          <div
            key={p.id}
            className={`map-cell${p.id === "P12" ? " is-leak" : ""}`}
            style={{ background: SHADES[i % SHADES.length] }}
          >
            <span className="m-id">{p.id}</span>
            <span className="m-size">{p.sizeHa} ha</span>
          </div>
        ))}
      </div>
      <div className="map-legend">
        <span>
          <span className="legend-swatch" style={{ background: "#22392b" }} /> Grazing paddocks
        </span>
        <span>
          <span className="legend-swatch" style={{ background: "#5a2e28", border: "1.5px solid #f5eeda" }} />
          P12 — milk drops here
        </span>
      </div>
      {leak && (
        <div className="p12-card">
          <div className="p12-main">
            <h3>
              Paddock <span className="p12-name">P12</span> — the far paddock
              <span className="warn-badge">Milk drop</span>
            </h3>
            <p>
              Milk fell short {leak.summary.leakEvents} times after grazing here — about{" "}
              {formatMoney(leak.avgMoneyLostPerEvent)} each time. We don&rsquo;t know the cause yet.
            </p>
          </div>
          <div className="p12-money">
            {formatMoney(leak.totalMoneyLost)}
            <small>Lost in 3 months</small>
          </div>
        </div>
      )}
    </section>
  );
}
