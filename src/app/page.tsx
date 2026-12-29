import Header from "@/components/Header";
import TopNav from "@/components/TopNav";
import StatusRail from "@/components/StatusRail";
import WaterCard from "@/components/WaterCard";
import PaddockMap from "@/components/PaddockMap";
import FarmSummaryCards from "@/components/FarmSummaryCards";
import LeakAlertCard from "@/components/LeakAlertCard";
import MilkChart from "@/components/MilkChart";
import FeedBudgetCard from "@/components/FeedBudgetCard";
import CompareMonths from "@/components/CompareMonths";
import PaddockList from "@/components/PaddockList";
import WeatherWeek from "@/components/WeatherWeek";
import AssistantChat from "@/components/AssistantChat";
import DemoDataNote from "@/components/DemoDataNote";
import Footer from "@/components/Footer";
import { DAYS, FARM, LATEST_DAY, daysByMonth } from "@/data/mockFarm";
import {
  daysOfFeedLeft,
  findLeak,
  moneyLost,
  monthSummary,
  paddockSummaries,
} from "@/lib/calculations";

/**
 * The whole page is composed here — this file only puts components together.
 * Every number is worked out in src/lib/calculations.ts from the sample data.
 */
export default function Home() {
  const leak = findLeak(DAYS, FARM.cows);
  const totalLostMoney = DAYS.reduce((s, d) => s + moneyLost(d, FARM.cows), 0);
  const feedDays = daysOfFeedLeft({
    coverKgHa: LATEST_DAY.coverKgHa,
    areaHa: FARM.areaHa,
    cows: FARM.cows,
    growthKgHaDay: LATEST_DAY.growthKgHaDay,
    supplementKgPerCow: LATEST_DAY.supplementKgPerCow,
  });
  const months = daysByMonth().map((g) => monthSummary(g.name, g.days, FARM.cows));
  const summaries = paddockSummaries(DAYS, FARM.cows);

  return (
    <main className="page">
      <Header />
      <TopNav />

      <div className="hero" id="overview">
        <div className="rail">
          <StatusRail leak={leak} />
          <WaterCard />
        </div>
        <PaddockMap leak={leak} />
      </div>

      <FarmSummaryCards
        latest={LATEST_DAY}
        leak={leak}
        totalLostMoney={totalLostMoney}
        feedDays={feedDays}
      />

      <LeakAlertCard leak={leak} />
      <MilkChart days={DAYS.slice(-14)} />
      <FeedBudgetCard feedDays={feedDays} />
      <CompareMonths months={months} />
      <PaddockList summaries={summaries} />
      <WeatherWeek days={DAYS.slice(-7)} />
      <AssistantChat />
      <DemoDataNote />
      <Footer />
    </main>
  );
}
