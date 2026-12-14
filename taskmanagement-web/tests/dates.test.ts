import { describe, expect, it } from "vitest";
import {
  isInThePast,
  isValidLocalInput,
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "@/lib/dates";

// A local "datetime-local" value for a moment `offsetMs` from now.
const localInputFromNow = (offsetMs: number) =>
  utcIsoToLocalInput(new Date(Date.now() + offsetMs).toISOString());

const ONE_DAY = 24 * 60 * 60 * 1000;

describe("date helpers", () => {
  it("converts a local input value to a UTC ISO string for the same moment", () => {
    const iso = localInputToUtcIso("2026-12-20T17:30");

    expect(iso.endsWith("Z")).toBe(true);
    expect(new Date(iso).getTime()).toBe(new Date("2026-12-20T17:30").getTime());
  });

  it("round-trips: local -> UTC -> local returns the original text", () => {
    for (const value of ["2026-01-05T00:00", "2026-06-15T12:45", "2026-12-31T23:59"]) {
      expect(utcIsoToLocalInput(localInputToUtcIso(value))).toBe(value);
    }
  });

  it("formats a UTC timestamp as the text a datetime-local input expects", () => {
    expect(utcIsoToLocalInput("2026-12-20T09:30:45.123Z")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it("validates local input text", () => {
    expect(isValidLocalInput("2026-12-20T17:30")).toBe(true);
    expect(isValidLocalInput("")).toBe(false);
    expect(isValidLocalInput("not a date")).toBe(false);
  });

  it("knows whether a local input value is in the past", () => {
    expect(isInThePast(localInputFromNow(-ONE_DAY))).toBe(true);
    expect(isInThePast(localInputFromNow(ONE_DAY))).toBe(false);
  });
});