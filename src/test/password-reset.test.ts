import { describe, expect, it } from "vitest";

import { newPasswordForm } from "@/lib/password-reset";

describe("new password rules", () => {
  it("rejects a password shorter than 8 characters", () => {
    const result = newPasswordForm.safeParse({ password: "short12", confirm: "short12" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Use at least 8 characters");
  });

  it("rejects a confirmation that differs from the password", () => {
    const result = newPasswordForm.safeParse({ password: "long-enough-1", confirm: "long-enough-2" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("The two passwords do not match");
  });

  it("accepts two matching passwords of 8 characters or more", () => {
    expect(newPasswordForm.safeParse({ password: "12345678", confirm: "12345678" }).success).toBe(true);
  });
});
