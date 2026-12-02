import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "?"
  );
}

/** Splits text into plain runs and citation numbers, e.g. "a [1][2] b" → ["a ", 1, 2, " b"]. */
export function splitCitations(text: string): Array<string | number> {
  const out: Array<string | number> = [];
  const re = /\[(\d{1,2})\]/g;
  let last = 0;
  for (const match of text.matchAll(re)) {
    const index = match.index ?? 0;
    if (index > last) out.push(text.slice(last, index));
    out.push(Number(match[1]));
    last = index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Turns [n] markers into Markdown links the renderer shows as citation chips. */
export function citationsToLinks(text: string): string {
  return text.replace(/\[(\d{1,2})\](?!\()/g, "[$1](#cite-$1)");
}

/** Hostname of a URL without "www.", or the input itself if it is not a valid URL. */
export function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
