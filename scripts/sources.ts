/**
 * Media source registry and importer. Run with `npm run sources -- <command>`.
 *
 *   list                          every known source: status, enabled, discovered, last sync
 *   test <id>                     live check (needs internet): marks the source connected or failed
 *   enable <id> | disable <id>    only a connected source can be enabled
 *   set-limit <id> <n>            per-run import limit for a source
 *   discover <id|all> [--query q] [--limit n]
 *                                 search enabled source(s); results go to catalogue/submissions.json as PENDING
 *   duplicates                    pending records that share a title (possible duplicates or versions)
 *   stats                         licence and rights statistics for pending records
 *   history [id]                  import history and failure log
 *
 * Importers never publish anything and never write to public/data. Publishing needs
 * `npm run catalogue -- approve <id> ...` by a human reviewer. Nothing adult is queued.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CONNECTORS } from '../src/connectors';
import type { ConnectorContext, SourceEntry } from '../src/connectors/types';
import { groupWorks } from '../src/lib/dedupe';
import { candidateToSubmission, mergeSubmissions } from '../src/lib/importer';

const REGISTRY = 'catalogue/sources.json';
const STATE = 'catalogue/sources-state.json';
const SUBMISSIONS = 'catalogue/submissions.json';
const UA = 'NaijaFreeDownloadBot/1.0 (+https://naijafreedownload.pages.dev; media catalogue import, human-reviewed)';

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const write = (p: string, d: unknown) => writeFileSync(p, JSON.stringify(d, null, 2) + '\n');
const fail = (m: string): never => { console.error(m); process.exit(1); };
const now = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const registry = (): { sources: SourceEntry[] } => read(REGISTRY);
const state = (): { sources: Record<string, any> } => read(STATE);
const slot = (st: ReturnType<typeof state>, id: string) => (st.sources[id] ??= { discovered: 0, imported: 0, lastSync: null, lastSuccess: null, failures: [], history: [] });

function makeContext(src: SourceEntry): ConnectorContext {
  let last = 0;
  const gap = src.id === 'library-of-congress' ? 3500 : 1500;
  return {
    now,
    secrets: Object.fromEntries(Object.entries(process.env).filter(([k]) => /TOKEN|KEY|CLIENT_ID/.test(k))),
    async fetchJson(url, init) {
      const wait = last + gap - Date.now(); if (wait > 0) await sleep(wait); last = Date.now();
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json', ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(25000) });
      if (res.status === 429) throw new Error('HTTP 429 (rate limited): stop and retry later');
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
      return res.json();
    },
  };
}

const args = process.argv.slice(2);
const [cmd, arg] = args;
const flag = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };

async function runSearch(src: SourceEntry, query: string, limit: number) {
  const connector = CONNECTORS[src.connector ?? ''];
  if (!connector) fail(`${src.id} has no connector module.`);
  return connector!.search({ query, limit }, makeContext(src));
}

if (cmd === 'list' || !cmd) {
  const st = state(); const reg = registry();
  const order: Record<string, number> = { connected: 0, 'awaiting-live-verification': 1, 'needs-api-key': 2, 'needs-configuration': 3, 'link-only': 4, 'research-only': 5, 'failed-verification': 6, unavailable: 7, 'not-recommended': 8 };
  for (const s of [...reg.sources].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9) || b.usefulness.score - a.usefulness.score)) {
    const x = st.sources[s.id];
    console.log(`${s.enabled ? '[on ]' : '[off]'} ${s.id.padEnd(22)} ${s.status.padEnd(27)} score ${s.usefulness.score}  key:${s.requiresKey ? s.keyEnv && process.env[s.keyEnv] ? 'set' : 'MISSING' : 'no'}  discovered:${x?.discovered ?? 0}  lastSync:${x?.lastSuccess ?? 'never'}`);
  }
} else if (cmd === 'test') {
  const reg = registry(); const src = reg.sources.find((s) => s.id === arg);
  if (!src) fail(`Unknown source "${arg}".`);
  const st = state(); const x = slot(st, src!.id);
  try {
    if (src!.requiresKey && src!.keyEnv && !process.env[src!.keyEnv]) { src!.status = 'needs-api-key'; throw new Error(`Set ${src!.keyEnv} first.`); }
    const { candidates } = await runSearch(src!, src!.mediaTypes.includes('music') || src!.id === 'openverse' ? 'music' : 'film', 3);
    const bad = candidates.filter((c) => !c.title || !c.sourceRecordId || !c.landingUrl.startsWith('https://') || c.licence.kind === 'unknown');
    if (!candidates.length) throw new Error('Search returned no usable records. The response format may differ from the connector.');
    if (bad.length) throw new Error(`${bad.length} of ${candidates.length} records were missing required fields.`);
    src!.status = 'connected'; x.lastSuccess = now(); x.lastSync = now();
    console.log(`OK: ${candidates.length} sample records parsed. Sample: ${candidates[0].title} (${candidates[0].licence.name}).`);
  } catch (e: any) {
    if (src!.status !== 'needs-api-key') src!.status = 'failed-verification';
    x.lastSync = now(); x.failures.push({ at: now(), error: String(e.message) }); x.failures = x.failures.slice(-20);
    console.error(`FAILED: ${e.message}`); process.exitCode = 1;
  }
  write(REGISTRY, reg); write(STATE, st);
} else if (cmd === 'enable' || cmd === 'disable') {
  const reg = registry(); const src = reg.sources.find((s) => s.id === arg);
  if (!src) fail(`Unknown source "${arg}".`);
  if (cmd === 'enable' && src!.status !== 'connected') fail(`${src!.id} is "${src!.status}". Run "npm run sources -- test ${src!.id}" until it passes before enabling.`);
  src!.enabled = cmd === 'enable'; write(REGISTRY, reg); console.log(`${src!.id} ${cmd}d.`);
} else if (cmd === 'set-limit') {
  const reg = registry(); const src = reg.sources.find((s) => s.id === arg); const n = Number(args[2]);
  if (!src || !Number.isInteger(n) || n < 1 || n > 500) fail('Usage: set-limit <id> <1-500>');
  src!.importLimit = n; write(REGISTRY, reg); console.log(`${src!.id} import limit is now ${n}.`);
} else if (cmd === 'discover') {
  const reg = registry(); const st = state();
  const targets = arg === 'all' ? reg.sources.filter((s) => s.enabled && s.connector) : reg.sources.filter((s) => s.id === arg);
  if (!targets.length) fail(arg === 'all' ? 'No enabled sources. Enable a connected source first.' : `Unknown source "${arg}".`);
  const query = flag('query') ?? ''; let subs = read(SUBMISSIONS);
  for (const src of targets) {
    const x = slot(st, src.id);
    if (!src.enabled) { console.error(`${src.id}: disabled, skipped.`); continue; }
    const limit = Math.min(Number(flag('limit') ?? src.importLimit), src.importLimit);
    try {
      const { candidates, skipped } = await runSearch(src, query, limit);
      const sub = candidates.map((c) => candidateToSubmission(c, src.name));
      const { merged, added, alreadyKnown } = mergeSubmissions(subs.releases, sub);
      subs = { ...subs, releases: merged };
      x.discovered += candidates.length; x.imported += added; x.lastSync = now(); x.lastSuccess = now();
      x.history.push({ at: now(), query, found: candidates.length, queued: added, alreadyKnown, skippedAdult: skipped.adult, skippedUnlicensed: skipped.unlicensed });
      x.history = x.history.slice(-50);
      console.log(`${src.id}: ${candidates.length} found, ${added} queued for review, ${alreadyKnown} already known, ${skipped.adult} adult skipped, ${skipped.unlicensed} without a recognised licence skipped.`);
    } catch (e: any) {
      x.lastSync = now(); x.failures.push({ at: now(), error: String(e.message) }); x.failures = x.failures.slice(-20);
      console.error(`${src.id}: FAILED (${e.message})`); process.exitCode = 1;
    }
  }
  write(SUBMISSIONS, subs); write(STATE, st);
} else if (cmd === 'duplicates') {
  const subs = read(SUBMISSIONS).releases as any[]; const byTitle = new Map<string, any[]>();
  for (const s of subs) { const k = String(s.title).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); byTitle.set(k, [...(byTitle.get(k) ?? []), s]); }
  let n = 0;
  for (const [t, list] of byTitle) if (list.length > 1) { n++; console.log(`"${t}": ${list.map((s) => `${s.id} (${s.releaseDate?.slice(0, 4) || '?'}, ${s.creator}, ${s.licence?.name})`).join('  |  ')}`); }
  console.log(n ? `${n} title(s) have several records. Approve the right one(s) with: npm run catalogue -- approve <id> ...` : 'No duplicate titles in the queue.');
  void groupWorks;
} else if (cmd === 'stats') {
  const subs = read(SUBMISSIONS).releases as any[]; const c: Record<string, number> = {};
  for (const s of subs) { const k = `${s.verification?.rightsStatus ?? 'none'} / ${s.licence?.name ?? 'none'}`; c[k] = (c[k] ?? 0) + 1; }
  console.log(`${subs.length} records waiting for review`); for (const [k, v] of Object.entries(c).sort()) console.log(`  ${String(v).padStart(4)}  ${k}`);
} else if (cmd === 'history') {
  const st = state();
  for (const [id, x] of Object.entries(st.sources)) { if (arg && id !== arg) continue; console.log(`${id}: ${x.history.length} imports, ${x.failures.length} failures`); for (const h of x.history.slice(-5)) console.log('  import', JSON.stringify(h)); for (const f of x.failures.slice(-5)) console.log('  FAIL  ', f.at, f.error); }
} else fail('Commands: list | test <id> | enable <id> | disable <id> | set-limit <id> <n> | discover <id|all> | duplicates | stats | history');
