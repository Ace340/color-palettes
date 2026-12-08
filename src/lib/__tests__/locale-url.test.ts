import { describe, expect, it } from "vitest";
import { stripLocalePrefix } from "@/lib/locale-url";

describe("stripLocalePrefix", () => {
  it("maps the bare default-locale path to the root", () => {
    expect(stripLocalePrefix("/en", "en")).toBe("/");
  });

  it("maps nested prefixed paths to their unprefixed path", () => {
    expect(stripLocalePrefix("/en/foo", "en")).toBe("/foo");
    expect(stripLocalePrefix("/en/foo/bar", "en")).toBe("/foo/bar");
  });

  it("returns null for paths without the default-locale prefix", () => {
    expect(stripLocalePrefix("/", "en")).toBeNull();
    expect(stripLocalePrefix("/es", "en")).toBeNull();
    expect(stripLocalePrefix("/share", "en")).toBeNull();
  });

  it("does not over-match paths that merely start with the prefix", () => {
    expect(stripLocalePrefix("/enabc", "en")).toBeNull();
    expect(stripLocalePrefix("/english", "en")).toBeNull();
  });

  it("works with a different default locale (es)", () => {
    expect(stripLocalePrefix("/es", "es")).toBe("/");
    expect(stripLocalePrefix("/", "es")).toBeNull();
  });
});
