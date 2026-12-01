# Media source research report

Prepared 21 November 2026 before any connector code was written.

## How to read this report

**Evidence levels**

- **Verified (official doc):** I fetched the platform's own documentation or help page in this session and the statement below is quoted or closely paraphrased from it.
- **Secondary:** found through search results or third-party summaries only. Treat as a lead, not a fact.
- **Not checked:** named in your brief or known to exist, but I did not reach its documentation. No claims are made.

**Important limit.** My sandbox could not call these APIs directly (outbound requests to them are blocked), so I have **not** seen a live sample record from any source. Connector code is written from documented fields and tested against fixtures I labelled as fixtures. Each connector therefore starts as "awaiting live verification" in the registry. Run `npm run sources -- test <id>` from a machine with internet access, and a connector only moves to "connected" when a live response matches what the code expects.

**Rights rule that applies to every source.** A source being free to access, or an uploader attaching a licence, does not prove the item may be redistributed. The Internet Archive says this itself: it "does not make guarantees as to the copyright status of items on archive.org", and the uploader usually supplies the rights information. Every imported record therefore enters the queue as *pending verification* and is published only after a human review (`npm run catalogue -- approve`).

## Summary table

| # | Source | Media | Real files? | API | Key? | Licence quality | Recommend |
|---|--------|-------|-------------|-----|------|-----------------|-----------|
| 1 | Internet Archive | video, audio, more | Yes | Yes | No | Uploader-supplied, unreliable alone | **Connect first** |
| 2 | Wikimedia Commons | video, audio, images | Yes | Yes | No | Per-file, structured | **Connect** |
| 3 | Openverse | audio, images (no video) | Links to origin | Yes | Optional | Aggregated CC data | **Connect (audio)** |
| 4 | Library of Congress | film, audio, much more | Often | Yes | No | Per-item rights advisory | Connect, link-first |
| 5 | Europeana | cultural heritage incl. video | Links to partners | Yes | Yes | edm:rights per item | Connect after key |
| 6 | Jamendo | independent music | Yes | Yes | client_id | CC per track | Connect after key |
| 7 | Freesound | sound effects | Preview only without OAuth2 | Yes | Yes | CC per sound | Later, low priority |
| 8 | PeerTube (federated) | video | Yes | Yes | No (public) | Per-video licence field | Investigate next |
| 9 | Gutendex / Project Gutenberg | ebooks (text) | Text only | Yes | No | Public domain flag | No (not audio/video) |
| 10 | LibriVox | audiobooks | Yes | Reported | No | Public domain | Investigate next |
| 11 | NASA Images | images, video, audio | Yes | Yes | Not checked | US-government, with exceptions | Investigate next |
| 12 | US National Archives | records incl. film | Yes | Yes | Yes | Mixed | **No bulk import** (terms) |
| 13 | Blender open movies | animation | Yes | n/a | No | CC BY 3.0 | Add by hand |
| 14 | Pexels / Pixabay | stock clips | Yes | Yes | Yes | Own licence | No (not films; terms) |
| 15 | Vimeo | video | Not by API licence | Yes | Yes | Uploader-set CC | Link-only |
| 16 | YouTube | video | **No downloads** | Yes | Yes | Per-video flag | Link/embed only |
| 17 | NFB Canada | films | Streaming | Not found | n/a | Mixed | Link-only, not checked |
| 18 | BFI | films | Streaming (Player) | Not found | n/a | Mixed | Link-only, not checked |
| 19 | Prelinger Archives | ephemeral films | Yes (via IA) | via IA | No | CC per film | Via Internet Archive |
| 20 | Musopen, Free Music Archive | music | Not checked | Not checked | n/a | Not checked | Not checked |

## Detail per source

