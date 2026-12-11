import { randomToken } from "./tokens";

export const TEMP_PASSWORD_LENGTH = 12;

/** 12 alphanumeric chars with at least one letter and one digit (base64url noise `-`/`_` is dropped). */
export function generateTempPassword(): string {
  for (;;) {
    const candidate = randomToken(24).replace(/[^A-Za-z0-9]/g, "").slice(0, TEMP_PASSWORD_LENGTH);
    if (
      candidate.length === TEMP_PASSWORD_LENGTH &&
      /[A-Za-z]/.test(candidate) &&
      /\d/.test(candidate)
    ) {
      return candidate;
    }
  }
}
