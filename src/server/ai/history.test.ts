import { describe, expect, it } from "vitest";

import type { SaathiUIMessage } from "@/lib/chat-types";

import { compactHistory, provisionalTitle } from "./history";

const user = (id: string, text: string): SaathiUIMessage => ({ id, role: "user", parts: [{ type: "text", text }] });

const assistantWithTool = (id: string): SaathiUIMessage =>
  ({
    id,
    role: "assistant",
    parts: [
      {
        type: "tool-searchDocs",
        toolCallId: "t1",
        state: "output-available",
        input: { query: "q" },
        output: { sources: [] },
      },
      { type: "text", text: "Answer [1]" },
    ],
  }) as SaathiUIMessage;

describe("compactHistory", () => {
  it("drops tool parts from earlier turns but keeps their text", () => {
    const out = compactHistory([user("u1", "hi"), assistantWithTool("a1"), user("u2", "more")]);
    expect(out[1]!.parts).toEqual([{ type: "text", text: "Answer [1]" }]);
  });

  it("keeps only the most recent messages", () => {
    const many = Array.from({ length: 20 }, (_, i) => user(`u${i}`, `m${i}`));
    const out = compactHistory(many, 6);
    expect(out).toHaveLength(6);
    expect(out.at(-1)!.id).toBe("u19");
  });
});

describe("provisionalTitle", () => {
  it("uses the first words of the message", () => {
    expect(provisionalTitle(user("u", "  What is   entropy? "))).toBe("What is entropy?");
  });

  it("truncates long text", () => {
    expect(provisionalTitle(user("u", "a".repeat(100))).length).toBeLessThanOrEqual(60);
  });
});