### 1. Internet Archive
- **Website:** archive.org. **Docs:** `advancedsearch.php`, `/metadata/<id>`, `/download/<id>/<file>`, `/services/img/<id>` (**verified, via a maintained API gist, not the official page**).
- **Media:** movies, audio, texts and more. **Files:** yes, listed per item in the metadata response.
- **Licence:** `licenseurl` exists and can be queried (`q=licenseurl:(*creativecommons.org*)` is the documented example). **Verified (official help):** uploaders supply rights information; the Archive makes no guarantee; many works are "non commercial use" and "with attribution".
- **Access:** no key required for reads. **Rate limits:** none published in what I read; the connector throttles itself.
- **Difficulty:** low. **Recommend:** connect first, with mandatory human rights review.

### 2. Wikimedia Commons
- **Website:** commons.wikimedia.org. **Docs:** the standard MediaWiki Action API (`action=query`, `prop=imageinfo`, `extmetadata`). **Secondary:** the Openverse catalogue handbook shows `LicenseUrl`, `LicenseShortName`, `UsageTerms`, `AttributionRequired` inside `extmetadata`.
- **Media:** images, audio, video. **Files:** yes (`imageinfo.url`). **Licence:** structured per file. **Not checked:** the official API etiquette page and numeric limits; the connector sends a descriptive User-Agent and throttles.
- **Difficulty:** low. **Recommend:** connect. Note Commons also hosts files that are free in one country but not another; review still applies.

### 3. Openverse
- **Website:** openverse.org. **Docs:** WordPress/openverse-api. **Verified (official docs):** throttling has `standard` (anyone can unlock by authenticating), `enhanced` and `exempt` tiers. **Not checked:** exact numbers, and whether anonymous calls are allowed (search results indicate they are).
- **Media:** images and audio. **No video** in what I found. It aggregates other providers, so it mostly gives links to origin files and CC licence data.
- **Recommend:** connect for audio, music and podcasts. Always re-verify at the origin.

### 4. Library of Congress
- **Docs:** loc.gov JSON/YAML API. **Verified (official):** no API key needed; **20 requests per minute** on the JSON API, blocked for 1 hour if exceeded; avoid paging past 100,000 results; keep page sizes ≤ 1,000; handle 429.
- **Licence:** items carry a rights advisory that varies widely; not all material is public domain. **Not checked:** exact field names.
- **Recommend:** connect later, treat as discovery plus link-out until rights fields are confirmed with live samples.

### 5. Europeana
- **Docs:** pro.europeana.eu. **Verified (official FAQ):** an API key is required; no throttling stated ("as often as you like"), with a request to pause between bulk calls; **metadata is CC0**, but linked media follows the item's `edm:rights` statement ("always check these fields"). **Verified (official model page):** media fields `edm:isShownBy`, `edm:object`, `edm:preview`, plus mime type and duration.
- **Recommend:** connect once you create a key. Strongest fit for European film and audiovisual heritage. Includes the European Film Gateway material that is aggregated there (**not separately checked**).

### 6. Jamendo
- **Docs:** developer.jamendo.com v3.0. **Verified (official):** register on the developer portal to get a `client_id`; read-only plan by default; apps expecting over 500,000 hits should contact Jamendo; a shared test id exists for testing only. **Not checked:** the API terms of use (section 3.3 governs commercial use). Read them before going live.
- **Recommend:** connect after you obtain a client_id and read the terms.

### 7. Freesound
- **Docs:** freesound.org/docs/api. **Verified (official):** token (API key) or OAuth2; standard limit **60 requests/minute, 2,000/day**; original-file download needs **OAuth2** and a stricter **30/minute, 500/day**; previews do not need OAuth2.
- **Recommend:** low priority (sound effects, not films or songs). If used: previews only until OAuth2 is set up.

### 8. PeerTube / Sepia Search
- **Docs:** docs.joinpeertube.org REST reference (moved to `/api-rest-reference/api.html`, which I did not read). **Secondary:** public search and licence filters exist.
- **Recommend:** investigate next: open-source, federated, per-video licence field. Videos live on many independent servers, so rights vary by instance.

