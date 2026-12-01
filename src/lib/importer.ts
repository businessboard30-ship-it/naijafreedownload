import type { Candidate } from '../connectors/types';
import type { Release } from '../types';

export type Submission = Omit<Release, 'releaseDate' | 'downloadUrl'> & { releaseDate: string; downloadUrl?: string; sourceRecords?: { sourceId: string; sourceRecordId: string }[] };

/** Stable id for a source record. */
export const submissionId = (sourceId: string, recordId: string) => `${sourceId}:${recordId}`;

/**
 * Turns a candidate into a PENDING submission. It is never approved or verified here: reviewStatus is
 * "pending", sourceStatus is "unverified" and rightsStatus stays what the importer could justify
 * ("pending-verification" or "restricted"). A reviewer completes the missing fields and approves.
 */
export function candidateToSubmission(c: Candidate, sourceName: string): Submission {
  return {
    id: submissionId(c.sourceId, c.sourceRecordId), title: c.title, description: c.description, category: c.kind,
    creator: c.creator, releaseDate: c.year ? `${c.year}-01-01` : '', format: c.format ?? (c.downloadUrl ? 'FILE' : 'Link'),
    fileSizeMB: c.fileSizeMB ?? 0, cover: c.thumbnailUrl?.startsWith('https://') ? c.thumbnailUrl : undefined,
    licence: { name: c.licence.name, url: c.licence.url }, source: { name: sourceName, url: c.landingUrl },
    downloadUrl: c.downloadUrl, viewUrl: c.playbackUrl, attribution: c.attribution, sourceId: c.sourceId, sourceRecordId: c.sourceRecordId,
    verification: {
      rightsBasis: c.licence.kind === 'public-domain' ? 'public-domain' : 'licensed', rightsStatus: c.rightsStatus, claimedLicenceUrl: c.licence.url,
      officialUrl: c.landingUrl, sourceStatus: 'unverified', reviewStatus: 'pending', reviewedBy: '', reviewedAt: '',
      notes: 'Imported automatically. Rights must be confirmed by a reviewer before approval.',
    },
  };
}

/** Adds new submissions, never overwriting an existing one (so reviewer edits and decisions survive re-imports). */
export function mergeSubmissions(existing: { id: string }[], incoming: Submission[]): { merged: any[]; added: number; alreadyKnown: number } {
  const known = new Set(existing.map((e) => e.id));
  const fresh = incoming.filter((s) => !known.has(s.id));
  return { merged: [...existing, ...fresh], added: fresh.length, alreadyKnown: incoming.length - fresh.length };
}
