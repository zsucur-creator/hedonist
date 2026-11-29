import { describe, expect, it } from "vitest";
import { formatCHF, formatDate, formatDuration, formatTemperature, formatTime, greeting } from "./format";

describe("de-CH formatting", () => {
  // 29.11.2026 17:30 UTC = 18:30 in Zurich (CET, UTC+1)
  const d = new Date("2026-11-29T17:30:00Z");
  it("formats dates as DD.MM.YYYY in Europe/Zurich", () => expect(formatDate(d)).toBe("29.11.2026"));
  it("uses 24h time in Zurich", () => expect(formatTime(d)).toBe("18:30"));
  it("handles DST (summer = UTC+2)", () => expect(formatTime(new Date("2026-07-01T22:15:00Z"))).toBe("00:15"));
  it("formats CHF", () => expect(formatCHF(245.5).replace(/ |’/g, " ")).toBe("CHF 245.50"));
  it("formats temperatures in °C", () => expect(formatTemperature(62.5)).toBe("62.5 °C"));
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(75)).toBe("1 h 15 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(0)).toBe("–");
  });
  it("greets by Zurich time", () => expect(greeting(d)).toBe("Guten Abend"));
});
