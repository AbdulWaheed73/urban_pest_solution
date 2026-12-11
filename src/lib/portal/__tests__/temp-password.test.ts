import { describe, expect, it } from "vitest";
import { generateTempPassword, TEMP_PASSWORD_LENGTH } from "../temp-password";

describe("generateTempPassword", () => {
  it("is 12 alphanumeric characters with at least one letter and one digit", () => {
    for (let i = 0; i < 500; i++) {
      const p = generateTempPassword();
      expect(p).toHaveLength(TEMP_PASSWORD_LENGTH);
      expect(p).toMatch(/^[A-Za-z0-9]{12}$/);
      expect(p).toMatch(/[A-Za-z]/);
      expect(p).toMatch(/\d/);
    }
  });
  it("is not repeated", () => {
    const set = new Set(Array.from({ length: 200 }, generateTempPassword));
    expect(set.size).toBe(200);
  });
});
