import { describe, expect, it } from "vitest";
import { chunkText, guideAnswer, retrieveGuides } from "./rag";
import { GUIDES } from "@/data/knowledgeBase";

describe("knowledge base", () => {
  it("has the same 12 guides as the Python RAG repo", () => {
    expect(GUIDES).toHaveLength(12);
    expect(GUIDES.map((g) => g.file)).toContain("04-trough-and-water-checks.md");
    expect(GUIDES.map((g) => g.file)).toContain("09-mastitis-warning-signs.md");
  });

  it("chunks guides into searchable pieces", () => {
    const chunks = chunkText(GUIDES[0].text);
    expect(chunks.length).toBeGreaterThanOrEqual(1);
    expect(chunks.every((c) => c.length <= 700 + 120)).toBe(true);
  });
});

describe("guide retrieval (same questions as the Python eval)", () => {
  const cases: [string, string][] = [
    ["What is grass cover?", "01-pasture-cover-and-grazing.md"],
    ["How much feed do 350 cows eat in a day?", "02-feed-budget-plain-numbers.md"],
    ["Why does milk drop after grazing one paddock?", "03-why-milk-drops-after-grazing.md"],
    ["How do I check the water trough flow?", "04-trough-and-water-checks.md"],
    ["What is heat stress in cows?", "05-heat-stress-in-cows.md"],
    ["What does kgMS mean?", "06-reading-the-milk-gap.md"],
    ["When should I use supplementary feed?", "07-supplementary-feed.md"],
    ["How does rain change grass growth?", "08-soil-moisture-and-rain.md"],
    ["What are the warning signs of mastitis?", "09-mastitis-warning-signs.md"],
    ["Does walking a long way affect milk?", "10-fences-races-and-walkways.md"],
    ["Why do cows give more milk in spring?", "11-seasonal-calving-basics.md"],
    ["Why should I write down what I check on the farm?", "12-keeping-good-records.md"],
  ];

  it.each(cases)("%s -> %s in top 4", (question, expected) => {
    const found = retrieveGuides(question, 4).map((h) => h.chunk.file);
    expect(found).toContain(expected);
  });
});

describe("guide answers", () => {
  it("answers a water question from the water guide, and names it", () => {
    const a = guideAnswer("How do I check the water trough flow?");
    expect(a).not.toBeNull();
    expect(a!.file).toBe("04-trough-and-water-checks.md");
    expect(a!.text).toContain("From the guide: Trough and water checks.");
  });

  it("mastitis answers carry the see-a-vet framing", () => {
    const a = guideAnswer("What are the warning signs of mastitis?");
    expect(a).not.toBeNull();
    expect(a!.file).toBe("09-mastitis-warning-signs.md");
    expect(a!.text.toLowerCase()).toContain("vet");
  });

  it("returns null for a question the guides do not cover", () => {
    expect(guideAnswer("How do I fix a tractor gearbox?")).toBeNull();
  });

  it("returns null for app-meta and small-talk questions (no stray-word matches)", () => {
    // Regression: "Bro what is this app" once matched the seasonal guide at
    // 0.237 on the single shared word "this" and dumped a chunk fragment.
    for (const q of ["Bro what is this app", "What is this app?", "what does this app do", "help", "Hi", "thanks"]) {
      expect(guideAnswer(q), q).toBeNull();
    }
  });

  it("returns null for off-topic questions", () => {
    expect(guideAnswer("How do I bake bread?")).toBeNull();
  });

  it("composes answers from complete sentences only — never a mid-sentence fragment", () => {
    const questions = [
      "How do I check the water trough flow?",
      "What are the warning signs of mastitis?",
      "What is grass cover?",
      "What is heat stress in cows?",
      "Why do cows give more milk in spring?",
    ];
    for (const q of questions) {
      const a = guideAnswer(q);
      expect(a, q).not.toBeNull();
      const body = a!.text.replace(/^From the guide: [^.]+\.\s*/, "");
      expect(body.length, q).toBeGreaterThan(0);
      // every sentence starts at a sentence boundary and ends at a full stop
      for (const s of body.split(/(?<=[.!?])\s+/)) {
        expect(s, `${q} -> ${s}`).toMatch(/^[A-Z0-9]/);
        expect(s, `${q} -> ${s}`).toMatch(/[.!?]$/);
      }
    }
  });
});
