/**
 * assistant.ts — the AI Farm Assistant's answer engine.
 *
 * It is a deterministic evidence engine, not a guessing machine (report
 * section 10): farm answers are computed from the farm's data by the
 * functions in calculations.ts, guide answers are quoted from the farm
 * guides by rag.ts, and questions about the app itself get a plain intro.
 * It never invents a number, never claims a proven cause, and when it
 * doesn't understand, it says so and offers the questions it can answer.
 *
 * Routing principle (the rule every answer obeys):
 *  1. Questions about HIS farm — his cows, his milk, his money, his
 *     paddocks — are answered FIRST from his numbers, in plain words.
 *     A guide passage is never the answer to a numbers question.
 *  2. The guides are only for general know-how: "how do I…", "what is…",
 *     "what are the signs of…" — questions with no link to his records.
 *  3. Farmers phrase things their own way, so every farm intent carries
 *     a wide net of synonyms and paraphrases, not just the wording of
 *     the suggested questions.
 */

import {
  FEED_KG_PER_COW_PER_DAY,
  daysOfFeedLeft,
  feedDemandKg,
  feedGrowthKg,
  findLeak,
  formatMoney,
  formatNumber,
  formatPerCow,
  milkGapKg,
  moneyLost,
  monthSummary,
  compareMonths,
  type DayRecord,
} from "./calculations";
import { DAYS, FARM, LATEST_DAY, PADDOCKS, daysByMonth } from "@/data/mockFarm";
import { guideAnswer } from "./rag";

export interface AssistantAnswer {
  intent: string;
  text: string;
}

/** Questions shown as tap-chips in the chat — the assistant can answer all of these. */
export const SUGGESTED_QUESTIONS = [
  "Why did my milk drop?",
  "How much money have I lost?",
  "Which paddock is the problem?",
  "How much feed is left?",
  "When will the feed run out?",
  "What should I check first?",
  "How is this month vs last month?",
  "How much rain did we get?",
  "How do I check the water trough?",
  "What are the signs of mastitis?",
];

const CHECK_LIST =
  "water flow at the trough, grass quality in the paddock, shade for the cows, and how far the cows have to walk. We don't know the cause yet — these are the first things to look at.";

function feedState() {
  return {
    coverKgHa: LATEST_DAY.coverKgHa,
    areaHa: FARM.areaHa,
    cows: FARM.cows,
    growthKgHaDay: LATEST_DAY.growthKgHaDay,
    supplementKgPerCow: LATEST_DAY.supplementKgPerCow,
  };
}

function totalLost() {
  return DAYS.reduce(
    (sum, d) => ({ kg: sum.kg + milkGapKg(d, FARM.cows), money: sum.money + moneyLost(d, FARM.cows) }),
    { kg: 0, money: 0 },
  );
}

function answerWhyMilkDrop(): string {
  const leak = findLeak(DAYS, FARM.cows);
  if (!leak) {
    return "Good news — I can't see a clear pattern of milk drops in the last three months. Milk has stayed close to expected on every paddock.";
  }
  const s = leak.summary;
  const dates = leak.eventDays.map((d) => d.label).join(", ");
  return (
    `Milk dropped after the herd grazed ${s.paddockId} — it happened ${s.leakEvents} times: ${dates}. ` +
    `On those days the cows made ${formatPerCow(s.avgActualPerCow)} kg of milk solids each instead of the expected ${formatPerCow(s.avgExpectedPerCow)}. ` +
    `That is the strongest pattern in your records. We don't know the cause yet. First things to check in ${s.paddockId}: ${CHECK_LIST}`
  );
}

function answerMoneyLost(): string {
  const leak = findLeak(DAYS, FARM.cows);
  const total = totalLost();
  const months = daysByMonth().map((m) => monthSummary(m.name, m.days, FARM.cows));
  const perMonth = months
    .map((m) => `${m.name.split(" ")[0]}: ${formatMoney(m.lostMoney)}`)
    .join(" · ");
  let text =
    `Over the last three months, milk below what was expected adds up to about ${formatNumber(total.kg)} kg of milk solids — roughly ${formatMoney(total.money)} at $10.10 per kg. ` +
    `By month — ${perMonth}. `;
  if (leak) {
    text +=
      `Most of it is linked to ${leak.summary.paddockId}: ${formatMoney(leak.totalMoneyLost)} across ${leak.summary.leakEvents} bad days, ` +
      `about ${formatMoney(leak.avgMoneyLostPerEvent)} each time. This is money the milk would have earned — it is an estimate, not a bill.`;
  }
  return text;
}

