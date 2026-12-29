import { describe, expect, it } from "vitest";
import { snappedWidth } from "../app/utils/widget-width";

describe("widget width drag", () => {
  it("snaps to three desktop columns and clamps", () => {
    expect(snappedWidth(1, 3, 400, 199)).toBe(1);
    expect(snappedWidth(1, 3, 400, 201)).toBe(2);
    expect(snappedWidth(1, 3, 400, 900)).toBe(3);
    expect(snappedWidth(3, 3, 400, -450)).toBe(2);
    expect(snappedWidth(3, 3, 400, -1500)).toBe(1);
  });
  it("keeps the full-width setting on two-column layouts until dragged smaller", () => {
    expect(snappedWidth(3, 2, 300, 0)).toBe(3);
    expect(snappedWidth(3, 2, 300, -200)).toBe(1);
    expect(snappedWidth(1, 2, 300, 1000)).toBe(2);
    expect(snappedWidth(3, 1, 300, -1000)).toBe(3);
  });
});
