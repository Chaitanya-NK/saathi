import { describe, expect, it } from "vitest";

import { chunkSections } from "./chunker";

const sentence = (i: number) => `This is sentence number ${i} about thermodynamics and entropy in closed systems.`;
const paragraph = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => sentence(from + i)).join(" ");

describe("chunkSections", () => {
  it("returns no chunks for empty input", () => {
    expect(chunkSections([])).toEqual([]);
    expect(chunkSections([{ text: "   \n\n  " }])).toEqual([]);
  });

  it("keeps a short document as a single chunk with its page", () => {
    const chunks = chunkSections([{ text: paragraph(1, 5), page: 3 }]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ index: 0, page: 3 });
  });

  it("splits long text into chunks near the target size", () => {
    const chunks = chunkSections([{ text: paragraph(1, 120) }], { targetChars: 800, overlapChars: 100 });
    expect(chunks.length).toBeGreaterThan(5);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(800 * 1.25 + 100);
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
  });

  it("carries overlap from one chunk into the next", () => {
    const chunks = chunkSections([{ text: paragraph(1, 60) }], { targetChars: 600, overlapChars: 120 });
    const tailOfFirst = chunks[0]!.text.slice(-60);
    expect(chunks[1]!.text).toContain(tailOfFirst.trim().split(" ").slice(-3).join(" "));
  });

  it("starts a new chunk at a heading and records it", () => {
    const text = `# Laws of Thermodynamics\n\n${paragraph(1, 4)}\n\n# Entropy\n\n${paragraph(10, 4)}`;
    const chunks = chunkSections([{ text }], { targetChars: 2000 });
    expect(chunks.map((c) => c.heading)).toEqual(["Laws of Thermodynamics", "Entropy"]);
    expect(chunks[1]!.text.startsWith("This is sentence number 10")).toBe(true);
  });

  it("tracks the page where each chunk starts", () => {
    const chunks = chunkSections(
      [
        { text: paragraph(1, 20), page: 1 },
        { text: paragraph(100, 20), page: 2 },
      ],
      { targetChars: 700, overlapChars: 0 },
    );
    expect(chunks[0]!.page).toBe(1);
    expect(chunks.at(-1)!.page).toBe(2);
  });

  it("hard-splits pathological text without sentence breaks", () => {
    const chunks = chunkSections([{ text: "x".repeat(5000) }], { targetChars: 1000, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThanOrEqual(5);
  });

  it("splits Devanagari sentences on the danda", () => {
    const hindi = Array.from({ length: 80 }, (_, i) => `यह वाक्य संख्या ${i} है।`).join(" ");
    const chunks = chunkSections([{ text: hindi }], { targetChars: 400, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]!.text.endsWith("है।")).toBe(true);
  });
});