function answerProblemPaddock(): string {
  const leak = findLeak(DAYS, FARM.cows);
  if (!leak) return "No single paddock stands out — milk has been close to expected everywhere.";
  const s = leak.summary;
  return (
    `${s.paddockId} — the far paddock. The herd grazed it ${s.grazings} times in three months, and milk fell short every time ` +
    `(short by ${formatPerCow(s.avgGapPerCow)} kg per cow on average). Every other paddock is fine — milk there matches what was expected. ` +
    `That pattern is why ${s.paddockId} is the one to look at. It doesn't prove ${s.paddockId} caused the drop — it means it is the first place to check.`
  );
}

function answerFeedEaten(): string {
  const demand = feedDemandKg(FARM.cows);
  const growth = feedGrowthKg(LATEST_DAY.growthKgHaDay, FARM.areaHa);
  const supplement = LATEST_DAY.supplementKgPerCow * FARM.cows;
  const fromBank = demand - supplement - growth;
  let text =
    `Your ${FARM.cows} cows eat about ${formatNumber(demand)} kg of feed every day — ` +
    `${FEED_KG_PER_COW_PER_DAY} kg for each cow (dry feed — the food part of the grass and feed, with the water taken out). ` +
    `On the latest day in your records (${LATEST_DAY.label}), the grass grew about ${formatNumber(growth)} kg across the farm`;
  if (supplement > 0) {
    text += ` and you fed out ${formatNumber(supplement)} kg of bought-in feed`;
  }
  text +=
    fromBank > 0
      ? `, so the herd ate about ${formatNumber(fromBank)} kg more than came in — the grass bank went down by about that much.`
      : ` — that is more than the herd ate, so the grass bank held up fine.`;
  return text;
}

function answerFeedLeft(): string {
  const demand = feedDemandKg(FARM.cows);
  const growth = feedGrowthKg(LATEST_DAY.growthKgHaDay, FARM.areaHa);
  const bank = Math.max(0, LATEST_DAY.coverKgHa - 1500) * FARM.areaHa;
  return (
    `Your grass bank — the grass the cows can actually eat — is about ${formatNumber(bank)} kg of dry feed. ` +
    `The herd eats about ${formatNumber(demand)} kg a day, and the farm is growing about ${formatNumber(growth)} kg a day right now, ` +
    `so the bank is going down by roughly ${formatNumber(demand - growth - LATEST_DAY.supplementKgPerCow * FARM.cows)} kg a day.` +
    (LATEST_DAY.supplementKgPerCow > 0
      ? ` You are also feeding out ${LATEST_DAY.supplementKgPerCow} kg per cow of bought-in feed, which slows the drop.`
      : "")
  );
}

function answerFeedRunOut(): string {
  const days = daysOfFeedLeft(feedState());
  if (!Number.isFinite(days)) {
    return "At the current growth rate, the grass is keeping up with the herd — the feed bank is not shrinking right now. Keep an eye on it if the weather turns dry.";
  }
  return (
    `About ${days} days — roughly ${Math.floor(days / 7)} weeks — before the grass bank runs down to the level cows can't graze below, ` +
    `if growth and weather stay like today. Hot, dry weather would make it sooner; good rain would push it out. ` +
    `That is the window for deciding about bought-in feed.`
  );
}

