import { requireApiUser } from "@/lib/portal/api-auth";
import { audit } from "@/lib/portal/audit";
import {
  MAX_BODY_BYTES,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_PIXELS,
  buildPhotoRecordHmacMessage,
  decideVerdict,
  median,
  parseJpegDimensions,
  photoR2Key,
  sha256Bytes,
  signPhotoRecord,
  submitFieldsSchema,
  finalVerification,
  readLimitedFormData,
  BodyTooLargeError,
  usableSamples,
  verifyChallenge,
} from "@/lib/portal/checkin";
import { currentDeviceHash } from "@/lib/portal/check-guard";
import {
  closeVisitWithCheckOut,
  createCheckInVisit,
  findActiveAssignmentForEmployee,
  findOpenVisit,
  findOpenVisitForCheckOut,
  previousPointsAtSite,
  getCheckEvent,
  type EventInsert,
  type PhotoInsert,
} from "@/lib/portal/data/visits";
import { toPkDate } from "@/lib/portal/dates";
import { getBindings, getDb } from "@/lib/portal/db";
import { scoreFingerprint } from "@/lib/portal/fingerprint";
import { haversineMeters, medianPoint } from "@/lib/portal/geo";
import { HttpError, handleRoute, jsonOk } from "@/lib/portal/http";
import { detectImageType } from "@/lib/portal/images";
import type { PhotoProcessMessage } from "@/lib/portal/jobs/photo-queue";
import { sha256Hex } from "@/lib/portal/tokens";
import { parseQrPayload, verifyQrPayload } from "@/lib/portal/qr";

export const dynamic = "force-dynamic";

function invalidChallenge(): never {
  throw new HttpError(401, "challenge_invalid", "This check-in expired or was already used. Start again.");
}

