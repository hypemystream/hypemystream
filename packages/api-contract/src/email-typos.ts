// Email domain typo detection for signup. Signup doesn't send a confirmation email, so an address with a
// mistyped domain ("gmqil.com") becomes a real account that can pay but never receives a receipt or a
// password reset. The desktop form suggests the fix ("Did you mean …@gmail.com?") and the API refuses the
// short list of domains that are only ever typos, and any domain whose ending (top-level domain) isn't on
// IANA's list ("test.comn"). One copy here, shared by both.

import { IANA_TLDS_TXT } from "./iana-tlds";

// URL is built into every runtime this module runs in (Node, Electron, the browser), but this package's
// tsconfig carries no DOM or Node types, so declare the one part used. Module-scoped: it emits nothing.
declare const URL: new (input: string) => { hostname: string };

/**
 * Real, widely used mail domains. They are the suggestion targets and are never flagged themselves, which
 * keeps real look-alikes (mail.com, email.com and ymail.com are all one letter from gmail.com) safe.
 */
export const COMMON_EMAIL_DOMAINS: readonly string[] = [
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "yahoo.co.uk",
  "yahoo.fr",
  "yahoo.de",
  "yahoo.es",
  "yahoo.it",
  "ymail.com",
  "hotmail.com",
  "hotmail.co.uk",
  "hotmail.fr",
  "hotmail.it",
  "hotmail.de",
  "hotmail.es",
  "outlook.com",
  "outlook.fr",
  "outlook.de",
  "outlook.es",
  "live.com",
  "live.fr",
  "live.co.uk",
  "msn.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "gmx.com",
  "gmx.de",
  "gmx.net",
  "web.de",
  "mail.com",
  "email.com",
  "mail.ru",
  "yandex.ru",
  "naver.com",
  "qq.com",
  "comcast.net",
  "orange.fr",
  "free.fr",
  "laposte.net",
];

/**
 * Domains that are only ever a typo of a common one. Nobody has a mailbox there, so the API refuses them
 * outright (the form offers the fix first). Grown from the typos real signups have used; keep it to
 * domains no real person uses — anything merely *close* to a common domain gets a suggestion, not this.
 */
export const KNOWN_TYPO_DOMAINS: Readonly<Record<string, string>> = {
  "gamil.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmaail.com": "gmail.com",
  "gmaiil.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmal.com": "gmail.com",
  "gmali.com": "gmail.com",
  "gmial.com": "gmail.com",
  "gmiail.com": "gmail.com",
  "gmil.com": "gmail.com",
  "gmqil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.cm": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cmo": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.coom": "gmail.com",
  "gmail.copm": "gmail.com",
  "gmail.cpm": "gmail.com",
  "gmail.ocm": "gmail.com",
  "gmail.om": "gmail.com",
  "gmail.xom": "gmail.com",
  "hotmal.com": "hotmail.com",
  "hotmial.com": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "hotmaiil.com": "hotmail.com",
  "hotmaiil.co.uk": "hotmail.co.uk",
  "hotmail.con": "hotmail.com",
  "hotmail.xom": "hotmail.com",
  "outlok.com": "outlook.com",
  "outllok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahoo.om": "yahoo.com",
  "iclod.com": "icloud.com",
  "icoud.com": "icloud.com",
  "icloud.con": "icloud.com",
};

const COMMON = new Set(COMMON_EMAIL_DOMAINS);

/** Every top-level domain that exists, lowercase; IDN endings in their punycode (xn--…) form. */
const TLDS = new Set(
  IANA_TLDS_TXT.split("\n")
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith("#")),
);

/** Endings a mistyped one is corrected to: those of the common mail domains, plus .org. */
const COMMON_TLDS = [...new Set([...COMMON_EMAIL_DOMAINS.map((d) => d.slice(d.lastIndexOf(".") + 1)), "org"])];

/** The domain's last label in ASCII (an IDN ending such as ".рф" becomes "xn--p1ai"), or null if it isn't a hostname. */
function asciiTld(domain: string): string | null {
  // URL does the IDNA mapping in both Node and the browser; refuse what it would read as more than a host.
  if (/[\s/\\?#:@[\]%]/.test(domain)) return null;
  try {
    const host = new URL(`http://${domain}`).hostname;
    return host.slice(host.lastIndexOf(".") + 1);
  } catch {
    return null;
  }
}

/**
 * The ending as typed (".comn" → "comn") when the address has a domain whose top-level domain doesn't
 * exist, else null (a real ending, or nothing that looks like a domain — the email format check covers that).
 * The API refuses these; the form blocks them.
 */
export function unknownEmailTld(email: string): string | null {
  const parts = splitEmail(email);
  if (!parts) return null;
  const typed = parts.domain.slice(parts.domain.lastIndexOf(".") + 1);
  const tld = asciiTld(parts.domain);
  return tld !== null && TLDS.has(tld) ? null : typed;
}

function splitEmail(email: string): { local: string; domain: string } | null {
  const at = email.trim().lastIndexOf("@");
  if (at <= 0) return null;
  const domain = email
    .trim()
    .slice(at + 1)
    .toLowerCase();
  if (!domain) return null;
  return { local: email.trim().slice(0, at), domain };
}

/** Optimal string alignment distance (Levenshtein plus adjacent swaps, so "gamil" is one edit from "gmail"). */
function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => {
    const row = new Array<number>(cols).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

/** True when the email's domain is on the known-typo list (the API refuses these). */
export function isKnownTypoEmail(email: string): boolean {
  const parts = splitEmail(email);
  return parts !== null && Object.hasOwn(KNOWN_TYPO_DOMAINS, parts.domain);
}

export type EmailSuggestion = {
  /** The whole corrected address, the local part exactly as typed. */
  email: string;
  domain: string;
  /** The typed domain is a known typo or has an ending that doesn't exist: the API will refuse it as typed. */
  certain: boolean;
};

/**
 * The likely intended address when the domain looks like a typo of a common one, else null. A known typo
 * maps straight to its fix; an ending that doesn't exist but is one edit from exactly one common ending is
 * corrected (".comn" → ".com"); otherwise a domain one edit away from exactly one common domain is suggested.
 */
export function suggestEmailDomain(email: string): EmailSuggestion | null {
  const parts = splitEmail(email);
  if (!parts) return null;
  const { local, domain } = parts;
  if (Object.hasOwn(KNOWN_TYPO_DOMAINS, domain)) {
    const fixed = KNOWN_TYPO_DOMAINS[domain];
    return { email: `${local}@${fixed}`, domain: fixed, certain: true };
  }
  const badTld = unknownEmailTld(email);
  if (badTld !== null) {
    const near = COMMON_TLDS.filter((c) => editDistance(badTld, c) === 1);
    if (near.length !== 1 || !domain.includes(".")) return null;
    const fixed = `${domain.slice(0, domain.lastIndexOf(".") + 1)}${near[0]}`;
    return { email: `${local}@${fixed}`, domain: fixed, certain: true };
  }
  // Short domains (qq.cn, me.co) are too close to too many real ones to guess at.
  if (COMMON.has(domain) || domain.length < 7 || !domain.includes(".")) return null;
  const near = COMMON_EMAIL_DOMAINS.filter((c) => editDistance(domain, c) === 1);
  if (near.length !== 1) return null;
  return { email: `${local}@${near[0]}`, domain: near[0], certain: false };
}
