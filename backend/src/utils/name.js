import { HttpError } from './helpers.js';

// Member name rules: letters and single spaces only (any language), 2-40 characters.
// No digits, no symbols, no emoji, no leading/trailing/double spaces.
export const NAME_MIN = 2;
export const NAME_MAX = 40;
const NAME_RE = /^[\p{L}\p{M}]+(?: [\p{L}\p{M}]+)*$/u;

export function cleanName(raw) {
  const name = String(raw ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (name.length < NAME_MIN) throw new HttpError(400, `Name must be at least ${NAME_MIN} letters.`);
  if (name.length > NAME_MAX) throw new HttpError(400, `Name can be at most ${NAME_MAX} characters.`);
  if (!NAME_RE.test(name)) throw new HttpError(400, 'Name can contain letters and spaces only (no numbers or special characters).');
  return name;
}