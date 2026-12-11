import { integer, text } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

/** UUID v4 primary key, generated in app code (`crypto.randomUUID()`). */
export const id = () => text("id").primaryKey();

/** Unix epoch milliseconds. */
export const timestampMs = (name: string) => integer(name, { mode: "number" });

export const createdAt = () =>
  timestampMs("created_at")
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

/** 0/1 boolean stored as integer. */
export const bool = (name: string) => integer(name, { mode: "boolean" });

/** ISO calendar date `YYYY-MM-DD` in Asia/Karachi. */
export const isoDate = (name: string) => text(name);

/** Integer PKR. */
export const pkr = (name: string) => integer(name, { mode: "number" });
