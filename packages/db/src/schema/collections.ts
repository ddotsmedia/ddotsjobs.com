import { sql } from 'drizzle-orm';
import { index, pgTable, text, timestamp, uuid, varchar, uniqueIndex } from 'drizzle-orm/pg-core';
import { pk } from './_shared.js';
import { users } from './users.js';
import { jobs } from './jobs.js';

export const savedJobCollections = pgTable(
  'saved_job_collections',
  {
    id: pk(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 60 }).notNull(),
    color: varchar('color', { length: 7 }).notNull().default('#3B82F6'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [
    index('saved_collections_user_idx').on(t.userId),
    uniqueIndex('saved_collections_user_name_uq').on(t.userId, t.name).where(sql`deleted_at IS NULL`),
  ],
);

export const savedJobCollectionItems = pgTable(
  'saved_job_collection_items',
  {
    id: pk(),
    collectionId: uuid('collection_id').notNull().references(() => savedJobCollections.id, { onDelete: 'cascade' }),
    jobId: uuid('job_id').notNull().references(() => jobs.id, { onDelete: 'cascade' }),
    addedAt: timestamp('added_at', { withTimezone: true }).notNull().default(sql`now()`),
  },
  (t) => [
    index('collection_items_collection_idx').on(t.collectionId),
    uniqueIndex('collection_items_uq').on(t.collectionId, t.jobId),
  ],
);