function answerWaterCheck(q: string): string {
  // If he named a paddock ("p12 water ok or not"), talk about that one.
  const named = q.match(/\bp\s?(\d{1,2})\b/);
  const namedPaddock = named ? PADDOCKS.find((p) => p.id === `P${named[1]}`) : undefined;
  const leak = findLeak(DAYS, FARM.cows);
  const paddockId = namedPaddock?.id ?? leak?.summary.paddockId ?? LATEST_DAY.paddockId;
  return (
    `Your records don't measure trough water, so I can't give you a water number for ${paddockId} — there is no sensor and no reading. ` +
    `What I can tell you: water is one of the first things to check in ${paddockId}. ` +
    `The check is simple — watch the trough while the herd is drinking. The water level should bounce back fast once the rush eases. ` +
    `If the trough sits low for a long time, the flow is too slow for the mob: a long thin pipe, a partly blocked valve, or a ballcock set too low can all do that. ` +
    `Time the refill after the herd drinks it down — that tells you more than guessing.`
  );
}

function answerCheckFirst(): string {
  const leak = findLeak(DAYS, FARM.cows);
  if (!leak) return "Nothing is flashing red right now. A good habit: check trough water flow whenever the herd changes paddock.";
  return (
    `Start with ${leak.summary.paddockId}, because that is where the money is going missing — about ${formatMoney(leak.avgMoneyLostPerEvent)} a day each time it happens. ` +
    `Check these four things first: ${CHECK_LIST} ` +
    `Write down what you find — if milk still drops next time the herd grazes ${leak.summary.paddockId}, that record is gold.`
  );
}

function answerMonthCompare(): string {
  const months = daysByMonth().map((m) => monthSummary(m.name, m.days, FARM.cows));
  const current = months[months.length - 1];
  const previous = months[months.length - 2];
  const cmp = compareMonths(current, previous);
  const lostWord =
    cmp.lostMoneyChange > 0
      ? `${formatMoney(cmp.lostMoneyChange)} more was lost`
      : cmp.lostMoneyChange < 0
        ? `${formatMoney(Math.abs(cmp.lostMoneyChange))} less was lost`
        : "the same amount was lost";
  return (
    `${current.name.split(" ")[0]} vs ${previous.name.split(" ")[0]}: the herd made ${formatNumber(current.actualKg)} kg of milk solids this month, ` +
    `${cmp.actualKgChange >= 0 ? "up" : "down"} ${formatNumber(Math.abs(cmp.actualKgChange))} kg on last month. ` +
    `Money lost to milk shortfalls: ${formatMoney(current.lostMoney)} this month vs ${formatMoney(previous.lostMoney)} last month — ${lostWord}. ` +
    `Bad days (milk well below expected): ${current.leakEvents} this month, ${previous.leakEvents} last month.`
  );
}

function answerWeather(): string {
  const last30 = DAYS.slice(-30);
  const total = last30.reduce((s, d) => s + d.rainMm, 0);
  const wetDays = last30.filter((d) => d.rainMm > 0).length;
  const last7 = DAYS.slice(-7).reduce((s, d) => s + d.rainMm, 0);
  return (
    `In the last 30 days the farm recorded ${Math.round(total)} mm of rain across ${wetDays} wet days. ` +
    `The last 7 days brought ${Math.round(last7)} mm. Rain is a big reason grass growth speeds up or slows down. ` +
    `The latest day's top temperature was ${Math.round(LATEST_DAY.tempMaxC)}°C.`
  );
}

function answerToday(): string {
  const d = LATEST_DAY;
  const gap = milkGapKg(d, FARM.cows);
  return (
    `Latest day in your records (${d.label}): the herd grazed ${d.paddockId} and made ${formatPerCow(d.actualPerCow)} kg of milk solids per cow ` +
    `(expected ${formatPerCow(d.expectedPerCow)}). ` +
    (gap > 0
      ? `That is ${formatNumber(gap)} kg less than expected — about ${formatMoney(moneyLost(d, FARM.cows))}.`
      : "That is right on what was expected.") +
    ` The grass bank sits at ${formatNumber(d.coverKgHa)} kg per hectare, and grass is growing at ${Math.round(d.growthKgHaDay)} kg per hectare a day.`
  );
}

const FALLBACK =
  "Sorry — I don't have that in the guides yet, and it is not in your farm's numbers either. I never guess. Try one of these: " +
  SUGGESTED_QUESTIONS.map((q) => `“${q}”`).join(", ") +
  ".";

