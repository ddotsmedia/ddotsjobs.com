import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { desc, eq, tables } from '@ddotsjobs/db';
import { callAI, careerPathGeneratePrompt } from '@ddotsjobs/ai';
import { roleProcedure, router } from '../trpc.js';
import { rateLimit } from '../rate-limit.js';
import { assertAiEnabled } from '@/lib/site-settings';

const seekerProc = roleProcedure('seeker');

const COMMON_ROLES = [
  'Software Developer',
  'Nurse',
  'Teacher',
  'Accountant',
  'Sales Executive',
  'Data Analyst',
  'Frontend Developer',
  'Project Manager',
  'Business Analyst',
  'UX Designer',
  'HR Manager',
  'Operations Manager',
  'Graphic Designer',
  'Quality Assurance',
  'DevOps Engineer',
];

const COMMON_SKILLS = [
  'JavaScript',
  'Python',
  'React',
  'SQL',
  'Node.js',
  'AWS',
  'Docker',
  'Communication',
  'Leadership',
  'Problem Solving',
  'Time Management',
  'Excel',
  'Project Management',
  'Data Analysis',
  'JIRA',
  'Git',
  'TypeScript',
  'MongoDB',
  'REST API',
  'Testing',
];

export const careerPlanRouter = router({
  generate: seekerProc
    .input(
      z.object({
        currentRole: z.string().max(160).min(1),
        currentSkills: z.array(z.string()).min(1).max(20),
        targetRole: z.string().max(160).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertAiEnabled();
      await rateLimit(ctx.redis, `careerplan:${ctx.user.id}`, 5, 86_400);

      const [profile] = await ctx.db
        .select({
          yearsExperience: tables.seekerProfiles.totalExperienceMonths,
        })
        .from(tables.seekerProfiles)
        .where(eq(tables.seekerProfiles.userId, ctx.user.id))
        .limit(1);

      const spec = careerPathGeneratePrompt({
        currentRole: input.currentRole,
        currentSkills: input.currentSkills,
        targetRole: input.targetRole,
        yearsExperience: profile?.yearsExperience ? Math.floor(profile.yearsExperience / 12) : 0,
      });

      const { data } = await callAI({
        task: spec.task,
        prompt: spec.prompt,
        system: spec.system,
        schema: spec.schema,
      });

      return data;
    }),

  save: seekerProc
    .input(
      z.object({
        currentRole: z.string().max(160),
        currentSkills: z.array(z.string()),
        targetRole: z.string().max(160),
        planData: z.object({
          skillGaps: z.array(z.any()),
          timeline: z.array(z.any()),
          salaryProgression: z.array(z.any()),
          keralatContext: z.string(),
          recommendations: z.array(z.string()),
        }),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .insert(tables.careerPlans)
        .values({
          userId: ctx.user.id,
          currentRole: input.currentRole,
          currentSkills: input.currentSkills,
          targetRole: input.targetRole,
          planData: input.planData,
        })
        .returning({ id: tables.careerPlans.id });

      if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      return { id: row.id };
    }),

  getLatest: seekerProc.query(async ({ ctx }) => {
    const [plan] = await ctx.db
      .select()
      .from(tables.careerPlans)
      .where(eq(tables.careerPlans.userId, ctx.user.id))
      .orderBy(desc(tables.careerPlans.createdAt))
      .limit(1);

    return plan || null;
  }),

  getHistory: seekerProc.query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(tables.careerPlans)
      .where(eq(tables.careerPlans.userId, ctx.user.id))
      .orderBy(desc(tables.careerPlans.createdAt))
      .limit(10);
  }),

  suggestRoles: seekerProc.query(() => {
    return COMMON_ROLES;
  }),

  suggestSkills: seekerProc.query(() => {
    return COMMON_SKILLS;
  }),
});
