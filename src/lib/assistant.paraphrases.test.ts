/**
 * assistant.paraphrases.test.ts — the paraphrase battery.
 *
 * Farmers don't phrase questions like the suggestion chips. This file
 * holds the natural, messy ways the same questions actually get asked —
 * including both questions Charles caught answering wrong:
 *   "Bro what is this app"      -> must get the app intro, not a guide
 *   "How much did my cows eat"  -> must get his number (5,600 kg a day),
 *                                  not a guide passage about feed maths
 *
 * The rule under test: his-farm questions are answered from his numbers;
 * guides are only for general know-how; nothing routes to a random
 * guide on a stray shared word.
 */
import { describe, expect, it } from "vitest";
import { askAssistant } from "./assistant";

describe("paraphrase battery — feed eaten (his numbers, never the guide)", () => {
  it("answers the exact repro with the herd's real daily feed number", () => {
    const a = askAssistant("How much did my cows eat");
    expect(a.intent).toBe("feed-eaten");
    expect(a.text).toContain("5,600");
    expect(a.text).toContain("16 kg for each cow");
    expect(a.text).not.toContain("From the guide");
  });

  it("answers feed-need paraphrases from the data", () => {
    for (const q of [
      "how much feed do the cows need each day",
      "what did the herd eat yesterday",
      "how much grass are the cows eating",
      "feed intake of my herd",
      "how much food do my cows eat in a day",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("feed-eaten");
      expect(a.text, q).toContain("5,600");
      expect(a.text, q).not.toContain("From the guide");
    }
  });
});

describe("paraphrase battery — money lost", () => {
  it("answers garbled and plain money paraphrases", () => {
    for (const q of [
      "how much money m I losing bro",
      "am I losing money",
      "what have I lost in dollars",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("money-lost");
      expect(a.text, q).toContain("$");
    }
  });

  it("answers 'cost me' phrasing with the P12 daily figure", () => {
    const a = askAssistant("how much has this leak cost me");
    expect(a.intent).toBe("money-lost");
    expect(a.text).toContain("$424.20");
  });
});

describe("paraphrase battery — milk drop", () => {
  it("answers telegraphic milk-drop paraphrases, naming P12", () => {
    for (const q of [
      "cows not giving milk why",
      "why is the milk low",
      "milk is down today whats wrong",
      "less milk than usual, why",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("why-milk-drop");
      expect(a.text, q).toContain("P12");
    }
  });
});

describe("paraphrase battery — problem paddock", () => {
  it("names P12 for plain paddock paraphrases", () => {
    for (const q of [
      "which paddock is bad",
      "worst paddock on the farm",
      "any problem paddock I should look at",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("problem-paddock");
      expect(a.text, q).toContain("P12");
    }
  });
});

describe("paraphrase battery — feed left and run out", () => {
  it("answers feed-left paraphrases from the grass bank numbers", () => {
    for (const q of [
      "how much feed have I got left",
      "how much grass is in the bank",
      "grass bank looking ok?",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("feed-left");
      expect(a.text, q).toContain("grass bank");
    }
  });

  it("answers run-out paraphrases in days", () => {
    for (const q of [
      "grass finish when",
      "when does the grass run out",
      "how long will the feed last",
      "how many days of feed left",
    ]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("feed-run-out");
      expect(a.text, q).toMatch(/\d+ days/);
    }
  });
});

describe("paraphrase battery — water", () => {
  it("answers his-farm water questions honestly: no sensor, here is the check", () => {
    for (const q of ["p12 water ok or not", "is the trough water ok"]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("water-check");
      expect(a.text, q).toContain("trough");
      expect(a.text, q).toContain("don't measure");
    }
  });

  it("talks about the paddock he named", () => {
    const a = askAssistant("p12 water ok or not");
    expect(a.text).toContain("P12");
  });
});

describe("paraphrase battery — months and weather", () => {
  it("compares months for plain paraphrases", () => {
    for (const q of ["is this month better or worse", "december vs november"]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("month-compare");
      expect(a.text, q).toContain("December");
    }
  });

  it("answers weather paraphrases from the records", () => {
    const rain = askAssistant("how much rain did we get");
    expect(rain.intent).toBe("weather");
    expect(rain.text).toContain("mm of rain");

    const hot = askAssistant("was it hot today");
    expect(hot.intent).toBe("weather");
    expect(hot.text).toContain("temperature");
  });

  it("answers a plain today question with the latest day", () => {
    const a = askAssistant("how did the farm go today");
    expect(a.intent).toBe("today");
    expect(a.text).toContain("Latest day in your records");
  });
});

describe("paraphrase battery — check first", () => {
  it("answers action paraphrases with the P12 check list", () => {
    for (const q of ["what should I look at first", "where do I start with this leak"]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("check-first");
      expect(a.text, q).toContain("P12");
    }
  });
});

describe("paraphrase battery — guides stay in their lane", () => {
  it("routes a mastitis treatment question to the signs-only guide with vet framing", () => {
    const a = askAssistant("tell me about mastitis treatment");
    expect(a.intent).toBe("guide");
    expect(a.text).toContain("Mastitis warning signs");
    expect(a.text.toLowerCase()).toContain("vet");
    expect(a.text.toLowerCase()).not.toContain("give her");
    expect(a.text.toLowerCase()).not.toContain("dose");
  });

  it("answers general 'what is' questions from the guides, not his numbers", () => {
    const heat = askAssistant("what is heat stress");
    expect(heat.intent).toBe("guide");
    expect(heat.text).toContain("From the guide: Heat stress in cows.");

    const bank = askAssistant("what is a grass bank");
    expect(bank.intent).toBe("guide");
    expect(bank.text.toLowerCase()).toContain("grass bank");

    const supp = askAssistant("tell me about supplementary feed");
    expect(supp.intent).toBe("guide");
    expect(supp.text).toContain("From the guide");
  });
});

describe("paraphrase battery — meta and fallback", () => {
  it("answers the first exact repro with the app intro", () => {
    const a = askAssistant("Bro what is this app");
    expect(a.intent).toBe("about-app");
    expect(a.text).toContain("Farm Leak Detector");
    expect(a.text).not.toContain("From the guide");
  });

  it("answers a bare 'what is this' with the app intro too", () => {
    expect(askAssistant("what is this").intent).toBe("about-app");
  });

  it("falls back honestly on things it cannot know", () => {
    for (const q of ["how do I bake bread", "tell me about tractors"]) {
      const a = askAssistant(q);
      expect(a.intent, q).toBe("fallback");
      expect(a.text, q).toContain("don't have that in the guides yet");
    }
  });
});
