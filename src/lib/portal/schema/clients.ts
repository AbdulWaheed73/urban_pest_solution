import { index, integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { bool, createdAt, id, isoDate, pkr, timestampMs } from "./_helpers";
import { users } from "./auth";

export const CLIENT_STATUSES = ["active", "inactive"] as const;

export const clients = sqliteTable(
  "clients",
  {
    id: id(),
    name: text("name").notNull(),
    legalName: text("legal_name"),
    address: text("address").notNull(),
    city: text("city").notNull(),
    phone: text("phone"),
    email: text("email"),
    logoKey: text("logo_key"),
    notes: text("notes"),
    status: text("status", { enum: CLIENT_STATUSES }).notNull().default("active"),
    createdAt: createdAt(),
    updatedAt: timestampMs("updated_at").notNull(),
  },
  (t) => [index("clients_status_name_idx").on(t.status, t.name)],
);

export const clientContacts = sqliteTable(
  "client_contacts",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    role: text("role"),
    phone: text("phone"),
    email: text("email"),
    isPrimary: bool("is_primary").notNull().default(false),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("client_contacts_client_idx").on(t.clientId)],
);

export const sites = sqliteTable(
  "sites",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    address: text("address").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    radiusM: integer("radius_m").notNull().default(50),
    qrSecret: text("qr_secret").notNull(),
    qrVersion: integer("qr_version").notNull().default(1),
    isActive: bool("is_active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("sites_client_idx").on(t.clientId, t.isActive)],
);

export const DOCUMENT_OWNER_TYPES = ["client", "employee"] as const;

export const documents = sqliteTable(
  "documents",
  {
    id: id(),
    ownerType: text("owner_type", { enum: DOCUMENT_OWNER_TYPES }).notNull(),
    ownerId: text("owner_id").notNull(),
    title: text("title").notNull(),
    r2Key: text("r2_key").notNull(),
    mime: text("mime").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    uploadedByUserId: text("uploaded_by_user_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("documents_owner_idx").on(t.ownerType, t.ownerId, t.createdAt)],
);

export const PAYMENT_SCHEDULE_STATUSES = ["scheduled", "partial", "paid", "overdue"] as const;

export const clientPaymentSchedules = sqliteTable(
  "client_payment_schedules",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    amount: pkr("amount").notNull(),
    dueDate: isoDate("due_date").notNull(),
    status: text("status", { enum: PAYMENT_SCHEDULE_STATUSES }).notNull().default("scheduled"),
    notes: text("notes"),
    createdAt: createdAt(),
  },
  (t) => [index("cps_client_status_due_idx").on(t.clientId, t.status, t.dueDate)],
);

export const PAYMENT_METHODS = ["cash", "bank", "cheque", "online", "other"] as const;

export const clientPayments = sqliteTable(
  "client_payments",
  {
    id: id(),
    clientId: text("client_id")
      .notNull()
      .references(() => clients.id, { onDelete: "cascade" }),
    scheduleId: text("schedule_id").references(() => clientPaymentSchedules.id, { onDelete: "set null" }),
    amount: pkr("amount").notNull(),
    paidOn: isoDate("paid_on").notNull(),
    method: text("method", { enum: PAYMENT_METHODS }).notNull(),
    reference: text("reference"),
    note: text("note"),
    recordedByUserId: text("recorded_by_user_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("client_payments_client_paid_idx").on(t.clientId, t.paidOn)],
);
