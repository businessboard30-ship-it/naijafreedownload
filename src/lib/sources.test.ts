import { describe, expect, it } from 'vitest';
import { classifyLicence, allowsPublishing, initialRightsStatus, PUBLISHABLE_RIGHTS } from './licences';
import { looksAdult } from './safety';
import { groupWorks } from './dedupe';
import { candidateToSubmission, mergeSubmissions } from './importer';
import { verificationProblems } from './verification';
import type { Candidate } from '../connectors/types';

// FIXTURES: hand-written records, not responses captured from any live API.
const cand = (o: Partial<Candidate> = {}): Candidate => {
  const licence = classifyLicence('https://creativecommons.org/licenses/by/4.0/');
  return {
    sourceId: 'internet-archive', sourceRecordId: 'abc', title: 'The Test Film', creator: 'Jane Doe', year: 1950,
    description: 'fixture', kind: 'movie', landingUrl: 'https://archive.org/details/abc',
    downloadUrl: 'https://archive.org/download/abc/abc.mp4', licence, rightsStatus: initialRightsStatus(licence),
    fetchedAt: '2026-01-01T00:00:00Z', ...o,
  };
};

describe('licences', () => {
  it('treats CC0 and PD mark as public domain', () => {
    expect(classifyLicence('https://creativecommons.org/publicdomain/zero/1.0/').kind).toBe('public-domain');
    expect(classifyLicence('https://creativecommons.org/publicdomain/mark/1.0/').kind).toBe('public-domain');
  });
  it('allows CC BY and BY-SA, blocks NC, flags ND', () => {
    expect(allowsPublishing(classifyLicence('https://creativecommons.org/licenses/by/4.0/'))).toBe(true);
    expect(allowsPublishing(classifyLicence('https://creativecommons.org/licenses/by-sa/3.0/'))).toBe(true);
    expect(allowsPublishing(classifyLicence('https://creativecommons.org/licenses/by-nc/4.0/'))).toBe(false);
    expect(classifyLicence('https://creativecommons.org/licenses/by-nd/4.0/').restriction).toMatch(/NoDerivatives/);
  });
  it('rejects unknown or missing licences', () => {
    for (const v of ['', undefined, null, 'all rights reserved', 'https://example.com/licence']) {
      expect(allowsPublishing(classifyLicence(v))).toBe(false);
    }
  });
  it('importer never goes beyond pending-verification', () => {
    expect(initialRightsStatus(classifyLicence('https://creativecommons.org/licenses/by/4.0/'))).toBe('pending-verification');
    expect(initialRightsStatus(classifyLicence('https://creativecommons.org/licenses/by-nc/4.0/'))).toBe('restricted');
    expect(PUBLISHABLE_RIGHTS).not.toContain('pending-verification');
  });
});

describe('safety', () => {
  it('blocks adult signals and passes normal text', () => {
    expect(looksAdult('Some XXX movie')).toBe(true);
    expect(looksAdult('title', ['drama', 'NSFW'])).toBe(true);
    expect(looksAdult('A family documentary about rivers')).toBe(false);
  });
});

describe('dedupe', () => {
  it('merges same title+year+creator across sources', () => {
    const w = groupWorks([cand(), cand({ sourceId: 'wikimedia-commons', sourceRecordId: 'x' })]);
    expect(w).toHaveLength(1);
    expect(w[0].versions).toHaveLength(2);
  });
  it('never merges on title alone', () => {
    const w = groupWorks([cand(), cand({ sourceRecordId: 'y', year: 1999, creator: 'Someone Else' })]);
    expect(w).toHaveLength(2);
    expect(w[0].possibleDuplicates.length).toBe(1);
  });
});

describe('importer', () => {
  it('creates pending, unverified submissions that fail verification', () => {
    const s = candidateToSubmission(cand(), 'Internet Archive');
    expect(s.verification.reviewStatus).toBe('pending');
    expect(s.verification.sourceStatus).toBe('unverified');
    expect(verificationProblems(s.verification, s.downloadUrl ? [s.downloadUrl] : []).length).toBeGreaterThan(0);
  });
  it('does not overwrite existing submissions on re-import', () => {
    const s = candidateToSubmission(cand(), 'Internet Archive');
    const first = mergeSubmissions([], [s]);
    expect(first.added).toBe(1);
    const again = mergeSubmissions(first.merged, [s]);
    expect(again.added).toBe(0);
    expect(again.alreadyKnown).toBe(1);
  });
});
