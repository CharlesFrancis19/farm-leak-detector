# Farm Leak Detector

A demo web app that helps a Waikato dairy farmer spot hidden milk and money
losses — in words so plain a young kid can follow them. Built from the Farm
Leak Detector project report: find the loss, put a dollar number on it, say
what to check first, and never claim a cause that isn't proven.

**The story in the demo:** over three months of sample records, milk drops
every time the herd grazes paddock **P12** — 1.60 kg expected vs 1.48 kg
actual per cow, 42 kg of milk solids a day, **$424.20 a day** at
$10.10/kgMS. The app flags P12, totals the loss (about $3,817 over the
season in the sample data), shows the feed bank running down, and answers
questions.

## What's inside

- **Dark map-first dashboard** — a paddock map drawn in code (no photos),
  P12 picked out in red with its own detail card, a farm-status rail, a blue
  water-check card, and three big-number cards: milk today, money lost to
  the leak, days of feed left.
- **One simple chart** — milk expected vs milk you got, last 14 days. Red
  bars are the P12 days.
- **Feed in two bars** — grass growing vs cows eating, plus days of feed left.
- **Month-by-month comparison** — milk made, milk lost, money lost, good-day
  extras, bad days.
- **An AI assistant that never makes numbers up.** Farm numbers come only
  from the calculation functions; how-to answers come only from 12 built-in
  farm guides, retrieved with a TF-IDF search (a TypeScript port of the
  companion Python project,
  [farm-rag-assistant](https://github.com/CharlesFrancis19/farm-rag-assistant)),
  and every guide answer names its guide. Anything else gets a plain
  "I don't have that in the guides yet."

## How the code is organised

Every screen element is its own component file; all maths lives in one
module; the sample data is generated from a fixed seed so it is identical
on every load.

```
src/
  app/          page.tsx (composition only), layout, styles
  components/   Header, TopNav, StatusRail, WaterCard, PaddockMap,
                FarmSummaryCards, LeakAlertCard, MilkChart, FeedBudgetCard,
                CompareMonths, PaddockList, PaddockCard, WeatherWeek,
                AssistantChat, DemoDataNote, Footer
  data/         mockFarm.ts (350-cow sample farm, 92 days, Oct-Dec 2026)
                knowledgeBase.ts (generated from farm-rag-assistant guides)
  lib/          calculations.ts (ALL the maths), assistant.ts (Q&A engine),
                rag.ts (guide chunking + TF-IDF retrieval)
scripts/        generate-kb.py (rebuilds knowledgeBase.ts from the guides)
```

## Run it

```bash
npm install
npm run dev     # local dev server
npm test        # 48 tests: calculations, assistant, guide retrieval
npm run build   # production build
```

Key test guarantees: the report's worked example is exact (0.12 kg/cow gap
x 350 cows x $10.10 = **$424.20**), P12 is the only paddock flagged, the
feed maths matches the report's formulas, every suggested assistant
question is answered, and guide questions retrieve the right guide.

## Honest notes

- All farm data is **sample data**, labelled as such in the app. Willow
  Creek Farm is not a real farm.
- A pattern is a clue, not proof of a cause — the app says so everywhere.
- The mastitis guide lists warning signs only and always says to call a vet.
