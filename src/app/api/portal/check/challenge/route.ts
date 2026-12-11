import { requireApiUser } from "@/lib/portal/api-auth";
import { challengeBodySchema, signChallenge, type ChallengeRecord } from "@/lib/portal/checkin";
import { requireBoundDevice } from "@/lib/portal/check-guard";
import { findActiveAssignmentForEmployee, findOpenVisit, findOpenVisitForCheckOut } from "@/lib/portal/data/visits";
import { getBindings, getDb } from "@/lib/portal/db";
import { todayPk } from "@/lib/portal/dates";
import { HttpError, handleRoute, jsonOk, parseJson } from "@/lib/portal/http";

export const dynamic = "force-dynamic";

const CHALLENGE_TTL_S = 120;

export const POST = handleRoute(async (request: Request) => {
  const user = await requireApiUser(request, "employee");
  const parsed = await parseJson(request, challengeBodySchema);
  if ("response" in parsed) return parsed.response;
  const { assignmentId, type } = parsed.data;

  const db = getDb();
  const { employeeId, deviceHash } = await requireBoundDevice(db, user);

  let siteId: string;
  let siteName: string;
  let radiusM: number;
  if (type === "in") {
    const assignment = await findActiveAssignmentForEmployee(db, assignmentId, employeeId, todayPk());
    if (!assignment) throw new HttpError(404, "assignment_not_found", "Assignment not found");
    if (await findOpenVisit(db, assignmentId)) {
      throw new HttpError(409, "visit_already_open", "You are already checked in here");
    }
    ({ siteId, siteName, radiusM } = assignment);
  } else {
    // Check-out validates against the open visit, not "active today" (overnight shifts, ended assignments).
    const open = await findOpenVisitForCheckOut(db, assignmentId, employeeId);
    if (!open) throw new HttpError(409, "no_open_visit", "You are not checked in here");
    ({ siteId, siteName, radiusM } = open);
  }

  const issuedAt = Date.now();
  const record: ChallengeRecord = { employeeId, assignmentId, siteId, type, deviceHash, issuedAt };
  const { TOKENS, SESSION_SECRET } = getBindings();
  const nonce = await signChallenge(SESSION_SECRET, record);
  // KV is an early-reject cache only; the signed token is authoritative.
  await TOKENS.put(`chal:${nonce.slice(0, 32)}`, "1", { expirationTtl: CHALLENGE_TTL_S });

  return jsonOk({ nonce, expiresAt: issuedAt + CHALLENGE_TTL_S * 1000, site: { name: siteName, radiusM } });
});
