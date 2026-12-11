import { and, eq, gte, isNotNull, ne } from "drizzle-orm";
import jsQR from "jsqr";
import { decode } from "jpeg-js";
import { audit } from "./audit";
import { reDeriveAttendanceForDay } from "./attendance-hook";
import { worstVerification } from "./checkin";
import { getDb } from "./db";
import type { PhotoProcessMessage } from "./jobs/photo-queue";
import { grayscaleResize, hammingHex, phashFromGray32 } from "./phash";
import { parseQrPayload } from "./qr";
import { auditLog } from "./schema/auth";
import { checkEvents, photos, visits, type Verification } from "./schema/visits";
import { makeThumbJpeg, resizeRgba } from "./thumb";

export type ProcessOutcome = "processed" | "already_processed" | "missing" | "undecodable";

export const DUPLICATE_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;
export const DUPLICATE_MAX_DISTANCE = 6;

export interface DowngradeInput {
  currentVerdict: Verification;
  qrText: string | null;
  expectedSiteId: string;
  duplicateOf: string | null;
}

/** SPEC 5.2 step 5. Only ever downgrades verified -> flagged; flagged/rejected keep their verdict. */
export function decideDowngrade(input: DowngradeInput): { reasons: string[]; newVerdict: Verification } {
  const reasons: string[] = [];
  if (input.qrText === null) {
    reasons.push("qr_not_in_photo");
  } else {
    const parsed = parseQrPayload(input.qrText);
    if (parsed && parsed.siteId !== input.expectedSiteId) reasons.push("qr_photo_wrong_site");
  }
  if (input.duplicateOf) reasons.push(`duplicate_photo:${input.duplicateOf}`);
  const newVerdict =
    reasons.length > 0 && input.currentVerdict === "verified" ? "flagged" : input.currentVerdict;
  return { reasons, newVerdict };
}

function mergeReasons(existingJson: string, added: string[]): string[] {
  let existing: unknown;
  try {
    existing = JSON.parse(existingJson);
  } catch {
    existing = [];
  }
  const list = Array.isArray(existing) ? existing.filter((r): r is string => typeof r === "string") : [];
  for (const r of added) if (!list.includes(r)) list.push(r);
  return list;
}

function readQr(img: { width: number; height: number; data: Uint8Array }): string | null {
  const opts = { inversionAttempts: "attemptBoth" } as const;
  const clamped = new Uint8ClampedArray(img.data.buffer, img.data.byteOffset, img.data.byteLength);
  const full = jsQR(clamped, img.width, img.height, opts);
  if (full) return full.data;
  const w = Math.floor(img.width / 2);
  const h = Math.floor(img.height / 2);
  if (w < 40 || h < 40) return null;
  const half = resizeRgba(img, w, h);
  const small = jsQR(new Uint8ClampedArray(half.data), w, h, opts);
  return small ? small.data : null;
}

export async function processPhoto(
  message: PhotoProcessMessage,
  env: CloudflareEnv,
): Promise<ProcessOutcome> {
  const db = getDb(env);
  const [photo] = await db.select().from(photos).where(eq(photos.id, message.photoId)).limit(1);
  if (!photo) return "missing";
  if (photo.processedAt) return "already_processed";

  const object = await env.FILES.get(photo.r2Key);
  if (!object) {
    // Treat a missing object as unrecoverable evidence loss: record and stop.
    await db
      .update(photos)
      .set({ processError: "r2_object_missing", processedAt: Date.now() })
      .where(eq(photos.id, photo.id));
    await audit(db, {
      actorUserId: null,
      action: "photo.undecodable",
      entityType: "photo",
      entityId: photo.id,
      diff: { error: "r2_object_missing" },
    });
    return "undecodable";
  }
  const bytes = new Uint8Array(await object.arrayBuffer());

  let decoded: { width: number; height: number; data: Uint8Array };
  try {
    decoded = decode(bytes, {
      useTArray: true,
      maxMemoryUsageInMB: 64,
      maxResolutionInMP: 4,
      formatAsRGBA: true,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .update(photos)
      .set({ processError: msg.slice(0, 300), processedAt: Date.now() })
      .where(eq(photos.id, photo.id));
    await audit(db, {
      actorUserId: null,
      action: "photo.undecodable",
      entityType: "photo",
      entityId: photo.id,
      diff: { error: msg.slice(0, 300) },
    });
    return "undecodable";
  }

  const qrText = readQr(decoded);
  const hash = phashFromGray32(grayscaleResize(decoded.data, decoded.width, decoded.height, 32));
  const thumbKey = photo.r2Key.replace(/\.jpg$/, ".thumb.jpg");
  await env.FILES.put(thumbKey, makeThumbJpeg(decoded), {
    httpMetadata: { contentType: "image/jpeg" },
  });

  // Duplicate check against this employee's recent photos.
  const candidates = await db
    .select({ id: photos.id, phash: photos.phash })
    .from(photos)
    .where(
      and(
        eq(photos.employeeId, photo.employeeId),
        isNotNull(photos.phash),
        gte(photos.takenAt, Date.now() - DUPLICATE_WINDOW_MS),
        ne(photos.id, photo.id),
      ),
    );
  let duplicateOf: string | null = null;
  let best = Infinity;
  for (const c of candidates) {
    if (!c.phash || c.phash.length !== hash.length) continue;
    const d = hammingHex(hash, c.phash);
    if (d <= DUPLICATE_MAX_DISTANCE && d < best) {
      best = d;
      duplicateOf = c.id;
    }
  }

  const [event] = await db
    .select()
    .from(checkEvents)
    .where(eq(checkEvents.id, message.checkEventId))
    .limit(1);
  const [visit] = event
    ? await db.select().from(visits).where(eq(visits.id, event.visitId)).limit(1)
    : [];

  const now = Date.now();
  let downgraded = false;
  let qrMatches: boolean | null = null;
  const statements = [];

  if (event && visit) {
    const decision = decideDowngrade({
      currentVerdict: event.verdict,
      qrText,
      expectedSiteId: event.siteId,
      duplicateOf,
    });
    const parsed = qrText ? parseQrPayload(qrText) : null;
    qrMatches = parsed ? parsed.siteId === event.siteId : false;
    downgraded = decision.newVerdict !== event.verdict;
    if (decision.reasons.length > 0) {
      statements.push(
        db
          .update(checkEvents)
          .set({
            verdict: decision.newVerdict,
            reasonsJson: JSON.stringify(mergeReasons(event.reasonsJson, decision.reasons)),
          })
          .where(eq(checkEvents.id, event.id)),
      );
      statements.push(
        db
          .update(visits)
          .set({ verification: worstVerification(visit.verification, decision.newVerdict) })
          .where(eq(visits.id, visit.id)),
      );
    }
  }

  statements.push(
    db.update(photos).set({ phash: hash, thumbKey, processedAt: now }).where(eq(photos.id, photo.id)),
  );
  statements.push(
    db.insert(auditLog).values({
      id: crypto.randomUUID(),
      actorUserId: null,
      action: "photo.processed",
      entityType: "photo",
      entityId: photo.id,
      diffJson: JSON.stringify({ qrFound: qrText !== null, qrMatches, duplicateOf, downgraded }),
    }),
  );
  const [first, ...rest] = statements;
  await db.batch([first, ...rest]);

  if (visit && downgraded) await reDeriveAttendanceForDay(db, visit.employeeId, visit.date);
  return "processed";
}
