import type { LicenceInfo, RightsStatus } from '../lib/licences';

export type MediaKind = 'movie' | 'tv' | 'documentary' | 'animation' | 'educational' | 'short' | 'classic' | 'music' | 'audiobook' | 'podcast';

/** One record as found at one source. Always keeps its original identifier and licence. */
export interface Candidate {
  sourceId: string;
  sourceRecordId: string;
  title: string;
  creator: string;
  year?: number;
  description: string;
  kind: MediaKind;
  /** The source's own page for the item (https). */
  landingUrl: string;
  thumbnailUrl?: string;
  /** Direct file URL, only when the source exposes one. */
  downloadUrl?: string;
  /** Official playback or embed page, when the file itself should not be offered. */
  playbackUrl?: string;
  format?: string;
  fileSizeMB?: number;
  licence: LicenceInfo;
  rightsStatus: RightsStatus;
  attribution?: string;
  fetchedAt: string;
}

export interface SearchParams { query: string; limit: number; page?: number }

export interface ConnectorContext {
  fetchJson: (url: string, init?: { headers?: Record<string, string> }) => Promise<any>;
  /** Credentials from the environment, e.g. { apiKey } */
  secrets: Record<string, string | undefined>;
  now: () => string;
}

/** What a connector module must provide. Registry data (catalogue/sources.json) describes the rest. */
export interface Connector {
  id: string;
  search(params: SearchParams, ctx: ConnectorContext): Promise<{ candidates: Candidate[]; skipped: { adult: number; unlicensed: number } }>;
}

export type SourceStatus = 'connected' | 'awaiting-live-verification' | 'needs-api-key' | 'needs-configuration' | 'link-only' | 'unavailable' | 'failed-verification' | 'research-only' | 'not-recommended';

/** One row of catalogue/sources.json. Adding a source = adding a row (plus a connector file if it is importable). */
export interface SourceEntry {
  id: string;
  name: string;
  website: string;
  docsUrl?: string;
  mediaTypes: string[];
  status: SourceStatus;
  enabled: boolean;
  connector?: string;
  searchEndpoint?: string;
  metadataEndpoint?: string;
  formats?: string[];
  requiresKey: boolean;
  keyEnv?: string;
  rateLimit?: string;
  downloadPermission: 'per-item' | 'none' | 'unknown';
  playbackPermission: 'per-item' | 'embed-only' | 'unknown';
  attribution?: string;
  usefulness: { score: number; notes: string };
  importLimit: number;
  syncSchedule?: string;
  evidence: 'verified-official-doc' | 'secondary' | 'not-checked';
}
