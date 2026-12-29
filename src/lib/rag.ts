/**
 * rag.ts — the farm guides search engine (a TypeScript port of the
 * farm-rag-assistant Python RAG, github.com/CharlesFrancis19/farm-rag-assistant).
 *
 * Same approach, same guides, same answers:
 *   guides -> chunks (~700 chars, overlapping) -> TF-IDF vectors
 *   -> cosine search -> top chunks -> best sentences, with the guide named.
 *
 * It never invents text: every sentence in a guide answer is copied from a
 * guide, and the answer says which guide it came from. If nothing matches
 * well enough, it returns null and the assistant says so plainly.
 */

import { GUIDES } from "@/data/knowledgeBase";

export interface GuideChunk {
  file: string;
  title: string;
  index: number;
  text: string;
}

export interface GuideHit {
  chunk: GuideChunk;
  score: number;
}

export interface GuideAnswer {
  text: string;
  file: string;
  title: string;
  score: number;
}

/* ---------------- tokenising ---------------- */

/**
 * Function words carry no topic signal; dropping them keeps short,
 * plain-spoken questions ("How do I check the trough?") matched on the
 * words that matter (check, trough) instead of on "how" and "do".
 * Starts from the Python assistant's embeddings.tokenize list and adds
 * the demonstratives (this/that/these/those/there/here): leaving "this"
 * in let a question like "what is this app" match guides on that one
 * junk word alone, because it was the only token left in the query.
 */
const STOPWORDS = new Set(
  (
    "a an the is are was were do does did how what when where why which who " +
    "i you he she it we they me him her us them my your his its our their " +
    "to of in on for with at by from and or but if then so can could should " +
    "would will shall may might be been being have has had not no about " +
    "into over under after before out up down much many more most " +
    "this that these those there here"
  ).split(" "),
);

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((t) => !STOPWORDS.has(t));
}

