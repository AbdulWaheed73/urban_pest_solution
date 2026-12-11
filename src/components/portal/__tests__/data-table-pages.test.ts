import { describe, expect, it } from "vitest";
import { visiblePages } from "../data-table-pages";

describe("visiblePages", () => {
  it("handles zero and small totals", () => {
    expect(visiblePages(1, 0)).toEqual([]);
    expect(visiblePages(1, 3)).toEqual([1, 2, 3]);
  });
  it("starts at the beginning", () => {
    expect(visiblePages(1, 10)).toEqual([1, 2, 3, 4, 5]);
    expect(visiblePages(2, 10)).toEqual([1, 2, 3, 4, 5]);
  });
  it("centres in the middle", () => {
    expect(visiblePages(5, 10)).toEqual([3, 4, 5, 6, 7]);
  });
  it("sticks to the end", () => {
    expect(visiblePages(10, 10)).toEqual([6, 7, 8, 9, 10]);
    expect(visiblePages(9, 10)).toEqual([6, 7, 8, 9, 10]);
  });
});
