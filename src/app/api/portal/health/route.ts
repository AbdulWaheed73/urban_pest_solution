import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/portal/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getDb();
    const rows = await db.all<{ one: number }>(sql`select 1 as one`);
    return NextResponse.json({ ok: true, db: rows[0]?.one === 1 });
  } catch (error) {
    console.error("health check failed", error);
    return NextResponse.json({ ok: false, db: false }, { status: 503 });
  }
}
