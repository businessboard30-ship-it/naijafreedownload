/**
 * Keeps adult material out of the general importer. Conservative on purpose: when any signal
 * matches, the record is dropped and counted, never queued. The adult catalogue is separate and
 * is not written to by any importer.
 */
const BLOCK = /\b(adult|erotic\w*|porn\w*|xxx|nsfw|sex(?:ual)?\s+(?:content|scene)s?|hentai|fetish|nude|nudity|18\+)\b/i;

export function looksAdult(...fields: unknown[]): boolean {
  for (const f of fields) {
    const text = Array.isArray(f) ? f.join(' ') : typeof f === 'string' ? f : '';
    if (BLOCK.test(text)) return true;
  }
  return false;
}
