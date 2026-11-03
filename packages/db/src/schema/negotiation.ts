import { sql } from 'drizzle-orm';
import { integer, jsonb, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { pk } from './_shared.js';
import { users } from './users.js';

export interface NegotiationMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export const negotiationSessions = pgTable('negotiation_sessions', {
  id: pk(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  jobTitle: text('job_title').notNull(),
  currentOffer: integer('current_offer').notNull(),
  targetSalary: integer('target_salary').notNull(),
  experienceYears: integer('experience_years').notNull(),
  conversation: jsonb('conversation').$type<NegotiationMessage[]>().notNull().default([]),
  outcome: varchar('outcome', { length: 40 }), // 'negotiating', 'concluded', 'rejected'
  finalSalary: integer('final_salary'),
  sessionNotes: text('session_notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});
