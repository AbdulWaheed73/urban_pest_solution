/** Human labels for verdict / fingerprint reason codes (SPEC 5.2, 5.3, queue consumer). Pure, no server imports. */

const LABELS: Record<string, string> = {
  // checkin.ts verdict reasons
  qr_invalid: "QR code invalid",
  qr_wrong_site: "QR is for another site",
  outside_radius: "Outside site radius",
  poor_accuracy: "Poor GPS accuracy",
  fingerprint: "Suspicious GPS pattern",
  no_gps: "No GPS reading",
  // fingerprint.ts reasons
  identical_samples: "Identical GPS samples",
  identical_accuracy: "Identical accuracy values",
  round_accuracy: "Round-number accuracy",
  implausible_accuracy: "Implausibly precise GPS",
  no_altitude_speed_heading: "No altitude, speed or heading",
  no_motion: "No device motion",
  repeat_of_previous_fix: "Same fix as an earlier check-in",
  clock_skew: "Phone clock out of sync",
  // photo queue reasons
  qr_not_in_photo: "QR not found in photo",
  qr_photo_wrong_site: "Photo QR is for another site",
};

const DUPLICATE_PREFIX = "duplicate_photo";

/** Short English for a reason code. `duplicate_photo:<id>` and unknown codes fall back gracefully. */
export function reasonLabel(code: string): string {
  const known = LABELS[code];
  if (known) return known;
  if (code === DUPLICATE_PREFIX || code.startsWith(`${DUPLICATE_PREFIX}:`)) return "Duplicate of an earlier photo";
  const words = code.replace(/[_:]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "Unknown reason";
}

/** Photo id referenced by `duplicate_photo:<id>`, or null. */
export function duplicatePhotoId(code: string): string | null {
  return code.startsWith(`${DUPLICATE_PREFIX}:`) ? code.slice(DUPLICATE_PREFIX.length + 1) || null : null;
}

export const KNOWN_REASON_CODES = Object.keys(LABELS);

/** Parses a `reasons_json` column; tolerates garbage. */
export function parseReasons(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Union preserving first-seen order. */
export function unionReasons(...lists: string[][]): string[] {
  return [...new Set(lists.flat())];
}
