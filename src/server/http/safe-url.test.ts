import { describe, expect, it } from "vitest";

import { isPrivateIp, parsePublicHttpUrl } from "./safe-url";

describe("isPrivateIp", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "::1",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
  ])("flags %s as private", (ip) => expect(isPrivateIp(ip)).toBe(true));

  it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "2606:4700:4700::1111"])("allows public %s", (ip) =>
    expect(isPrivateIp(ip)).toBe(false),
  );
});

describe("parsePublicHttpUrl", () => {
  it("accepts public http(s) URLs", () => {
    expect(parsePublicHttpUrl("https://example.com/a?b=1").hostname).toBe("example.com");
  });

  it.each([
    "ftp://example.com",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "http://localhost:3000",
    "http://127.0.0.1",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data",
    "https://user:pass@example.com",
    "http://printer.local",
    "not a url",
  ])("rejects %s", (url) => {
    expect(() => parsePublicHttpUrl(url)).toThrow();
  });
});
