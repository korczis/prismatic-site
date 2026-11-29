// The text guard every mined sentence passes before it may reach the public site. The platform's
// repository is private and its prose was written for insiders, so a mined field is published
// only when it carries none of:
//   - a denylisted name (scripts/lib/nda.mjs), the clients and subjects of the platform's cases;
//   - an e-mail address, an IPv4 address or a private host name;
//   - an 8-digit number standing alone: the shape of a Czech company id (IČO), which names a
//     company as surely as its name does;
//   - a local filesystem path (/Users/..., /home/..., ~/...).
// A field that fails is dropped whole, never edited, and counted; the count is published, the
// reason and the text are not.
import { compileDenylist } from './nda.mjs';

export const PATTERNS = [
  ['email', /[\w.+-]+@[\w-]+\.[\w.-]+/],
  ['ipv4', /\b(?:\d{1,3}\.){3}\d{1,3}\b/],
  ['company-id', /(?<![\d.,])\d{8}(?![\d.,])/],
  ['local-path', /(?:\/Users\/|\/home\/|~\/)[\w.-]/],
  ['private-host', /\b[\w-]+\.(?:local|internal|lan)\b|tailscale|\.ts\.net\b/i],
];

export function createGuard(names) {
  const denied = compileDenylist(names);
  let dropped = 0;
  // -> the text when it is safe to publish, null when it is not.
  const pass = (text) => {
    if (text == null || text === '') return text ?? null;
    const bad = denied(text) || PATTERNS.some(([, re]) => re.test(text));
    if (bad) { dropped += 1; return null; }
    return text;
  };
  return { pass, dropped: () => dropped };
}
