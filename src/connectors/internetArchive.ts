import { classifyLicence, initialRightsStatus } from '../lib/licences';
import { looksAdult } from '../lib/safety';
import type { Candidate, Connector, MediaKind } from './types';

/** Endpoints: advancedsearch.php, /metadata/<id>, /download/<id>/<file>, /services/img/<id>. */
const VIDEO_FORMATS = ['h.264', 'mpeg4', '512kb mpeg4', 'ogg video', 'matroska'];
const first = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const strip = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

export function kindFor(subjects: unknown, collections: unknown): MediaKind {
  const text = [subjects, collections].flat().join(' ').toLowerCase();
  if (/documentar/.test(text)) return 'documentary';
  if (/animation|cartoon/.test(text)) return 'animation';
  if (/educational|prelinger|ephemera/.test(text)) return 'educational';
  if (/short/.test(text)) return 'short';
  if (/television|tv series/.test(text)) return 'tv';
  return 'classic';
}

export function pickVideoFile(files: any[]): { name: string; format: string; sizeMB: number } | undefined {
  const usable = (files ?? []).filter((f) => typeof f?.name === 'string' && typeof f?.format === 'string'
    && VIDEO_FORMATS.includes(f.format.toLowerCase()) && f.private !== 'true');
  if (!usable.length) return undefined;
  const best = [...usable].sort((a, b) => Number(b.size ?? 0) - Number(a.size ?? 0))[0];
  return { name: best.name, format: best.format, sizeMB: Math.round((Number(best.size ?? 0) / 1048576) * 10) / 10 };
}

export const internetArchive: Connector = {
  id: 'internet-archive',
  async search({ query, limit, page }, ctx) {
    const licence = 'licenseurl:(*creativecommons.org* OR *publicdomain*)';
    const q = `mediatype:movies AND ${licence}${query.trim() ? ` AND (${query.trim().replace(/[()"]/g, ' ')})` : ''}`;
    const params = new URLSearchParams({ q, rows: String(limit), page: String(page ?? 1), output: 'json' });
    for (const f of ['identifier', 'title', 'creator', 'year', 'description', 'licenseurl', 'subject', 'collection']) params.append('fl[]', f);
    const search = await ctx.fetchJson(`https://archive.org/advancedsearch.php?${params}`);
    const docs: any[] = search?.response?.docs ?? [];
    const out: Candidate[] = []; const skipped = { adult: 0, unlicensed: 0 };
    for (const d of docs) {
      const id = first(d.identifier); const title = first(d.title);
      if (!id || !title) continue;
      if (looksAdult(title, first(d.description), d.subject, d.collection)) { skipped.adult++; continue; }
      const lic = classifyLicence(first(d.licenseurl));
      if (lic.kind === 'unknown') { skipped.unlicensed++; continue; }
      const meta = await ctx.fetchJson(`https://archive.org/metadata/${encodeURIComponent(id)}`);
      const file = pickVideoFile(meta?.files ?? []);
      const year = Number.parseInt(first(d.year), 10);
      out.push({
        sourceId: 'internet-archive', sourceRecordId: id, title, creator: first(d.creator) || 'Unknown',
        year: Number.isFinite(year) ? year : undefined, description: strip(first(d.description)).slice(0, 600) || title,
        kind: kindFor(d.subject, d.collection), landingUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
        thumbnailUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
        downloadUrl: file ? `https://archive.org/download/${encodeURIComponent(id)}/${file.name.split('/').map(encodeURIComponent).join('/')}` : undefined,
        playbackUrl: `https://archive.org/details/${encodeURIComponent(id)}`,
        format: file?.format, fileSizeMB: file?.sizeMB, licence: lic, rightsStatus: initialRightsStatus(lic),
        attribution: `${title}${first(d.creator) ? ` by ${first(d.creator)}` : ''}, via Internet Archive (${lic.name})`, fetchedAt: ctx.now(),
      });
    }
    return { candidates: out, skipped };
  },
};
