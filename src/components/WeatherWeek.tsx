import type { DayRecord } from "@/lib/calculations";

/** The last 7 days of weather, in big simple numbers. */
export default function WeatherWeek({ days }: { days: DayRecord[] }) {
  const totalRain = days.reduce((s, d) => s + d.rainMm, 0);
  return (
    <section className="panel" aria-label="Weather this week">
      <p className="label-caps">Weather · last 7 days</p>
      <h2>Sun and rain this week</h2>
      <p className="plain">
        Hot days slow the cows down. Rain grows grass. This week brought {Math.round(totalRain)}{" "}
        mm of rain in total.
      </p>
      <div className="weather-grid">
        {days.map((d) => (
          <div className="weather-day" key={d.date}>
            <div className="w-label">{d.label}</div>
            <div className="w-temp">{Math.round(d.tempMaxC)}°</div>
            <div className="w-rain">{d.rainMm > 0 ? `${Math.round(d.rainMm)} mm rain` : "no rain"}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
