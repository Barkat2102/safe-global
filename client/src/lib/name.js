// Member name rules (must match backend/src/utils/name.js): letters + single spaces only, 2-40 characters.
export const NAME_MIN = 2;
export const NAME_MAX = 40;
const NAME_RE = /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u;

// Used while typing: silently drops digits, symbols, emoji and double spaces.
export const sanitizeName = (v) =>
  String(v ?? '').replace(/[^\p{L}\p{M} ]/gu, '').replace(/^ +/, '').replace(/ {2,}/g, ' ').slice(0, NAME_MAX);

// Returns an error text, or '' when the name is valid.
export function nameError(v) {
  const name = String(v ?? '').replace(/\s+/g, ' ').trim();
  if (!name) return 'Please enter your name.';
  if (name.length < NAME_MIN) return `Name must be at least ${NAME_MIN} letters.`;
  if (name.length > NAME_MAX) return `Name can be at most ${NAME_MAX} characters.`;
  if (!NAME_RE.test(name)) return 'Letters and spaces only (no numbers or special characters).';
  return '';
}