import type { Verification } from './lib/verification';

export type Category = 'music' | 'movie' | 'independent' | 'documentary' | 'adult' | 'tv' | 'animation' | 'educational' | 'short' | 'classic' | 'audiobook' | 'podcast';

export interface Release {
  id: string;
  title: string;
  description: string;
  category: Category;
  creator: string;
  /** ISO date, e.g. 2025-03-14 */
  releaseDate: string;
  /** e.g. MP3, FLAC, MP4 */
  format: string;
  fileSizeMB: number;
  cover?: string;
  licence: { name: string; url: string };
  source: { name: string; url?: string };
  /** Must be an https URL authorised by the rights holder or licence. */
  downloadUrl?: string;
  /** Official page to watch or listen. Used when the source allows playback but not download. */
  viewUrl?: string;
  /** Attribution line the licence requires, shown with the item. */
  attribution?: string;
  /** Source connector and the source's own id for this record. */
  sourceId?: string;
  sourceRecordId?: string;
  /** Rights, source and reviewer sign-off. Without an approved block the item is never public. */
  verification: Verification;
}
