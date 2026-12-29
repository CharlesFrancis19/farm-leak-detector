/**
 * assistant.ts — the AI Farm Assistant's answer engine.
 *
 * It is a deterministic evidence engine, not a guessing machine (report
 * section 10): farm answers are computed from the farm's data by the
 * functions in calculations.ts, guide answers are quoted from the farm
 * guides by rag.ts, and questions about the app itself get a plain intro.
 * It never invents a number, never claims a proven cause, and when it
 * doesn't understand, it says so and offers the questions it can answer.
 */

import {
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
import { DAYS, FARM, LATEST_DAY, daysByMonth } from "@/data/mockFarm";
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

function answerRain(): string {
  const last30 = DAYS.slice(-30);
  const total = last30.reduce((s, d) => s + d.rainMm, 0);
  const wetDays = last30.filter((d) => d.rainMm > 0).length;
  const last7 = DAYS.slice(-7).reduce((s, d) => s + d.rainMm, 0);
  return (
    `In the last 30 days the farm recorded ${Math.round(total)} mm of rain across ${wetDays} wet days. ` +
    `The last 7 days brought ${Math.round(last7)} mm. Rain is a big reason grass growth speeds up or slows down.`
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

/** Questions that ask "how do I / what is" are guide questions first. */
const GUIDE_TRIGGERS = ["how do i", "how to", "what is", "what are", "tell me about", "signs of"];

interface Intent {
  intent: string;
  patterns: string[];
  answer: () => string;
}

const INTENTS: Intent[] = [
  {
    intent: "why-milk-drop",
    patterns: ["why", "drop", "dropped", "less milk", "milk down", "fell", "lower"],
    answer: answerWhyMilkDrop,
  },
  {
    intent: "money-lost",
    patterns: ["money", "lost", "lose", "loss", "$", "cost", "dollar"],
    answer: answerMoneyLost,
  },
  {
    intent: "problem-paddock",
    patterns: ["which paddock", "paddock", "problem", "bad paddock", "where"],
    answer: answerProblemPaddock,
  },
  {
    intent: "feed-run-out",
    patterns: ["run out", "runs out", "when will", "how long", "last"],
    answer: answerFeedRunOut,
  },
  {
    intent: "feed-left",
    patterns: ["feed", "grass", "cover", "left"],
    answer: answerFeedLeft,
  },
  {
    intent: "check-first",
    patterns: ["check", "first", "should i do", "what do", "advice", "next"],
    answer: answerCheckFirst,
  },
  {
    intent: "month-compare",
    patterns: ["month", "compare", "vs", "versus", "last month", "better", "worse"],
    answer: answerMonthCompare,
  },
  {
    intent: "rain",
    patterns: ["rain", "weather", "wet", "dry", "hot", "temperature"],
    answer: answerRain,
  },
  {
    intent: "today",
    patterns: ["today", "latest", "yesterday", "now"],
    answer: answerToday,
  },
];

/**
 * Answer a farmer's question. Deterministic: the same question always gets
 * the same answer, and every number in it is computed, never made up.
 *
 * Order matters:
 *  1. Questions about the app itself ("what is this app", "help") get the
 *     app intro — never a guide chunk that shares a stray word.
 *  2. Pure greetings/small talk get a friendly reply.
 *  3. "How do I / what is…" questions try the guides first — but the
 *     guides only answer when the match is genuinely strong (see rag.ts).
 *  4. Farm-data intents, scored by key words. A strong match (2+ words)
 *     wins outright; a weak one (1 word) must first beat a confident
 *     guide answer, so "Why do cows give more milk in spring?" reaches
 *     the seasonal guide instead of the milk-drop numbers.
 *  5. Anything left gets the honest fallback.
 */
export function askAssistant(question: string): AssistantAnswer {
  const q = question.toLowerCase().trim();
  if (!q) return { intent: "fallback", text: FALLBACK };

  if (isAppMeta(q)) return { intent: "about-app", text: APP_INTRO };
  if (isSmallTalk(q)) return { intent: "greeting", text: greetingAnswer() };

  // Guide questions first: "How do I check the trough?" is a guide lookup,
  // answered word-for-word from the guides with the guide named.
  if (GUIDE_TRIGGERS.some((t) => q.includes(t))) {
    const guide = guideAnswer(question);
    if (guide) return { intent: "guide", text: guide.text };
  }

  // Score intents by how many of their key words appear; most specific wins.
  let best: Intent | null = null;
  let bestScore = 0;
  for (const intent of INTENTS) {
    const score = intent.patterns.filter((p) => q.includes(p)).length;
    if (score > bestScore) {
      bestScore = score;
      best = intent;
    }
  }
  if (best && bestScore >= 2) return { intent: best.intent, text: best.answer() };

  // No strong farm-numbers answer — try the guides before giving up.
  const guide = guideAnswer(question);
  if (guide) return { intent: "guide", text: guide.text };
  if (best) return { intent: best.intent, text: best.answer() };
  return { intent: "fallback", text: FALLBACK };
}

/** The opening message when the chat first loads. */
export function assistantGreeting(): string {
  return greetingAnswer();
}

export type { DayRecord };
