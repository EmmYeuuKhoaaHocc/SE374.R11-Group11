const NOTICE_KEY = "neuroscan.viewAsEnded";
const RELOAD_KEY = "neuroscan.viewAsEndedReloadAt";

/** A reload this soon after the previous one means the ended signal is repeating: stop instead of looping. */
const RELOAD_GUARD_MS = 10_000;
/** A notice older than this belongs to a page the user already left. */
const NOTICE_MAX_AGE_MS = 60_000;

/** The part of `sessionStorage` used here (injectable so it can be tested without a browser). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null; // blocked storage: the notice and the guard are conveniences only
  }
}

function read(storage: KeyValueStorage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(storage: KeyValueStorage | null, key: string, value: string | null) {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // ignore
  }
}

/**
 * The View As session is over (the gateway answered 401 SUPPORT_SESSION_ENDED, or the countdown reached zero). A full
 * reload makes the app load as the officer again; the notice is shown after it, because a reload clears any toast.
 * Returns false when it did not reload because it just did (the signal keeps coming back).
 */
export function reloadAfterSessionEnded(
  reload: () => void = () => globalThis.location.reload(),
  storage: KeyValueStorage | null = defaultStorage(),
): boolean {
  const last = Number(read(storage, RELOAD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_GUARD_MS) return false;

  write(storage, RELOAD_KEY, String(Date.now()));
  write(storage, NOTICE_KEY, String(Date.now()));
  reload();
  return true;
}

/** True once after a reload caused by `reloadAfterSessionEnded`: the app should say the session ended. */
export function consumeSessionEndedNotice(storage: KeyValueStorage | null = defaultStorage()): boolean {
  const at = Number(read(storage, NOTICE_KEY) ?? 0);
  write(storage, NOTICE_KEY, null);
  return at > 0 && Date.now() - at < NOTICE_MAX_AGE_MS;
}
