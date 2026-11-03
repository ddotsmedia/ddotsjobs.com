import { z } from 'zod';
import { eq, desc, and, tables, sql } from '@ddotsjobs/db';
import { callAI, gulfTranslateTitlePrompt } from '@ddotsjobs/ai';
import { publicProcedure, roleProcedure, router } from '../trpc.js';
import { assertAiEnabled } from '@/lib/site-settings';

const seekerProc = roleProcedure('seeker');

export const returneeHubRouter = router({
  // Get returnee-friendly jobs
  getReturneeJobs: publicProcedure
    .input(
      z.object({
        district: z.string().optional(),
        category: z.string().optional(),
        limit: z.number().int().max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any[] = [
        eq(tables.jobs.isActive, true),
        eq(tables.jobs.isApproved, true),
        // Jobs tagged as returnee-friendly or IT/nursing related
      ];

      if (input.category) {
        where.push(eq(tables.jobs.category, input.category));
      }
      if (input.district) {
        where.push(eq(tables.jobs.district, input.district));
      }

      return ctx.db
        .select()
        .from(tables.jobs)
        .where(and(...where))
        .orderBy(desc(tables.jobs.createdAt))
        .limit(input.limit);
    }),

  // Map Gulf job title to Kerala equivalents
  mapGulfTitle: publicProcedure
    .input(
      z.object({
        gulfTitle: z.string().max(200).min(1),
        country: z.string().max(50).optional(),
        industry: z.string().max(100).optional(),
      })
    )
    .query(async ({ input }) => {
      await assertAiEnabled();

      // Check if translation exists
      const existing = await tables.db
        .select()
        .from(tables.gulfTitleTranslations)
        .where(eq(tables.gulfTitleTranslations.sourceTitle, input.gulfTitle))
        .limit(1);

      if (existing.length > 0) {
        return {
          kerala_titles: existing[0].keralaEquivalents,
          primary_title: existing[0].canonicalTitleEn,
          explanation_ml: existing[0].canonicalTitleMl || '',
          suggested_categories: existing[0].categorySlug ? [existing[0].categorySlug] : [],
          confidence: existing[0].confidenceScore || 0.8,
        };
      }

      // Call AI to translate
      const spec = gulfTranslateTitlePrompt({
        gulfTitle: input.gulfTitle,
        country: input.country || null,
        industry: input.industry || null,
        yearsExp: null,
      });

      const { data } = await callAI({
        task: spec.task,
        prompt: spec.prompt,
        system: spec.system,
        schema: spec.schema,
      });

      return data;
    }),

  // Get returnee resources (NORKA, ODEPC, etc.)
  getResources: publicProcedure.query(async () => {
    return {
      norka: [
        {
          title: 'Pravasi Welfare Fund',
          description: 'Financial assistance for Kerala migrants abroad and returnees',
          link: 'https://norka.gov.in/pravasi-welfare-fund/',
          icon: '💰',
        },
        {
          title: 'NORKA Roots',
          description: 'Job portal and welfare scheme for Gulf returnees',
          link: 'https://norka.gov.in/norka-roots/',
          icon: '🌳',
        },
        {
          title: 'Rehabilitation & Re-employment',
          description: 'Skills re-training and job placement assistance',
          link: 'https://norka.gov.in/',
          icon: '📚',
        },
      ],
      odepc: [
        {
          title: 'ODEPC Employment Exchange',
          description: 'Official employment exchange for returnees in Kerala',
          link: 'https://odepc.gov.in/',
          icon: '🏢',
        },
        {
          title: 'Self-Employment Schemes',
          description: 'Business loans and support for returnee entrepreneurs',
          link: 'https://odepc.gov.in/',
          icon: '🚀',
        },
      ],
      banks: [
        {
          title: 'Remittance Services',
          description: 'Bring back your savings with favorable exchange rates',
          link: 'https://www.rbi.org.in/',
          icon: '🏦',
        },
        {
          title: 'Returnee Loan Schemes',
          description: 'Special home loans and business credit for returnees',
          link: 'https://www.sbi.co.in/',
          icon: '🏠',
        },
      ],
    };
  }),

  // Get success stories of Gulf returnees
  getSuccessStories: publicProcedure
    .input(
      z.object({
        limit: z.number().int().max(10).default(5),
      })
    )
    .query(async ({ ctx, input }) => {
      // Fetch from community/success stories that are Gulf returnee related
      return ctx.db
        .selectDistinct()
        .from(tables.successStories)
        .where(and(eq(tables.successStories.isApproved, true), eq(tables.successStories.isFeatured, true)))
        .orderBy(desc(tables.successStories.createdAt))
        .limit(input.limit);
    }),

  // Get user's returnee profile (seeker)
  getMyProfile: seekerProc.query(async ({ ctx }) => {
    const [profile] = await ctx.db
      .select()
      .from(tables.pravasiProfiles)
      .where(eq(tables.pravasiProfiles.userId, ctx.user.id))
      .limit(1);

    const workHistory = profile
      ? await ctx.db
          .select()
          .from(tables.pravasiWorkHistory)
          .where(eq(tables.pravasiWorkHistory.pravasiProfileId, profile.id))
          .orderBy(desc(tables.pravasiWorkHistory.createdAt))
      : [];

    return { profile, workHistory };
  }),

  // Update returnee profile (seeker)
  updateProfile: seekerProc
    .input(
      z.object({
        isReturnee: z.boolean().optional(),
        currentCountry: z.string().optional(),
        returnedAt: z.string().optional(),
        totalYearsAbroad: z.number().int().min(1).max(50).optional(),
        seekingEmploymentIn: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Check if profile exists
      let profile = await ctx.db
        .select()
        .from(tables.pravasiProfiles)
        .where(eq(tables.pravasiProfiles.userId, ctx.user.id))
        .limit(1);

      if (profile.length === 0) {
        // Create profile
        const [newProfile] = await ctx.db
          .insert(tables.pravasiProfiles)
          .values({
            userId: ctx.user.id,
            isReturnee: input.isReturnee ?? false,
            currentCountry: (input.currentCountry as any) || null,
            returnedAt: input.returnedAt ? new Date(input.returnedAt) : null,
            totalYearsAbroad: input.totalYearsAbroad || null,
            seekingEmploymentIn: input.seekingEmploymentIn || [],
          })
          .returning();
        return newProfile;
      } else {
        // Update existing profile
        const updates: any = {};
        if (input.isReturnee !== undefined) updates.isReturnee = input.isReturnee;
        if (input.currentCountry) updates.currentCountry = input.currentCountry;
        if (input.returnedAt) updates.returnedAt = new Date(input.returnedAt);
        if (input.totalYearsAbroad) updates.totalYearsAbroad = input.totalYearsAbroad;
        if (input.seekingEmploymentIn) updates.seekingEmploymentIn = input.seekingEmploymentIn;

        const [updated] = await ctx.db
          .update(tables.pravasiProfiles)
          .set(updates)
          .where(eq(tables.pravasiProfiles.id, profile[0].id))
          .returning();

        return updated;
      }
    }),
});
