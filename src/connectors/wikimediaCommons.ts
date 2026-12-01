import { classifyLicence, initialRightsStatus } from '../lib/licences';
import { looksAdult } from '../lib/safety';
import type { Candidate, Connector } from './types';

const text = (v: any): string => String(v?.value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export const wikimediaCommons: Connector = {
  id: 'wikimedia-commons',
  async search({ query, limit }, ctx) {
    const params = new URLSearchParams({
      action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: String(limit),
      gsrsearch: `filetype:video ${query}`.trim(), prop: 'imageinfo', iiprop: 'url|size|mime|mediatype|extmetadata',
      iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Credit|ImageDescription|DateTimeOriginal|AttributionRequired|Categories',
      iiurlwidth: '320', origin: '*',
    });
    const data = await ctx.fetchJson(`https://commons.wikimedia.org/w/api.php?${params}`);
    const pages: any[] = Object.values(data?.query?.pages ?? {});
    const out: Candidate[] = []; const skipped = { adult: 0, unlicensed: 0 };
    for (const p of pages) {
      const info = p?.imageinfo?.[0]; if (!info || !p.title) continue;
      const m = info.extmetadata ?? {};
      const title = String(p.title).replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ');
      if (looksAdult(title, text(m.ImageDescription), text(m.Categories))) { skipped.adult++; continue; }
      const lic = classifyLicence(text(m.LicenseUrl));
      // Commons marks public-domain files with a short name rather than always a URL.
      const pd = /public domain|cc0|pd-/i.test(text(m.LicenseShortName)) && lic.kind === 'unknown';
      if (lic.kind === 'unknown' && !pd) { skipped.unlicensed++; continue; }
      const licence = pd ? { ...lic, name: text(m.LicenseShortName) || 'Public domain', kind: 'public-domain' as const, redistribution: true, commercial: true, restriction: undefined, url: text(m.LicenseUrl) || info.descriptionurl } : lic;
      const year = Number.parseInt(text(m.DateTimeOriginal).slice(0, 4), 10);
      const creator = text(m.Artist) || text(m.Credit) || 'Unknown';
      out.push({
        sourceId: 'wikimedia-commons', sourceRecordId: String(p.pageid ?? p.title), title, creator,
        year: Number.isFinite(year) ? year : undefined, description: text(m.ImageDescription).slice(0, 600) || title, kind: 'short',
        landingUrl: info.descriptionurl, thumbnailUrl: info.thumburl, downloadUrl: info.url,
        playbackUrl: info.descriptionurl, format: String(info.mime ?? '').split('/')[1]?.toUpperCase(),
        fileSizeMB: info.size ? Math.round((info.size / 1048576) * 10) / 10 : undefined,
        licence, rightsStatus: initialRightsStatus(licence), attribution: `${title} by ${creator}, via Wikimedia Commons (${licence.name})`, fetchedAt: ctx.now(),
      });
    }
    return { candidates: out, skipped };
  },
};
