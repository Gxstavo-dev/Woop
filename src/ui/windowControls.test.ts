import { describe, expect, it } from "vitest";
import { controlsForOs, detectOs } from "./windowControls";

describe("window controls", () => {
  it("detecta el sistema desde el user agent", () => {
    expect(detectOs("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)")).toBe(
      "macos",
    );
    expect(detectOs("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      "windows",
    );
    expect(detectOs("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux");
  });

  it("respeta el orden nativo de cada sistema", () => {
    expect(controlsForOs("macos").map((c) => c.action)).toEqual([
      "close",
      "minimize",
      "maximize",
    ]);
    expect(controlsForOs("windows").map((c) => c.action)).toEqual([
      "minimize",
      "maximize",
      "close",
    ]);
    expect(controlsForOs("linux").map((c) => c.action)).toEqual([
      "minimize",
      "maximize",
      "close",
    ]);
  });
});
