import { describe, expect, it } from "vitest";
import { askAssistant, SUGGESTED_QUESTIONS } from "./assistant";

describe("assistant answers are grounded in the data", () => {
  it("answers why milk dropped, naming P12 without claiming a cause", () => {
    const a = askAssistant("Why did my milk drop?");
    expect(a.intent).toBe("why-milk-drop");
    expect(a.text).toContain("P12");
    expect(a.text).toContain("don't know the cause");
  });

  it("answers how much money was lost with the P12 figure of $424.20 a day", () => {
    const a = askAssistant("How much money have I lost?");
    expect(a.intent).toBe("money-lost");
    expect(a.text).toContain("$424.20");
    expect(a.text).toContain("P12");
  });

  it("names the problem paddock", () => {
    const a = askAssistant("Which paddock is the problem?");
    expect(a.intent).toBe("problem-paddock");
    expect(a.text).toContain("P12");
    expect(a.text).toContain("doesn't prove");
  });

  it("answers how much feed is left with the herd demand of 5,600 kg", () => {
    const a = askAssistant("How much feed is left?");
    expect(a.intent).toBe("feed-left");
    expect(a.text).toContain("5,600");
  });

  it("answers when feed will run out in days", () => {
    const a = askAssistant("When will the feed run out?");
    expect(a.intent).toBe("feed-run-out");
    expect(a.text).toMatch(/About \d+ days/);
  });

  it("answers what to check first with the four plain checks", () => {
    const a = askAssistant("What should I check first?");
    expect(a.intent).toBe("check-first");
    for (const word of ["water flow", "grass quality", "shade", "walk"]) {
      expect(a.text).toContain(word);
    }
  });

  it("compares this month with last month", () => {
    const a = askAssistant("How is this month vs last month?");
    expect(a.intent).toBe("month-compare");
    expect(a.text).toContain("December");
    expect(a.text).toContain("November");
  });

  it("greets and offers its questions", () => {
    const a = askAssistant("Hello");
    expect(a.intent).toBe("greeting");
    expect(a.text).toContain("Why did my milk drop?");
  });

  it("falls back honestly on an unknown question and lists what it can answer", () => {
    const a = askAssistant("How do I fix a tractor gearbox?");
    expect(a.intent).toBe("fallback");
    expect(a.text).toContain("don't have that in the guides yet");
  });

  it("answers a guide question from the guides, naming the guide", () => {
    const a = askAssistant("How do I check the water trough?");
    expect(a.intent).toBe("guide");
    expect(a.text).toContain("From the guide: Trough and water checks.");
  });

  it("answers a mastitis question from the guide with vet framing", () => {
    const a = askAssistant("What are the signs of mastitis?");
    expect(a.intent).toBe("guide");
    expect(a.text).toContain("From the guide: Mastitis warning signs.");
    expect(a.text.toLowerCase()).toContain("vet");
  });

  it("answers a question about the app with the app intro, not a guide chunk", () => {
    const a = askAssistant("Bro what is this app");
    expect(a.intent).toBe("about-app");
    expect(a.text).toContain("Farm Leak Detector");
    expect(a.text).toContain("Willow Creek Farm");
    expect(a.text).toContain("sample data");
    expect(a.text).not.toContain("From the guide");
  });

  it("answers other app-meta questions with the intro too", () => {
    for (const q of ["What is this app?", "What does this app do?", "help", "What can you do?"]) {
      expect(askAssistant(q).intent, q).toBe("about-app");
    }
  });

  it("greets pure small talk without swallowing real questions", () => {
    for (const q of ["Hi", "Bro", "thanks", "Kia ora", "Good morning"]) {
      expect(askAssistant(q).intent, q).toBe("greeting");
    }
    // "hi" hiding inside other words must not trigger the greeting
    expect(askAssistant("Which paddock is the problem?").intent).toBe("problem-paddock");
    expect(askAssistant("Bro what is this app").intent).toBe("about-app");
  });

  it("falls back honestly on off-topic questions", () => {
    const a = askAssistant("How do I bake bread?");
    expect(a.intent).toBe("fallback");
    expect(a.text).toContain("don't have that in the guides yet");
  });

  it("answers a seasonal guide question from the guide, not the milk-drop numbers", () => {
    const a = askAssistant("Why do cows give more milk in spring?");
    expect(a.intent).toBe("guide");
    expect(a.text).toContain("From the guide: Seasonal calving basics.");
  });

  it("can answer every suggested question (no fallbacks)", () => {
    for (const q of SUGGESTED_QUESTIONS) {
      expect(askAssistant(q).intent, q).not.toBe("fallback");
    }
  });

  it("never claims a proven cause anywhere", () => {
    for (const q of SUGGESTED_QUESTIONS) {
      const text = askAssistant(q).text.toLowerCase();
      expect(text).not.toContain("caused by");
      expect(text).not.toContain("the cause is");
    }
  });
});
