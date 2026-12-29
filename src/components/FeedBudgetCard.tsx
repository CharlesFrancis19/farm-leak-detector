import { FARM, LATEST_DAY } from "@/data/mockFarm";
import {
  feedDemandKg,
  feedGrowthKg,
  formatNumber,
} from "@/lib/calculations";

/**
 * Feed in the simplest possible picture: grass growing vs cows eating,
 * as two bars, plus the big "days left" number.
 */
export default function FeedBudgetCard({ feedDays }: { feedDays: number }) {
  const eating = feedDemandKg(FARM.cows);
  const growing = feedGrowthKg(LATEST_DAY.growthKgHaDay, FARM.areaHa);
  const boughtIn = LATEST_DAY.supplementKgPerCow * FARM.cows;
  const scale = Math.max(eating, growing + boughtIn);

  return (
    <section className="panel" id="feed" aria-label="Feed plan">
      <p className="label-caps">Feed · grass bank</p>
      <h2>Grass growing vs cows eating</h2>
      <p className="plain">
        Every day, the farm grows grass and the cows eat grass. When eating wins, the grass bank
        goes down. Right now, eating is winning.
      </p>

      <div className="bar-row">
        <div className="bar-label">
          <span>Grass growing each day</span>
          <span className="bar-value">{formatNumber(growing)} kg</span>
        </div>
        <div className="bar-track">
          <div className="bar-fill lime" style={{ width: `${(growing / scale) * 100}%` }} />
        </div>
      </div>

      <div className="bar-row">
        <div className="bar-label">
          <span>Cows eating each day</span>
          <span className="bar-value">{formatNumber(eating)} kg</span>
        </div>
        <div className="bar-track">
          <div className="bar-fill muted" style={{ width: `${(eating / scale) * 100}%` }} />
        </div>
      </div>

      {boughtIn > 0 && (
        <div className="bar-row">
          <div className="bar-label">
            <span>Bought-in feed each day</span>
            <span className="bar-value">{formatNumber(boughtIn)} kg</span>
          </div>
          <div className="bar-track">
            <div className="bar-fill blue" style={{ width: `${(boughtIn / scale) * 100}%` }} />
          </div>
        </div>
      )}

      <p style={{ margin: "14px 0 0" }}>
        Days of feed left:{" "}
        <span className="big-inline lime">{Number.isFinite(feedDays) ? feedDays : "Plenty"}</span>
      </p>
      <p className="plain" style={{ margin: 0 }}>
        That is how long the grass bank lasts if nothing changes. Rain would help. A long dry
        spell would make it run out faster.
      </p>
    </section>
  );
}
