import { z } from "zod";

/** The one password rule, shared by sign-up and password reset. */
export const passwordRule = z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters");

export const emailRule = z.string().trim().email("Enter a valid email address").max(255);

export const newPasswordForm = z
  .object({ password: passwordRule, confirm: z.string() })
  .refine((form) => form.password === form.confirm, {
    message: "The two passwords do not match",
    path: ["confirm"],
  });

// A new password may only be set in a tab that was opened from a reset email. The mark
// lives in the tab's own storage so it survives a reload but never reaches another tab.
const RECOVERY_KEY = "zaf-password-recovery";

function tabStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function markRecovery() {
  try {
    tabStorage()?.setItem(RECOVERY_KEY, "1");
  } catch {
    // Storage is full or blocked: the person simply asks for a new link.
  }
}

export function isRecovery() {
  return tabStorage()?.getItem(RECOVERY_KEY) === "1";
}

export function endRecovery() {
  tabStorage()?.removeItem(RECOVERY_KEY);
}

/** Run as the app starts, before the sign-in library removes the link's details from the address. */
export function noteRecoveryLink() {
  if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) markRecovery();
}
