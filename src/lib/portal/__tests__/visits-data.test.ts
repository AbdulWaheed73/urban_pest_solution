import { describe, expect, it } from "vitest";
import { mapCheckInWriteError, mapHistoryRow } from "../data/visits";
import { HttpError } from "../http";

const row = {
  id: "v1",
  date: "2026-11-28",
  status: "closed",
  verification: "flagged" as const,
  siteName: "S",
  clientName: "C",
  durationMin: 30,
  checkInEventId: "e1",
  checkOutEventId: "e2",
};

describe("mapHistoryRow", () => {
  it("maps in/out times and photo ids", () => {
    const events = new Map([
      ["e1", { id: "e1", serverTime: 1000, photoId: "p1", type: "in" as const }],
      ["e2", { id: "e2", serverTime: 2000, photoId: "p2", type: "out" as const }],
    ]);
    expect(mapHistoryRow(row, events)).toMatchObject({ checkInAt: 1000, checkOutAt: 2000, inPhotoId: "p1", outPhotoId: "p2" });
  });
  it("a rejected check-in (same event id for in and out) has no check-out", () => {
    const events = new Map([["e1", { id: "e1", serverTime: 1000, photoId: "p1", type: "in" as const }]]);
    const r = mapHistoryRow({ ...row, checkOutEventId: "e1", durationMin: 0, verification: "rejected" }, events);
    expect(r.checkOutAt).toBeNull();
    expect(r.outPhotoId).toBeNull();
    expect(r.checkInAt).toBe(1000);
  });
});

describe("mapCheckInWriteError", () => {
  const catchErr = (e: unknown) => {
    try {
      mapCheckInWriteError(e);
    } catch (err) {
      return err;
    }
  };
  it("maps nonce and open-visit unique violations to 409s", () => {
    const nonce = catchErr(new Error("Failed query", { cause: new Error("D1_ERROR: UNIQUE constraint failed: check_events.nonce: SQLITE_CONSTRAINT") }));
    expect(nonce).toBeInstanceOf(HttpError);
    expect((nonce as HttpError).code).toBe("already_submitted");
    const open = catchErr(new Error("UNIQUE constraint failed: visits.assignment_id"));
    expect((open as HttpError).code).toBe("visit_already_open");
  });
  it("rethrows other errors", () => {
    const e = new Error("boom");
    expect(catchErr(e)).toBe(e);
  });
});