/** SPEC 5.2 step 4, in order. Rows are only written after every check has passed. */
export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "employee");

  // 1. Size gate. A missing Content-Length (chunked upload) is allowed, but the body is always
  // read through a counting stream, so the limit cannot be bypassed.
  const lengthHeader = request.headers.get("content-length");
  if (lengthHeader !== null) {
    if (!/^\d+$/.test(lengthHeader)) throw new HttpError(400, "invalid_content_length", "Invalid Content-Length");
    if (Number(lengthHeader) > MAX_BODY_BYTES) throw new HttpError(413, "photo_too_large", "Photo is too large");
  }
  let form: FormData;
  try {
    form = await readLimitedFormData(request, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof BodyTooLargeError) throw new HttpError(413, "photo_too_large", "Photo is too large");
    throw new HttpError(400, "invalid_form", "Expected multipart form data");
  }
  const fields = submitFieldsSchema.safeParse({
    nonce: form.get("nonce"),
    samples: form.get("samples"),
    qrPayload: form.get("qrPayload"),
    clientTime: form.get("clientTime") ?? "",
    motionVariance: form.get("motionVariance") ?? "",
  });
  if (!fields.success) throw fields.error;
  const { nonce, qrPayload, clientTime, motionVariance } = fields.data;
  const allSamples = fields.data.samples;
  const file = form.get("photo");
  if (!(file instanceof File)) {
    throw new HttpError(400, "validation_error", "Photo is required", { photo: ["Photo is required"] });
  }

  // 2. Photo checks first, so a bad file does not burn the challenge. Nothing is written yet.
  if (file.size > MAX_PHOTO_BYTES) throw new HttpError(413, "photo_too_large", "Photo must be 4 MB or smaller");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (detectImageType(bytes)?.mime !== "image/jpeg") {
    throw new HttpError(415, "photo_not_jpeg", "Photo must be a JPEG image");
  }
  const dims = parseJpegDimensions(bytes);
  if (!dims) throw new HttpError(415, "photo_not_jpeg", "Photo must be a valid JPEG image");
  if (dims.width * dims.height > MAX_PHOTO_PIXELS) {
    throw new HttpError(413, "photo_too_large", "Photo resolution is too high");
  }

  // 3. Challenge: self-authenticating token (signature + age). KV is an early-reject cache only,
  // so a KV miss (eventual consistency) is not an error. Replays are stopped by the unique nonce.
  const { TOKENS, FILES, PHOTO_QUEUE, PHOTO_HMAC_SECRET, SESSION_SECRET } = getBindings();
  const challenge = await verifyChallenge(SESSION_SECRET, nonce, Date.now());
  if (!challenge) invalidChallenge();
  const deviceHash = await currentDeviceHash();
  if (
    !user.employeeId ||
    challenge.employeeId !== user.employeeId ||
    !deviceHash ||
    challenge.deviceHash !== deviceHash
  ) {
    invalidChallenge();
  }
  try {
    await TOKENS.delete(`chal:${nonce.slice(0, 32)}`);
  } catch (err) {
    console.error("challenge delete failed", err);
  }
  const nonceKey = await sha256Hex(nonce);
  const type = challenge.type;
  const employeeId = challenge.employeeId;

  const db = getDb();
  const serverTime = Date.now();
  const date = toPkDate(serverTime);
  type Target = {
    assignmentId: string; siteId: string; siteName: string; siteLat: number; siteLng: number;
    radiusM: number; qrSecret: string; qrVersion: number;
  };
  let assignment: Target;
  let openVisit: Awaited<ReturnType<typeof findOpenVisitForCheckOut>> = null;
  if (type === "in") {
    const a = await findActiveAssignmentForEmployee(db, challenge.assignmentId, employeeId, date);
    if (!a || a.siteId !== challenge.siteId) throw new HttpError(404, "assignment_not_found", "Assignment not found");
    if (await findOpenVisit(db, a.assignmentId)) {
      throw new HttpError(409, "visit_already_open", "You are already checked in here");
    }
    assignment = a;
  } else {
    // Validated against the open visit, not "active today": overnight shifts and ended assignments close fine.
    openVisit = await findOpenVisitForCheckOut(db, challenge.assignmentId, employeeId);
    if (!openVisit || openVisit.visit.employeeId !== employeeId || openVisit.siteId !== challenge.siteId) {
      throw new HttpError(409, "no_open_visit", "You are not checked in here");
    }
    assignment = openVisit;
  }
  // Fewer than 3 samples is not a usable fix: treated as no GPS.
  const samples = usableSamples(allSamples);

  // 4. QR. An unparseable payload is `qr_invalid` (malformed); a parseable one for another site is `qr_wrong_site`.
  const parsedQr = parseQrPayload(qrPayload);
  const qrResult = await verifyQrPayload(qrPayload, {
    siteId: assignment.siteId,
    version: assignment.qrVersion,
    secretHex: assignment.qrSecret,
  });
  const qrOk = qrResult.ok;
  const qrSiteMatches = parsedQr ? parsedQr.siteId === assignment.siteId : true;

  // 5. GPS + fingerprint.
  const hasGps = samples.length > 0;
  let lat: number | null = null;
  let lng: number | null = null;
  let distanceM: number | null = null;
  let accuracyM: number | null = null;
  if (hasGps) {
    const m = medianPoint(samples);
    lat = m.lat;
    lng = m.lng;
    distanceM = haversineMeters(m, { lat: assignment.siteLat, lng: assignment.siteLng });
    accuracyM = median(samples.map((s) => s.accuracy));
  }
  const previous = await previousPointsAtSite(db, employeeId, assignment.siteId, 20);
  const fingerprint = scoreFingerprint({
    samples,
    motionVariance,
    previousPointsAtSite: previous,
    clientTimeMs: clientTime,
    serverTimeMs: serverTime,
  });
  const { verdict, reasons } = decideVerdict({
    qrOk,
    qrSiteMatches,
    distanceM,
    accuracyM,
    radiusM: assignment.radiusM,
    fingerprintScore: fingerprint.score,
    hasGps,
  });

  // 6. Persist: R2 first (compensated on DB failure), then one atomic D1 batch.
  const photoId = crypto.randomUUID();
  const sha256 = await sha256Bytes(bytes);
  const r2Key = photoR2Key(employeeId, serverTime, photoId);
  const hmac = await signPhotoRecord(
    PHOTO_HMAC_SECRET,
    buildPhotoRecordHmacMessage({ photoId, sha256, employeeId, takenAt: serverTime }),
  );
  const photo: PhotoInsert = {
    id: photoId,
    employeeId,
    takenAt: serverTime,
    r2Key,
    sha256,
    width: dims.width,
    height: dims.height,
    sizeBytes: bytes.length,
    hmac,
  };
  const checkEventId = crypto.randomUUID();
  const event: EventInsert = {
    id: checkEventId,
    employeeId,
    siteId: assignment.siteId,
    nonce: nonceKey,
    serverTime,
    clientTime,
    lat,
    lng,
    accuracyM,
    distanceM,
    fingerprintScore: fingerprint.score,
    fingerprintJson: JSON.stringify({ score: fingerprint.score, reasons: fingerprint.reasons, motionVariance, sampleCount: allSamples.length, samples: allSamples }),
    qrValid: qrOk,
    qrSiteId: parsedQr?.siteId ?? null,
    photoId,
    verdict,
    reasons,
  };

  await FILES.put(r2Key, bytes, { httpMetadata: { contentType: "image/jpeg" } });

  let visitId: string;
  try {
    if (type === "in") {
      visitId = crypto.randomUUID();
      await createCheckInVisit(db, { visitId, assignmentId: assignment.assignmentId, date, photo, event });
    } else {
      // openVisit is non-null here (checked above).
      const open = openVisit!.visit;
      visitId = open.id;
      const inEvent = open.checkInEventId ? await getCheckEvent(db, open.checkInEventId) : null;
      const inVerdict = inEvent?.verdict ?? "verified";
      await closeVisitWithCheckOut(db, {
        visit: { id: open.id, checkInServerTime: inEvent?.serverTime ?? serverTime, checkInVerdict: inVerdict },
        photo,
        event,
        verification: finalVerification(open.verification, inVerdict, verdict),
      });
    }
  } catch (err) {
    try {
      await FILES.delete(r2Key);
    } catch (delErr) {
      console.error("r2 cleanup failed", delErr);
    }
    throw err;
  }

  // 7. Queue (never fails the check-in), audit, respond.
  try {
    const message: PhotoProcessMessage = { type: "photo.process", photoId, checkEventId };
    await PHOTO_QUEUE.send(message);
  } catch (err) {
    console.error("photo.process enqueue failed", err);
  }
  await audit(db, {
    actorUserId: user.id,
    action: type === "in" ? "visit.check_in" : "visit.check_out",
    entityType: "visit",
    entityId: visitId,
    diff: { verdict, reasons, checkEventId, distanceM, accuracyM },
  });

  return jsonOk(
    {
      visitId,
      checkEventId,
      type,
      verdict,
      reasons,
      distanceM,
      accuracyM,
      serverTime,
      site: { name: assignment.siteName },
    },
    { status: 201 },
  );
});
