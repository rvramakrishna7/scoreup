import { describe, expect, it } from "vitest";
import { brand } from "./brand";

describe("brand", () => {
  it("names the product ScoreUp", () => {
    expect(brand.name).toBe("ScoreUp");
  });

  it("uses the short label in the header chip", () => {
    expect(brand.chip).toBe("Demo for Sure");
  });

  it("says it is not an official Sure product in the footer and OG text", () => {
    expect(brand.disclaimer).toBe("Demo for Sure · not an official Sure product");
    expect(brand.footer).toBe(
      "ScoreUp · Demo for Sure · not an official Sure product · Mock data only",
    );
  });
});
