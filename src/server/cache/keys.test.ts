import { describe, expect, it } from "vitest";

import { dayStamp, hashOf, keys, normalizeQuery } from "./keys";

describe("cache keys", () => {
  it("normalises equivalent questions to the same text", () => {
    expect(normalizeQuery("  What is   Entropy?? ")).toBe(normalizeQuery("what is entropy"));
  });

  it("hashes deterministically and distinguishes parts", () => {
    expect(hashOf("a", 1)).toBe(hashOf("a", 1));
    expect(hashOf("ab", "c")).not.toBe(hashOf("a", "bc"));
  });

  it("namespaces every key", () => {
    expect(keys.job("x")).toBe("saathi:job:x");
    expect(keys.providerBudget("groq", "2026-11-22")).toBe("saathi:budget:groq:2026-11-22");
  });

  it("uses UTC calendar days", () => {
    expect(dayStamp(new Date("2026-11-22T23:30:00Z"))).toBe("2026-11-22");
  });
});
