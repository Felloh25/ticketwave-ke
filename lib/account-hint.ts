/**
 * Remembers on this device that the visitor already has an account, so we
 * stop showing "Sign Up" to them (even after they log out, or while they
 * still have to confirm their email).
 */
const KEY = "tw_has_account";

export function markHasAccount() {
  try { localStorage.setItem(KEY, "1"); } catch {}
}

export function hasAccountHint(): boolean {
  try { return localStorage.getItem(KEY) === "1"; } catch { return false; }
}