/**
 * Questions about the app itself. These are answered before anything
 * else: a farmer asking "what is this app" wants to know what the app
 * is — not a chunk of a farm guide that happens to share a word.
 */
const APP_META_PATTERNS = [
  "this app",
  "the app",
  "what is this",
  "what's this",
  "what can you do",
  "what do you do",
  "who made",
  "who built",
  "who created",
  "who are you",
  "what are you",
  "your name",
  "help",
];

const APP_INTRO =
  `This is the Farm Leak Detector — a demo app for Willow Creek Farm, a sample dairy farm with ${FARM.cows} cows. ` +
  `All the records in it are sample data, made up to show how the app works. ` +
  `Each day it checks the milk the herd made against the milk that was expected. When milk keeps coming up short after one paddock, ` +
  `it flags that paddock as a possible leak — right now that is P12 — and works out how much money was lost. ` +
  `It also keeps an eye on the grass bank: how much feed is left, and how many days before it runs out. ` +
  `You can ask me about the farm's numbers — “Why did my milk drop?”, “How much money have I lost?”, “How much feed is left?” — ` +
  `or ask me to look in the farm guides, like “How do I check the water trough?” or “What are the signs of mastitis?”.`;

function isAppMeta(q: string): boolean {
  return APP_META_PATTERNS.some((p) => q.includes(p));
}

/**
 * Greetings and small talk. The whole message must be small-talk words
 * only — matching substrings made "hi" fire inside "this" and "which",
 * which is how "Bro what is this app" once got greeted instead of
 * answered. A real question mixed in is never treated as small talk.
 */
const SMALL_TALK_WORDS = new Set([
  "hi", "hello", "hey", "kia", "ora", "gidday", "yo", "bro", "mate",
  "thanks", "thank", "you", "ok", "okay", "cool", "awesome", "great",
  "good", "morning", "afternoon", "evening", "bye", "cheers", "sweet",
]);

function isSmallTalk(q: string): boolean {
  const words = q.replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  return words.length >= 1 && words.length <= 5 && words.every((w) => SMALL_TALK_WORDS.has(w));
}

