import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { relations } from './schema/relations.js';

export type Database = NodePgDatabase<typeof relations>;
