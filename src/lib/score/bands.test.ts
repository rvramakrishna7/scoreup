import { describe, expect, it } from "vitest";
import { defaultAssumptions } from "@/config/assumptions";
import { BANDS, bandFor, crossedBand, nextBand, pointsToNextBand, rateForScore } from "./bands";

describe("bands", () => {
  it("has five bands from 300 to 900 with no gaps", () => {
    expect(BANDS.map((b) => [b.min, b.max])).toEqual([
      [300, 649],
      [650, 699],
      [700, 749],
      [750, 799],
      [800, 900],
    ]);
  });

  it.each([
    [300, "below650"],
    [649, "below650"],
    [650, "650-699"],
    [735, "700-749"],
    [749, "700-749"],
    [750, "750-799"],
    [799, "750-799"],
    [800, "800+"],
    [900, "800+"],
  ])("puts %i in band %s", (score, id) => {
    expect(bandFor(score).id).toBe(id);
  });

  it("rejects scores outside 300 to 900 and non-integers", () => {
    expect(() => bandFor(299)).toThrow();
    expect(() => bandFor(901)).toThrow();
    expect(() => bandFor(735.5)).toThrow();
    expect(() => bandFor(Number.NaN)).toThrow();
  });

  it("finds the next band and the points left to it", () => {
    expect(nextBand(735)?.id).toBe("750-799");
    expect(pointsToNextBand(735)).toBe(15);
    expect(pointsToNextBand(702)).toBe(48);
    expect(pointsToNextBand(649)).toBe(1);
    expect(nextBand(799)?.id).toBe("800+");
    expect(nextBand(800)).toBeNull();
    expect(pointsToNextBand(850)).toBeNull();
  });

  it("maps a score to its band rate from the assumptions", () => {
    expect(rateForScore(735, defaultAssumptions)).toBe(7.9);
    expect(rateForScore(752, defaultAssumptions)).toBe(7.4);
    expect(rateForScore(810, defaultAssumptions)).toBe(7.15);
    expect(rateForScore(660, defaultAssumptions)).toBe(8.6);
    expect(rateForScore(600, defaultAssumptions)).toBe(9.5);
  });

  it("detects a cross into a better band since the start score", () => {
    expect(crossedBand(735, 752)?.id).toBe("750-799");
    expect(crossedBand(735, 749)).toBeNull();
    expect(crossedBand(752, 735)).toBeNull();
  });

  it("uses edited band rates", () => {
    const edited = {
      ...defaultAssumptions,
      bandRates: { ...defaultAssumptions.bandRates, "750-799": 7.6 },
    };
    expect(rateForScore(760, edited)).toBe(7.6);
  });
});