function greetingAnswer(): string {
  return (
    `Kia ora! I look at your farm's records — milk, paddocks, grass and weather — and answer in plain words. ` +
    `I can also look things up in the farm guides, like how to check a trough. ` +
    `The big thing right now: milk keeps dropping after grazing P12. Ask me one of these: ${SUGGESTED_QUESTIONS.map((q) => `“${q}”`).join(", ")}.`
  );
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/*                                                                     */
/* Matching is done on whole words and phrases, never substrings —     */
/* substring matching is what let "hi" hide inside "this" and let a    */
/* single stray word drag a guide into a numbers question.             */
/* ------------------------------------------------------------------ */

/** Lowercase, punctuation to spaces, single-spaced. "$" survives (money). */
function normalize(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^a-z0-9$\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whole-word / whole-phrase test against a normalized question. */
function hasPhrase(q: string, phrase: string): boolean {
  return ` ${q} `.includes(` ${phrase} `);
}

function anyPhrase(q: string, phrases: string[]): boolean {
  return phrases.some((p) => hasPhrase(q, p));
}

/**
 * Signals that a question is about HIS farm and HIS records — "my",
 * "did", a paddock name, a time word. A general-knowledge question
 * ("what is a grass bank?") has none of these; "how much did my cows
 * eat" is full of them.
 */
const FARM_SIGNAL_WORDS = ["my", "did", "we", "our"];
const FARM_SIGNAL_PHRASES = [
  "today", "yesterday", "this week", "this month", "last month",
  "the herd", "the farm", "on the farm",
];

function hasFarmSignal(q: string): boolean {
  if (anyPhrase(q, FARM_SIGNAL_WORDS) || anyPhrase(q, FARM_SIGNAL_PHRASES)) return true;
  return /\bp\s?\d{1,2}\b/.test(q); // a paddock name, e.g. "p12"
}

/**
 * Phrasings that mark a general know-how question. Combined with "no
 * farm signal", these try the guides before the farm numbers.
 */
const GENERAL_PHRASES = [
  "what is", "what are", "what does", "what s", "how do i", "how to",
  "tell me about", "explain", "signs of", "why do cows", "why does",
  "meaning of",
];

interface DataIntent {
  intent: string;
  /** Synonym groups: the intent scores one point per group it matches. */
  groups: string[][];
  /** Full phrases that make the intent a strong match on their own. */
  phrases?: string[];
  /** Groups that must match before this intent may answer. */
  minGroups: number;
  answer: (q: string) => string;
}

/**
 * Farm-data intents, in tie-break order (most specific first). Each one
 * carries the many ways a farmer might actually ask — eat/ate/intake,
 * losing/cost me, finish/run out — because nobody phrases a question
 * exactly like the suggestion chips.
 */
const DATA_INTENTS: DataIntent[] = [
  {
    intent: "feed-run-out",
    groups: [
      ["run out", "runs out", "running out", "runout", "finish", "finishes", "finished",
       "last", "how long", "how many days", "days left", "days of feed", "until", "gone", "empty"],
      ["feed", "grass", "bank", "cover"],
    ],
    minGroups: 2,
    answer: () => answerFeedRunOut(),
  },
  {
    intent: "feed-eaten",
    groups: [
      ["eat", "ate", "eaten", "eating", "eats", "consume", "consumed", "consuming",
       "intake", "need", "needs", "needed", "require", "requires"],
      ["cow", "cows", "herd", "feed", "food", "grass"],
    ],
    phrases: ["feed intake"],
    minGroups: 2,
    answer: () => answerFeedEaten(),
  },
  {
    intent: "money-lost",
    groups: [
      ["money", "$", "dollar", "dollars", "cost", "costs", "costing", "pay", "paid",
       "earn", "earns", "worth", "price", "bucks"],
      ["lost", "lose", "losing", "loss", "losses", "missing", "gone", "down",
       "short", "leak", "leaks", "leaking"],
    ],
    phrases: ["cost me", "losing money"],
    minGroups: 2,
    answer: () => answerMoneyLost(),
  },
  {
    intent: "why-milk-drop",
    groups: [
      ["milk"],
      ["drop", "dropped", "dropping", "down", "less", "low", "lower", "fell", "fall",
       "falling", "short", "lost", "not giving", "giving less", "gone down", "under"],
    ],
    phrases: ["less milk", "low milk", "milk down", "milk drop", "not giving milk"],
    minGroups: 2,
    answer: () => answerWhyMilkDrop(),
  },
  {
    intent: "problem-paddock",
    groups: [
      ["paddock", "paddocks", "field", "fields", "block", "blocks"],
      ["problem", "bad", "worst", "trouble", "wrong", "issue", "issues",
       "leak", "leaking", "suspect"],
    ],
    minGroups: 2,
    answer: () => answerProblemPaddock(),
  },
  {
    intent: "feed-left",
    groups: [
      ["left", "remaining", "remains", "have", "got", "bank", "cover", "how much",
       "stored", "store", "supply", "sitting"],
      ["feed", "grass"],
    ],
    minGroups: 2,
    answer: () => answerFeedLeft(),
  },
  {
    intent: "water-check",
    groups: [
      ["water", "trough", "troughs", "drink", "drinking", "tank", "flow"],
      ["ok", "okay", "fine", "good", "enough", "check", "problem", "right",
       "or not", "working", "slow"],
    ],
    minGroups: 2,
    answer: (q) => answerWaterCheck(q),
  },
  {
    intent: "check-first",
    groups: [
      ["check", "look", "start", "inspect", "do"],
      ["first", "next", "should", "advice", "start"],
    ],
    phrases: [
      "what should i do", "what do i do", "where do i start", "where should i start",
      "what should i check", "what do i check", "check first", "what next", "look at first",
    ],
    minGroups: 2,
    answer: () => answerCheckFirst(),
  },
  {
    intent: "month-compare",
    groups: [
      ["month", "monthly", "december", "november", "october", "this month", "last month"],
      ["vs", "versus", "compare", "compared", "comparing", "better", "worse",
       "than", "different", "difference"],
    ],
    minGroups: 2,
    answer: () => answerMonthCompare(),
  },
  {
    intent: "weather",
    groups: [
      ["rain", "rained", "raining", "rainfall", "wet", "shower", "showers", "mm"],
      ["weather", "hot", "cold", "temperature", "temp", "dry", "sunny", "warm",
       "humid", "wind", "forecast", "heat"],
    ],
    minGroups: 1,
    answer: () => answerWeather(),
  },
  {
    intent: "today",
    groups: [["today", "latest", "yesterday", "this morning", "now", "last day"]],
    minGroups: 1,
    answer: () => answerToday(),
  },
];

function scoreIntent(q: string, intent: DataIntent): number {
  const groupsMatched = intent.groups.filter((group) => anyPhrase(q, group)).length;
  if (groupsMatched === 0) return 0;
  return groupsMatched + (intent.phrases && anyPhrase(q, intent.phrases) ? 2 : 0);
}

/**
 * The best farm-data answer for a question, or null. With `weak` set,
 * any intent that matched at all counts (used only when the question
 * also carries a his-farm signal — see askAssistant).
 */
function bestDataIntent(q: string, weak = false): DataIntent | null {
  let best: DataIntent | null = null;
  let bestScore = 0;
  for (const intent of DATA_INTENTS) {
    const score = scoreIntent(q, intent);
    const eligible = weak ? score >= 1 : score >= intent.minGroups;
    if (eligible && score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }
  return best;
}

const TREATMENT_WORDS = ["treat", "treatment", "cure", "medicine", "drug", "drugs", "antibiotic", "antibiotics"];

/**
 * Answer a farmer's question. Deterministic: the same question always
 * gets the same answer, and every number in it is computed, never made
 * up. Order:
 *  1. Questions about the app itself get the app intro.
 *  2. Pure greetings get a friendly reply.
 *  3. Mastitis always goes to the signs-only guide — and a treatment
 *     question gets the vet framing up front, never treatment advice.
 *  4. General know-how phrasing with no link to his farm tries the
 *     guides ("what is a grass bank?").
 *  5. His-farm questions are answered from his numbers — this is the
 *     step "How much did my cows eat" used to miss, falling through to
 *     a guide passage about feed maths instead of the 5,600 kg answer.
 *  6. Any remaining guide match, then a weak farm match backed by a
 *     his-farm signal, then the honest fallback.
 */
export function askAssistant(question: string): AssistantAnswer {
  const raw = question.toLowerCase().trim();
  if (!raw) return { intent: "fallback", text: FALLBACK };
  const q = normalize(question);

  if (isAppMeta(raw)) return { intent: "about-app", text: APP_INTRO };
  if (isSmallTalk(raw)) return { intent: "greeting", text: greetingAnswer() };

  if (hasPhrase(q, "mastitis")) {
    const guide = guideAnswer(question);
    if (guide) {
      const wantsTreatment = anyPhrase(q, TREATMENT_WORDS);
      return {
        intent: "guide",
        text: wantsTreatment
          ? `Treatment is a job for your vet — the guides don't cover it, and the wrong treatment can keep bad milk going into the vat. Here are the warning signs to watch for. ${guide.text}`
          : guide.text,
      };
    }
  }

  const farmSignal = hasFarmSignal(q);
  const general = anyPhrase(q, GENERAL_PHRASES);
  if (general && !farmSignal) {
    const guide = guideAnswer(question);
    if (guide) return { intent: "guide", text: guide.text };
  }

  const data = bestDataIntent(q);
  if (data) return { intent: data.intent, text: data.answer(q) };

  const guide = guideAnswer(question);
  if (guide) return { intent: "guide", text: guide.text };

  const weak = bestDataIntent(q, true);
  if (weak && farmSignal) return { intent: weak.intent, text: weak.answer(q) };

  return { intent: "fallback", text: FALLBACK };
}

/** The opening message when the chat first loads. */
export function assistantGreeting(): string {
  return greetingAnswer();
}

export type { DayRecord };
