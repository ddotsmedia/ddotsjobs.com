import { sql } from 'drizzle-orm';
import { jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { pk } from './_shared.js';
import { users } from './users.js';

export interface SkillGap {
  skill: string;
  proficiency: 'beginner' | 'intermediate' | 'advanced';
  importanceLevel: 'nice_to_have' | 'important' | 'critical';
  learningResources: Array<{ title: string; type: 'video' | 'course' | 'article'; url: string; estimatedHours: number }>;
}

export interface TimelinePhase {
  phase: string; // "Months 1-3", "Months 4-6", etc.
  goals: string[];
  actions: string[];
  skills_to_focus: string[];
  estimated_salary: number;
}

export interface CareerPlanData {
  currentRole: string;
  currentSkills: string[];
  targetRole: string;
  skillGaps: SkillGap[];
  timeline: TimelinePhase[];
  totalMonths: number;
  salaryProgression: Array<{ phase: string; salary: number }>;
  keralatContext: string;
  recommendations: string[];
}

export const careerPlans = pgTable('career_plans', {
  id: pk(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  currentRole: text('current_role').notNull(),
  currentSkills: text('current_skills').array().notNull().default(sql`'{}'`),
  targetRole: text('target_role').notNull(),
  planData: jsonb('plan_data').$type<CareerPlanData>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().default(sql`now()`),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().default(sql`now()`),
});
