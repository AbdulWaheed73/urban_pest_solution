import { describe, expect, it } from "vitest";
import { CLIENT_STATUS_BADGE, clientStatusLabel } from "@/components/portal/client/payments/labels";

describe("client-friendly schedule status labels", () => {
  it("maps every internal status to customer wording", () => {
    expect(clientStatusLabel("scheduled")).toBe("Due");
    expect(clientStatusLabel("partial")).toBe("Part paid");
    expect(clientStatusLabel("paid")).toBe("Paid");
    expect(clientStatusLabel("overdue")).toBe("Overdue");
  });
  it("renders overdue as destructive and covers all four statuses", () => {
    expect(CLIENT_STATUS_BADGE.overdue.variant).toBe("destructive");
    expect(Object.keys(CLIENT_STATUS_BADGE).sort()).toEqual(["overdue", "paid", "partial", "scheduled"]);
  });
});
