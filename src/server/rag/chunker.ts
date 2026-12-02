/**
 * Structure-aware chunker. Splits on headings and paragraphs first, then sentences,
 * and packs pieces into chunks of ~`targetChars` with `overlapChars` carried over.
 * Pure and deterministic, so it is unit-tested directly.
 */

export interface Section {
  text: string;
  /** 1-based page number, when the source has pages. */
  page?: number | null;
}

export interface Chunk {
  index: number;
  text: string;
  page: number | null;
  heading: string | null;
}

export interface ChunkOptions {
  /** ~400 tokens at ~4 chars/token. */
  targetChars?: number;
  overlapChars?: number;
  /** Chunks shorter than this are merged into the previous one. */
  minChars?: number;
}

const HEADING = /^(#{1,6}\s+.+|[A-Z0-9][^.!?]{2,80}:?|(chapter|section|unit|part)\s+[\dIVXLC]+.*)$/i;

function isHeading(line: string): boolean {
  const t = line.trim();
  if (t.length === 0 || t.length > 90) return false;
  if (t.startsWith("#")) return true;
  // Short line without terminal punctuation that is mostly capitalised words.
  const words = t.split(/\s+/);
  const capitalised = words.filter((w) => /^[A-Z0-9]/.test(w)).length;
  return HEADING.test(t) && words.length <= 12 && capitalised / words.length >= 0.6 && !/[.,;]$/.test(t);
}

function splitSentences(text: string): string[] {
  // Handles Latin and Devanagari full stops.
  return text
    .split(/(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalise(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\f\v ]+/g, " ")
    .replace(/-\n(?=[a-z])/g, "") // join words hyphenated across lines
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

interface Piece {
  text: string;
  page: number | null;
  heading: string | null;
}

function toPieces(sections: Section[], targetChars: number): Piece[] {
  const pieces: Piece[] = [];
  let heading: string | null = null;

  for (const section of sections) {
    const page = section.page ?? null;
    const paragraphs = normalise(section.text).split(/\n\s*\n/);
    for (const para of paragraphs) {
      const lines = para.split("\n");
      const first = lines[0]?.trim() ?? "";
      if (lines.length >= 1 && isHeading(first)) {
        heading = first.replace(/^#+\s*/, "");
        lines.shift();
      }
      const body = lines.join(" ").replace(/\s+/g, " ").trim();
      if (!body) continue;
      if (body.length <= targetChars) {
        pieces.push({ text: body, page, heading });
      } else {
        for (const sentence of splitSentences(body)) {
          // Hard-split pathological sentences (tables, minified text).
          for (let i = 0; i < sentence.length; i += targetChars) {
            pieces.push({ text: sentence.slice(i, i + targetChars), page, heading });
          }
        }
      }
    }
  }
  return pieces;
}

function tail(text: string, chars: number): string {
  if (chars <= 0 || text.length <= chars) return chars <= 0 ? "" : text;
  const slice = text.slice(text.length - chars);
  const boundary = slice.search(/\s/);
  return boundary >= 0 ? slice.slice(boundary + 1) : slice;
}

export function chunkSections(sections: Section[], options: ChunkOptions = {}): Chunk[] {
  const targetChars = options.targetChars ?? 1600;
  const overlapChars = options.overlapChars ?? Math.round(targetChars * 0.15);
  const minChars = options.minChars ?? 200;

  const chunks: Chunk[] = [];
  let buffer = "";
  let page: number | null = null;
  let heading: string | null = null;

  const flush = () => {
    const text = buffer.trim();
    if (!text) return;
    const previous = chunks.at(-1);
    if (text.length < minChars && previous && previous.text.length + text.length <= targetChars * 1.25) {
      previous.text = `${previous.text} ${text}`;
    } else {
      chunks.push({ index: chunks.length, text, page, heading });
    }
    buffer = tail(text, overlapChars);
  };

  // True when the buffer holds only carried-over overlap (or nothing) and no new text yet.
  let fresh = true;

  for (const piece of toPieces(sections, targetChars)) {
    const startsNewSection = !fresh && piece.heading !== heading;
    if (!fresh && (startsNewSection || buffer.length + piece.text.length + 1 > targetChars)) {
      flush();
      fresh = true;
      if (startsNewSection) buffer = "";
    }
    if (fresh) {
      page = piece.page;
      heading = piece.heading;
      fresh = false;
    }
    buffer = buffer ? `${buffer} ${piece.text}` : piece.text;
  }
  if (!fresh) flush();

  return chunks.map((c, i) => ({ ...c, index: i }));
}
