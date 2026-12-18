/**
 * Client-side masking for live co-browse (function7 phase 10). Everything here runs in the USER's browser, before any
 * event is sent: what is not masked here reaches the officer and the recording. View As masks at the gateway; a
 * co-browse stream never passes the gateway, so this is the only place it can be done.
 *
 * Three layers (see recorder.ts):
 *  1. every input value is masked (rrweb `maskAllInputs`);
 *  2. elements marked `data-sensitive` have their text masked and `data-cobrowse-block` elements are not captured;
 *  3. free text is scanned for NRIC, e-mail, phone, postal code and long digit runs (this file).
 */

export const MASK = "***";

/** Attribute that masks the text of an element and everything inside it (supports general sensitive data and health records). */
export const SENSITIVE_SELECTOR = "[data-sensitive], [data-phi]";

/** Attribute that keeps an element out of the capture altogether (rendered as a grey block for the officer). */
export const BLOCK_SELECTOR = "[data-cobrowse-block]";

const NRIC = /\b[STFGM]\d{7}[A-Z]\b/gi;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Singapore numbers (8 digits starting 3, 6, 8 or 9), with optional +65 and a space or dash in the middle
const PHONE = /(?:\+?65[\s-]?)?\b[3689]\d{3}[\s-]?\d{4}\b/g;
const POSTAL = /\b\d{6}\b/g;
// card, bank account and similar: nine or more digits, optionally grouped
const LONG_DIGITS = /(?<![\w])\+?\d(?:[\s-]?\d){8,}\b/g;

/** Replaces sensitive-looking values in a piece of text. Safe to call on any text node. */
export function maskText(text: string): string {
  if (!text) return text;
  // order matters: the long digit runs first, so a card number is not left half-masked as phone + postal
  return text
    .replace(EMAIL, MASK)
    .replace(NRIC, MASK)
    .replace(LONG_DIGITS, MASK)
    .replace(PHONE, MASK)
    .replace(POSTAL, MASK);
}

/**
 * What rrweb calls for every text node. rrweb only calls it for nodes that match `maskTextSelector`, so the recorder
 * selects every element (`*`) and this function decides: text inside a `data-sensitive` element is replaced entirely,
 * any other text only where it looks sensitive.
 */
export function maskNodeText(text: string, element: Element | null): string {
  if (element?.closest(SENSITIVE_SELECTOR)) return text.replace(/\S/g, "*");
  return maskText(text);
}

/** rrweb option: run <see cref="maskNodeText"/> on the text of every element. */
export const MASK_ALL_TEXT_SELECTOR = "*";

/** Pages that are never captured (payment and sign-in). Configuration: pass a different list to `startSharing`. */
export const DEFAULT_EXCLUDED_PATHS: readonly string[] = ["/payment", "/checkout", "/login", "/singpass", "/callback"];

/** True when the path is, or is below, one of the excluded paths. */
export function isExcludedPath(pathname: string, excluded: readonly string[] = DEFAULT_EXCLUDED_PATHS): boolean {
  const path = pathname.toLowerCase();
  return excluded.some((entry) => {
    const prefix = entry.toLowerCase().replace(/\/+$/, "");
    return path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);
  });
}