### 9. Gutendex / Project Gutenberg
- **Verified (README):** no auth mentioned, `copyright` filter, JSON `formats` map; examples are text types only. The README says to run your own server. **Recommend:** not for this task (text, not audiobooks).

### 10. LibriVox
- **Secondary:** a forum thread discusses an API. **Not checked.** Recommend investigating for audiobooks (public-domain recordings of public-domain books).

### 11. NASA Images
- **Verified (official guidelines):** NASA content "generally are not subject to copyright in the United States", with exceptions: insignia and logos, third-party copyrighted material, and identifiable people for commercial use; no implied endorsement. **Not checked:** the API's key and limit rules (a PDF exists).
- **Recommend:** investigate; per-item review needed because of the exceptions.

### 12. US National Archives (NARA) catalogue
- **Verified (official):** API key required; 10,000 queries/month by default; must show a "not endorsed by NARA" notice; **must not cache or store returned content and must not scrape or bulk-download.** These terms conflict with importing records into our queue.
- **Recommend:** do **not** import. Link out only, or use their separate bulk dataset under its own terms.

### 13. Blender open movies (Big Buck Bunny, Sintel, Tears of Steel, etc.)
- **Verified (official, Tears of Steel):** Creative Commons Attribution 3.0, "free to share and show", including source footage. Other titles not individually checked.
- **Recommend:** add by hand as reviewed entries (animation category). A connector adds little.

### 14. Pexels and Pixabay
- **Verified (official):** Pexels: key required, 200 requests/hour and 20,000/month, link to Pexels expected, may not replicate core Pexels functionality. Pixabay: key required, 100 requests/60 seconds, **permanent hotlinking not allowed, systematic mass downloads not allowed**.
- **Recommend:** skip. These are stock clips, not films, and the terms restrict a catalogue like this.

### 15. Vimeo
- **Verified (official help):** uploaders set CC licences; Vimeo "cannot guarantee" the uploader has the rights; the page says nothing about downloading. **Not checked:** API licence filter details and Vimeo's API terms.
- **Recommend:** link/embed only, never a download button.

### 16. YouTube
- **Verified (official):** default quota 10,000 units/day with 100 `search.list` calls/day. **Secondary:** a `videoLicense` search filter exists. The CC flag on YouTube does not provide a download permission.
- **Recommend:** official embed/link only. Never download.

### 17 to 20. NFB Canada, BFI, Prelinger, Musopen, Free Music Archive, Open Culture
- **NFB / BFI:** searches found streaming sites and library guides, but **no public API or reuse terms**. Not checked beyond that. Official viewing links only.
- **Prelinger Archives: verified (official).** Reuse depends on the Creative Commons licence shown on each item; the site encourages download and reuse; descriptions and shot lists are jointly copyrighted by Prelinger Archives and Getty Images and may not be reproduced commercially. Available through the Internet Archive connector (use its metadata, not Prelinger's text).
- **Musopen: verified (official FAQ).** Users represent that uploads are public domain, but Musopen "cannot guarantee" it. No API or licence page found.
- **Free Music Archive, Open Culture:** not checked. Open Culture is an index of links, not a host.

### Government and university archives, Africa and Asia
My searches found guides, not usable open APIs, for African film collections (colonial film archives, SOAS and Columbia guides). I found no verified open-access video API for a national film archive in Africa or Asia. I will not invent one. If you know a specific archive, send me its URL and I will assess it.

## Recommended build order
1. Internet Archive, 2. Wikimedia Commons, 3. Openverse (audio): built in this change, awaiting live verification.
4. Europeana, 5. Jamendo: need keys from you.
6. Library of Congress, PeerTube, LibriVox, NASA: research live samples first.
7. Vimeo, YouTube: link/embed only.
8. Not connected: NARA (terms), Pexels/Pixabay (terms and scope), Gutendex (text).
