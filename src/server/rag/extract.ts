import "server-only";

import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { extractText } from "unpdf";
import { YoutubeTranscript } from "youtube-transcript";

import { badRequest } from "@/server/http/errors";
import { safeFetch } from "@/server/http/safe-url";

import type { Section } from "./chunker";

export interface Extracted {
  title: string;
  sections: Section[];
  pages: number | null;
  url: string | null;
}

const MIN_TEXT_CHARS = 50;

function ensureText(extracted: Extracted, what: string): Extracted {
  const total = extracted.sections.reduce((sum, s) => sum + s.text.trim().length, 0);
  if (total < MIN_TEXT_CHARS) {
    throw badRequest(`No readable text found in this ${what}. Scanned PDFs need OCR first.`);
  }
  return extracted;
}

export async function extractPdf(data: Uint8Array, fallbackTitle: string): Promise<Extracted> {
  let result: { totalPages: number; text: string[] };
  try {
    result = await extractText(data, { mergePages: false });
  } catch (cause) {
    throw badRequest("This PDF could not be read. It may be encrypted or damaged.", { cause: String(cause) });
  }
  return ensureText(
    {
      title: fallbackTitle.replace(/\.pdf$/i, ""),
      pages: result.totalPages,
      url: null,
      sections: result.text.map((text, i) => ({ text, page: i + 1 })),
    },
    "PDF",
  );
}

export async function extractWebPage(input: string): Promise<Extracted> {
  const { url, contentType, body } = await safeFetch(input);
  if (contentType.includes("application/pdf")) {
    const pdf = await extractPdf(body, decodeURIComponent(url.pathname.split("/").pop() || url.hostname));
    return { ...pdf, url: url.toString() };
  }
  if (!contentType.includes("html") && !contentType.startsWith("text/")) {
    throw badRequest("That link is not a web page or PDF.");
  }
  const html = new TextDecoder("utf-8").decode(body);
  const { document } = parseHTML(html);
  const article = new Readability(document as unknown as Document).parse();
  const text = article?.textContent?.trim() || document.body?.textContent?.trim() || "";
  const title = article?.title?.trim() || document.title?.trim() || url.hostname;
  return ensureText({ title, pages: null, url: url.toString(), sections: [{ text, page: null }] }, "page");
}

const YOUTUBE_ID = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export function parseYoutubeId(input: string): string | null {
  return input.match(YOUTUBE_ID)?.[1] ?? null;
}

export async function extractYoutube(input: string): Promise<Extracted> {
  const videoId = parseYoutubeId(input);
  if (!videoId) throw badRequest("That does not look like a YouTube video link.");

  let items: { text: string; offset: number }[];
  try {
    items = await YoutubeTranscript.fetchTranscript(videoId);
  } catch {
    throw badRequest("This video has no transcript available.");
  }

  // Group captions into ~2 minute sections so citations point near the right moment.
  const sections: Section[] = [];
  let current: string[] = [];
  let windowStart = 0;
  for (const item of items) {
    const seconds = item.offset > 10_000 ? item.offset / 1000 : item.offset;
    if (current.length > 0 && seconds - windowStart >= 120) {
      sections.push({ text: current.join(" "), page: null });
      current = [];
      windowStart = seconds;
    }
    current.push(item.text.replace(/\s+/g, " "));
  }
  if (current.length) sections.push({ text: current.join(" "), page: null });

  return ensureText(
    {
      title: `YouTube video ${videoId}`,
      pages: null,
      url: `https://www.youtube.com/watch?v=${videoId}`,
      sections,
    },
    "video transcript",
  );
}

export function extractPlainText(title: string, text: string): Extracted {
  return ensureText({ title, pages: null, url: null, sections: [{ text, page: null }] }, "text");
}
