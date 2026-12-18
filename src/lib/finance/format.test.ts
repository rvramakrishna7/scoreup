import { describe, expect, it } from "vitest";
import { formatLakh, formatRupees } from "./format";

describe("Indian rupee formats (PRD: ₹4,20,000 and ₹4.2 lakh)", () => {
  it("groups digits the Indian way and rounds to the rupee", () => {
    expect(formatRupees(420000)).toBe("₹4,20,000");
    expect(formatRupees(368851.73)).toBe("₹3,68,852");
    expect(formatRupees(1536.88)).toBe("₹1,537");
    expect(formatRupees(50_00_000)).toBe("₹50,00,000");
  });

  it("shows lakh and crore with one decimal, dropping .0", () => {
    expect(formatLakh(420000)).toBe("₹4.2 lakh");
    expect(formatLakh(368851.73)).toBe("₹3.7 lakh");
    expect(formatLakh(50_00_000)).toBe("₹50 lakh");
    expect(formatLakh(1_25_00_000)).toBe("₹1.3 crore");
    expect(formatLakh(45_000)).toBe("₹45,000");
  });
});
