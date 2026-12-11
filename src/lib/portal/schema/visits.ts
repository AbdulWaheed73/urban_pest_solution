import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { bool, createdAt, id, isoDate, timestampMs } from "./_helpers";
import { sites } from "./clients";
import { assignments, employees } from "./employees";

export const VISIT_STATUSES = ["open", "closed", "auto_closed"] as const;
export const VERIFICATIONS = ["verified", "flagged", "rejected"] as const;
export type Verification = (typeof VERIFICATIONS)[number];
export const CHECK_TYPES = ["in", "out"] as const;

export const photos = sqliteTable(
  "photos",
  {
    id: id(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    takenAt: timestampMs("taken_at").notNull(),
    r2Key: text("r2_key").notNull(),
    thumbKey: text("thumb_key"),
    sha256: text("sha256").notNull(),
    phash: text("phash"),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    hmac: text("hmac").notNull(),
    processedAt: timestampMs("processed_at"),
    processError: text("process_error"),
    createdAt: createdAt(),
  },
  (t) => [index("photos_employee_taken_idx").on(t.employeeId, t.takenAt)],
);

export const visits = sqliteTable(
  "visits",
  {
    id: id(),
    assignmentId: text("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    employeeId: text("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    siteId: text("site_id")
      .notNull()
      .references(() => sites.id, { onDelete: "cascade" }),
    date: isoDate("date").notNull(),
    status: text("status", { enum: VISIT_STATUSES }).notNull(),
    verification: text("verification", { enum: VERIFICATIONS }).notNull(),
    checkInEventId: text("check_in_event_id"),
    checkOutEventId: text("check_out_event_id"),
    durationMin: integer("duration_min"),
    reviewNote: text("review_note"),
    reviewedByUserId: text("reviewed_by_user_id"),
    reviewedAt: timestampMs("reviewed_at"),
    createdAt: createdAt(),
  },
  (t) => [
    // At most one open visit per assignment: a concurrent double check-in fails on insert.
    uniqueIndex("visits_one_open").on(t.assignmentId).where(sql`status = 'open'`),
    index("visits_employee_date_idx").on(t.employeeId, t.date),
    index("visits_site_date_idx").on(t.siteId, t.date),
    index("visits_verification_created_idx").on(t.verification, t.createdAt),
  ],
);

export const checkEvents = sqliteTable(
  "check_events",
  {
    id: id(),
    visitId: text("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "cascade" }),
    employeeId: text("employee_id").notNull(),
    siteId: text("site_id").notNull(),
    type: text("type", { enum: CHECK_TYPES }).notNull(),
    nonce: text("nonce").notNull(),
    serverTime: timestampMs("server_time").notNull(),
    clientTime: timestampMs("client_time"),
    lat: real("lat"),
    lng: real("lng"),
    accuracyM: real("accuracy_m"),
    distanceM: real("distance_m"),
    fingerprintScore: integer("fingerprint_score").notNull().default(0),
    fingerprintJson: text("fingerprint_json").notNull().default("{}"),
    qrValid: bool("qr_valid").notNull().default(false),
    qrSiteId: text("qr_site_id"),
    photoId: text("photo_id")
      .notNull()
      .references(() => photos.id),
    verdict: text("verdict", { enum: VERIFICATIONS }).notNull(),
    reasonsJson: text("reasons_json").notNull().default("[]"),
    createdAt: createdAt(),
  },
  (t) => [
    // Nonce uniqueness is the atomic guard against double submission.
    uniqueIndex("check_events_nonce_unique").on(t.nonce),
    index("check_events_visit_idx").on(t.visitId),
    index("check_events_employee_site_time_idx").on(t.employeeId, t.siteId, t.serverTime),
  ],
);

export const CONFIRMATION_ACTIONS = ["confirm", "dispute"] as const;

export const visitConfirmations = sqliteTable(
  "visit_confirmations",
  {
    id: id(),
    visitId: text("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "cascade" }),
    action: text("action", { enum: CONFIRMATION_ACTIONS }).notNull(),
    note: text("note"),
    byUserId: text("by_user_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("visit_confirmations_visit_idx").on(t.visitId)],
);
