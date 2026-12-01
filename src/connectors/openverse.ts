import { classifyLicence, initialRightsStatus } from '../lib/licences';
import { looksAdult } from '../lib/safety';
import type { Candidate, Connector, MediaKind } from './types';

const kindFor = (category: unknown): MediaKind | undefined => (category === 'podcast' ? 'podcast' : category === 'music' ? 'music' : undefined);

/** Audio only: Openverse has no video. Files live at the original provider, so `url` is that provider's file. */
export const openverse: Connector = {
  id: 'openverse',
  async search({ query, limit, page }, ctx) {
    const params = new URLSearchParams({ q: query, page_size: String(limit), page: String(page ?? 1), license_type: 'commercial' });
    const headers: Record<string, string> = {};
    if (ctx.secrets.OPENVERSE_TOKEN) headers.Authorization = `Bearer ${ctx.secrets.OPENVERSE_TOKEN}`;
    const data = await ctx.fetchJson(`https://api.openverse.org/v1/audio/?${params}`, { headers });
    const out: Candidate[] = []; const skipped = { adult: 0, unlicensed: 0 };
    for (const r of data?.results ?? []) {
      const kind = kindFor(r.category); if (!kind || !r.id || !r.title) continue;
      if (looksAdult(r.title, r.tags?.map?.((t: any) => t?.name) ?? [])) { skipped.adult++; continue; }
      const lic = classifyLicence(r.license_url);
      if (lic.kind === 'unknown') { skipped.unlicensed++; continue; }
      out.push({
        sourceId: 'openverse', sourceRecordId: String(r.id), title: String(r.title), creator: String(r.creator ?? 'Unknown'),
        description: String(r.title), kind, landingUrl: String(r.foreign_landing_url ?? ''), thumbnailUrl: r.thumbnail || undefined,
        downloadUrl: typeof r.url === 'string' ? r.url : undefined, playbackUrl: String(r.foreign_landing_url ?? ''), format: r.filetype ? String(r.filetype).toUpperCase() : undefined,
        licence: lic, rightsStatus: initialRightsStatus(lic), attribution: typeof r.attribution === 'string' ? r.attribution : undefined, fetchedAt: ctx.now(),
      });
    }
    return { candidates: out.filter((c) => c.landingUrl.startsWith('https://')), skipped };
  },
};
