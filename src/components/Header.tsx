import { FARM } from "@/data/mockFarm";

/** Top brand strip: app name, farm name, and the sample-data badge. */
export default function Header() {
  return (
    <header className="site-header">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 3C12 3 5 10.2 5 15a7 7 0 0 0 14 0C19 10.2 12 3 12 3Z"
              stroke="#14231C"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path d="M9 15.5a3 3 0 0 0 3 3" stroke="#14231C" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
        <div>
          <h1>Farm Leak Detector</h1>
          <p>
            {FARM.name} · {FARM.region} · {FARM.cows} cows
          </p>
        </div>
      </div>
      <span className="demo-badge">Sample data — demo</span>
    </header>
  );
}
