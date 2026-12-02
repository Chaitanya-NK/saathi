import { describe, expect, it } from "vitest";

import { citationsToLinks, hostnameOf, initials, splitCitations } from "./utils";

describe("citations", () => {
  it("turns [n] markers into cite links", () => {
    expect(citationsToLinks("Heat flows [1][2].")).toBe("Heat flows [1](#cite-1)[2](#cite-2).");
  });

  it("leaves existing Markdown links alone", () => {
    expect(citationsToLinks("[1](https://x.y)")).toBe("[1](https://x.y)");
  });

  it("splits text around citation numbers", () => {
    expect(splitCitations("a [1] b [12]")).toEqual(["a ", 1, " b ", 12]);
  });
});

describe("formatting helpers", () => {
  it("builds initials", () => {
    expect(initials("Aarav Sharma")).toBe("AS");
    expect(initials("")).toBe("?");
  });

  it("extracts hostnames safely", () => {
    expect(hostnameOf("https://www.example.com/x")).toBe("example.com");
    expect(hostnameOf("not a url")).toBe("not a url");
  });
});
