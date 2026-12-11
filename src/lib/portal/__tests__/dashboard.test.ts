import { describe, expect, it } from "vitest";
import {
  attentionItems,
  auditLabel,
  bucketWeek,
  displayName,
  elapsedMinutes,
  entityHref,
  greetingForHour,
  longPkDate,
  pkHour,
  resolveSiteStatus,
  weekdayShort,
} from "../dashboard";

describe("greetingForHour", () => {
  it("switches at noon and 5 pm", () => {
    expect(greetingForHour(0)).toBe("Good morning");
    expect(greetingForHour(11)).toBe("Good morning");
    expect(greetingForHour(12)).toBe("Good afternoon");
    expect(greetingForHour(16)).toBe("Good afternoon");
    expect(greetingForHour(17)).toBe("Good evening");
  });
  it("reads the hour in Asia/Karachi, not UTC", () => {
    // 2026-11-28T21:00Z is 02:00 on the 29th in Karachi.
    expect(pkHour(Date.UTC(2026, 10, 28, 21, 0))).toBe(2);
    expect(pkHour(Date.UTC(2026, 10, 28, 7, 30))).toBe(12);
  });
});

describe("displayName / longPkDate", () => {
  it("derives a first name from the email", () => {
    expect(displayName("owner@example.com")).toBe("Owner");
    expect(displayName("ali.raza+x@example.com")).toBe("Ali");
    expect(displayName("")).toBe("Admin");
    expect(displayName("123@x.com")).toBe("Admin");
    expect(displayName("d1test@x.com")).toBe("Admin");
  });
  it("formats the long date in Karachi", () => {
    expect(longPkDate(Date.UTC(2026, 10, 28, 21, 0))).toBe("Sunday 29 November 2026");
  });
});

describe("resolveSiteStatus", () => {
  it("prefers on site, then visited, then expected, else idle", () => {
    expect(resolveSiteStatus({ onSite: true, visitedToday: true, expected: true })).toBe("on_site");
    expect(resolveSiteStatus({ onSite: false, visitedToday: true, expected: true })).toBe("visited_today");
    expect(resolveSiteStatus({ onSite: false, visitedToday: false, expected: true })).toBe("expected");
    expect(resolveSiteStatus({ onSite: false, visitedToday: false, expected: false })).toBe("idle");
  });
});

describe("bucketWeek", () => {
  it("returns 7 days oldest first and zero-fills gaps", () => {
    const days = bucketWeek(
      "2026-11-28",
      [{ date: "2026-11-28", visits: 4, flagged: 1 }, { date: "2026-11-24", visits: 2, flagged: 0 }, { date: "2026-10-01", visits: 9, flagged: 9 }],
      [{ date: "2026-11-28", present: 3 }],
    );
    expect(days.map((d) => d.date)).toEqual(["2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28"]);
    expect(days[6]).toEqual({ date: "2026-11-28", visits: 4, flagged: 1, present: 3 });
    expect(days[2]).toEqual({ date: "2026-11-24", visits: 2, flagged: 0, present: 0 });
    expect(days[0].visits).toBe(0);
  });
  it("crosses a month boundary", () => {
    expect(bucketWeek("2026-12-02", [], []).map((d) => d.date)[0]).toBe("2026-11-26");
  });
  it("names weekdays without timezone drift", () => {
    expect(weekdayShort("2026-11-28")).toBe("Sat");
  });
});

describe("audit labels", () => {
  it("humanises known actions", () => {
    expect(auditLabel("client.create")).toBe("Added a client");
    expect(auditLabel("attendance.override")).toBe("Overrode an attendance day");
  });
  it("falls back to readable words for unknown actions", () => {
    expect(auditLabel("visit.review_approved")).toBe("Visit review approved");
    expect(auditLabel("")).toBe("Activity");
  });
  it("links entities that have a page", () => {
    expect(entityHref("client", "c1")).toBe("/admin/clients/c1");
    expect(entityHref("visit", "v1")).toBe("/admin/visits/v1");
    expect(entityHref("holiday", "h1")).toBeNull();
  });
});

describe("attention", () => {
  it("drops zero rows and keeps priority order", () => {
    const items = attentionItems({ awaitingReview: 3, disputed: 1, autoClosedLast7d: 0, openOver8h: 2, unassignedEmployeesToday: 0 });
    expect(items.map((i) => i.key)).toEqual(["review", "disputed", "open8h"]);
    expect(items[0]).toMatchObject({ label: "3 visits awaiting review", href: "/admin/visits?verification=flagged" });
    expect(items[1].label).toContain("1 dispute ");
  });
  it("is empty when all clear", () => {
    expect(attentionItems({ awaitingReview: 0, disputed: 0, autoClosedLast7d: 0, openOver8h: 0, unassignedEmployeesToday: 0 })).toEqual([]);
  });
  it("elapsed minutes never goes negative", () => {
    expect(elapsedMinutes(10 * 60_000, 70 * 60_000)).toBe(60);
    expect(elapsedMinutes(100, 0)).toBe(0);
  });
});
