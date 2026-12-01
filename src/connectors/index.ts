import type { Connector } from './types';
import { internetArchive } from './internetArchive';
import { wikimediaCommons } from './wikimediaCommons';
import { openverse } from './openverse';

/** Importable connectors. To add one: create a file here, export it in this list, and add its row to catalogue/sources.json. */
export const CONNECTORS: Record<string, Connector> = Object.fromEntries([internetArchive, wikimediaCommons, openverse].map((c) => [c.id, c]));