/* ---------------- chunking (mirrors app/chunking.py) ---------------- */

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function chunkText(text: string, maxChars = 700, overlapChars = 120): string[] {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: string[] = [];
  for (const para of paragraphs) {
    if (para.startsWith("#") || para.length <= maxChars) units.push(para);
    else units.push(...splitSentences(para));
  }

  const chunks: string[] = [];
  let current = "";
  for (const unit of units) {
    const candidate = current ? `${current}\n\n${unit}` : unit;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      chunks.push(current);
      const tail = overlapChars > 0 ? current.slice(-overlapChars) : "";
      current = tail ? `${tail}\n\n${unit}` : unit;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/* ---------------- TF-IDF index (mirrors app/embeddings.py) ---------------- */

interface Index {
  chunks: GuideChunk[];
  vocab: Map<string, number>;
  idf: number[];
  vectors: number[][];
}

function buildIndex(): Index {
  const chunks: GuideChunk[] = [];
  for (const doc of GUIDES) {
    chunkText(doc.text).forEach((text, i) => {
      chunks.push({ file: doc.file, title: doc.title, index: i, text });
    });
  }

  const df = new Map<string, number>();
  for (const chunk of chunks) {
    for (const tok of new Set(tokenize(chunk.text))) {
      df.set(tok, (df.get(tok) ?? 0) + 1);
    }
  }
  const vocab = new Map<string, number>();
  [...df.keys()].sort().forEach((tok, i) => vocab.set(tok, i));
  const n = Math.max(chunks.length, 1);
  const idf = [...vocab.keys()].map(
    (tok) => Math.log((1 + n) / (1 + (df.get(tok) ?? 0))) + 1,
  );

  const embed = (text: string): number[] => {
    const vec = new Array(vocab.size).fill(0);
    const counts = new Map<string, number>();
    for (const tok of tokenize(text)) {
      if (vocab.has(tok)) counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
    for (const [tok, count] of counts) {
      const i = vocab.get(tok)!;
      vec[i] = (1 + Math.log(count)) * idf[i];
    }
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
    return vec.map((v) => v / norm);
  };

  return { chunks, vocab, idf, vectors: chunks.map((c) => embed(c.text)) };
}

let cachedIndex: Index | null = null;
function index(): Index {
  if (!cachedIndex) cachedIndex = buildIndex();
  return cachedIndex;
}

function embedQuery(idx: Index, text: string): number[] {
  const vec = new Array(idx.vocab.size).fill(0);
  const counts = new Map<string, number>();
  for (const tok of tokenize(text)) {
    if (idx.vocab.has(tok)) counts.set(tok, (counts.get(tok) ?? 0) + 1);
  }
  for (const [tok, count] of counts) {
    const i = idx.vocab.get(tok)!;
    vec[i] = (1 + Math.log(count)) * idx.idf[i];
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

/* ---------------- retrieval ---------------- */

export function retrieveGuides(question: string, k = 4): GuideHit[] {
  const idx = index();
  const q = embedQuery(idx, question);
  return idx.chunks
    .map((chunk, i) => ({
      chunk,
      score: idx.vectors[i].reduce((s, v, j) => s + v * q[j], 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

/* ---------------- extractive answer (mirrors app/rag.py) ---------------- */

function sentencesOf(text: string): string[] {
  const clean = text.replace(/^#.*$/gm, "");
  return clean
    .replace(/\n/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 25);
}

/** Below this cosine score, the guides probably don't cover the question. */
export const GUIDE_MIN_SCORE = 0.19;

/**
 * A real sentence from a guide: starts at a sentence boundary and ends at
 * a full stop. Chunk overlap tails start mid-sentence ("…s high in
 * spring") and must never be served as the start of an answer.
 */
function isCompleteSentence(sentence: string): boolean {
  return /^[A-Z0-9“"‘']/.test(sentence) && /[.!?]["'”’]?$/.test(sentence);
}

/**
 * Answer from the guides, or null when the guides don't cover the question.
 * The answer names its guide first: "From the guide: Trough and water
 * checks. …" and is built only from complete sentences of that one guide.
 *
 * Two gates keep weak matches out:
 *  - the top chunk must clear GUIDE_MIN_SCORE, and
 *  - the question must share at least two real topic words with that
 *    chunk. A single shared word — or matches built on function words —
 *    never triggers a guide answer.
 */
export function guideAnswer(question: string): GuideAnswer | null {
  const hits = retrieveGuides(question, 4);
  if (!hits.length || hits[0].score < GUIDE_MIN_SCORE) return null;

  const top = hits[0].chunk;
  const qTokens = new Set(tokenize(question));
  const topTokens = new Set(tokenize(top.text));
  const chunkOverlap = [...qTokens].filter((t) => topTokens.has(t)).length;
  if (chunkOverlap < 2) return null;

  const scored: { score: number; sentence: string; chunkIndex: number; position: number }[] = [];
  for (const hit of hits) {
    if (hit.chunk.file !== top.file) continue;
    sentencesOf(hit.chunk.text).forEach((sentence, position) => {
      if (!isCompleteSentence(sentence)) return;
      const sTokens = new Set(tokenize(sentence));
      const overlap = [...qTokens].filter((t) => sTokens.has(t)).length;
      scored.push({ score: hit.score + 0.05 * overlap, sentence, chunkIndex: hit.chunk.index, position });
    });
  }
  scored.sort((a, b) => b.score - a.score);

  const picked: typeof scored = [];
  let chars = 0;
  for (const item of scored) {
    if (picked.some((p) => p.sentence === item.sentence)) continue;
    if (picked.length >= 4) break;
    if (picked.length > 0 && chars + item.sentence.length > 560) continue;
    picked.push(item);
    chars += item.sentence.length;
  }
  if (!picked.length) return null;
  picked.sort((a, b) => a.chunkIndex - b.chunkIndex || a.position - b.position);

  return {
    text: `From the guide: ${top.title}. ${picked.map((p) => p.sentence).join(" ")}`,
    file: top.file,
    title: top.title,
    score: hits[0].score,
  };
}
