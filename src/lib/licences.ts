/**
 * Licence interpretation for imported records. Pure module.
 * A recognised licence is only a CLAIM from the source: a reviewer still has to confirm it.
 */
export type RightsStatus = 'verified-public-domain' | 'verified-creative-commons' | 'creator-permission' | 'pending-verification' | 'restricted';
export const RIGHTS_STATUSES: RightsStatus[] = ['verified-public-domain', 'verified-creative-commons', 'creator-permission', 'pending-verification', 'restricted'];
/** Statuses that may be published after review. */
export const PUBLISHABLE_RIGHTS: RightsStatus[] = ['verified-public-domain', 'verified-creative-commons', 'creator-permission'];

export interface LicenceInfo {
  name: string;
  url: string;
  kind: 'public-domain' | 'creative-commons' | 'unknown';
  /** What the licence claims to permit. A claim, not a verification. */
  redistribution: boolean;
  commercial: boolean;
  attributionRequired: boolean;
  shareAlike: boolean;
  /** Short reason when the claim blocks publishing on an ad-supported site. */
  restriction?: string;
}

const CC = /^https?:\/\/creativecommons\.org\/licenses\/([a-z-]+)\/([0-9.]+)\/?/i;

export function classifyLicence(rawUrl: unknown): LicenceInfo {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const none: LicenceInfo = { name: 'Unknown', url, kind: 'unknown', redistribution: false, commercial: false, attributionRequired: false, shareAlike: false, restriction: 'no recognised licence' };
  if (!url) return none;
  if (/^https?:\/\/creativecommons\.org\/publicdomain\/zero\//i.test(url)) return { name: 'CC0 1.0', url, kind: 'public-domain', redistribution: true, commercial: true, attributionRequired: false, shareAlike: false };
  if (/^https?:\/\/creativecommons\.org\/publicdomain\/mark\//i.test(url)) return { name: 'Public Domain Mark 1.0', url, kind: 'public-domain', redistribution: true, commercial: true, attributionRequired: false, shareAlike: false };
  const m = CC.exec(url);
  if (!m) return none;
  const parts = m[1].toLowerCase().split('-');
  const nc = parts.includes('nc'); const nd = parts.includes('nd'); const sa = parts.includes('sa');
  if (!parts.includes('by')) return none;
  const info: LicenceInfo = {
    name: `CC ${m[1].toUpperCase()} ${m[2]}`, url, kind: 'creative-commons',
    redistribution: true, commercial: !nc, attributionRequired: true, shareAlike: sa,
  };
  if (nc) info.restriction = 'NonCommercial: not allowed on an ad-supported site';
  else if (nd) info.restriction = 'NoDerivatives: may be shared only unmodified';
  return info;
}

/** True when the licence claim, if confirmed, would let this ad-supported site redistribute the file as-is. */
export function allowsPublishing(l: LicenceInfo): boolean {
  return l.kind !== 'unknown' && l.redistribution && l.commercial;
}

/** What the status of a freshly imported record is. Importers never go beyond 'pending-verification'. */
export function initialRightsStatus(l: LicenceInfo): RightsStatus {
  return allowsPublishing(l) ? 'pending-verification' : 'restricted';
}
