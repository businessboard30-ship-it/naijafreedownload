import type { Candidate } from '../connectors/types';

/** A work with every source version kept. Never merged on title alone. */
export interface Work { key: string; title: string; year?: number; creator: string; versions: Candidate[]; possibleDuplicates: string[] }

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/\b(the|a|an)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Two records join the same work only when title AND year AND creator all agree (year/creator only
 * count when both sides have them). Records with the same title but a conflicting year or creator are
 * kept apart and flagged as possible duplicates for an administrator to decide.
 */
export function groupWorks(cands: Candidate[]): Work[] {
  const works: Work[] = [];
  for (const c of cands) {
    const t = norm(c.title);
    const cr = norm(c.creator);
    const match = works.find((w) => norm(w.title) === t
      && (w.year === undefined || c.year === undefined || w.year === c.year)
      && (!norm(w.creator) || !cr || norm(w.creator) === 'unknown' || cr === 'unknown' || norm(w.creator) === cr)
      && !(w.year === undefined && c.year === undefined && norm(w.creator) !== cr && cr !== 'unknown' && norm(w.creator) !== 'unknown'));
    if (match) {
      if (!match.versions.some((v) => v.sourceId === c.sourceId && v.sourceRecordId === c.sourceRecordId)) match.versions.push(c);
      if (match.year === undefined && c.year !== undefined) match.year = c.year;
      continue;
    }
    works.push({ key: `${t}|${c.year ?? ''}|${cr}`, title: c.title, year: c.year, creator: c.creator, versions: [c], possibleDuplicates: [] });
  }
  for (const w of works) w.possibleDuplicates = works.filter((o) => o !== w && norm(o.title) === norm(w.title)).map((o) => o.key);
  return works;
}
