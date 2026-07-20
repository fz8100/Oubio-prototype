const DIRTY_KEY = "oubio.crm.dirty";

function safeSessionStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Mark the CRM query caches as stale because an Oubio workspace mutation
 * has just succeeded. Consumed on the next CRM page mount so the user
 * always sees the post-mutation state when they navigate.
 */
export function markOubioCachesDirty(): void {
  const storage = safeSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(DIRTY_KEY, String(Date.now()));
  } catch {
    // sessionStorage may be full or disabled; the in-tab event listener
    // still handles the same-tab already-mounted case.
  }
}

/**
 * Read and clear the dirty flag. Returns true exactly once after a
 * workspace mutation, false otherwise.
 */
export function consumeOubioCachesDirty(): boolean {
  const storage = safeSessionStorage();
  if (!storage) return false;
  try {
    const value = storage.getItem(DIRTY_KEY);
    if (!value) return false;
    storage.removeItem(DIRTY_KEY);
    return true;
  } catch {
    return false;
  }
}
