import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, desc, eq, tables } from '@ddotsjobs/db';
import { callAI, salaryNegotiationPrompt, salaryBenchmarkDetailPrompt } from '@ddotsjobs/ai';
import { roleProcedure, router } from '../trpc.js';
import { rateLimit } from '../rate-limit.js';
import { assertAiEnabled } from '@/lib/site-settings';

const seekerProc = roleProcedure('seeker');

export const negotiationRouter = router({
  start: seekerProc
    .input(
      z.object({
        jobTitle: z.string().max(160).min(1),
        currentOffer: z.number().int().positive(),
        targetSalary: z.number().int().positive(),
        experienceYears: z.number().int().min(0).max(70),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertAiEnabled();
      await rateLimit(ctx.redis, `negotiation:${ctx.user.id}`, 5, 86_400);

      const [row] = await ctx.db
        .insert(tables.negotiationSessions)
        .values({
          userId: ctx.user.id,
          jobTitle: input.jobTitle,
          currentOffer: input.currentOffer,
          targetSalary: input.targetSalary,
          experienceYears: input.experienceYears,
          outcome: 'negotiating',
        })
        .returning({ id: tables.negotiationSessions.id });

      if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      return { sessionId: row.id };
    }),

  chat: seekerProc
    .input(
      z.object({
        sessionId: z.string().uuid(),
        userMessage: z.string().max(500).min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await assertAiEnabled();
      await rateLimit(ctx.redis, `negotiation_chat:${ctx.user.id}`, 20, 86_400);

      const [session] = await ctx.db
        .select()
        .from(tables.negotiationSessions)
        .where(and(eq(tables.negotiationSessions.id, input.sessionId), eq(tables.negotiationSessions.userId, ctx.user.id)))
        .limit(1);

      if (!session) throw new TRPCError({ code: 'NOT_FOUND' });
      if (session.outcome !== 'negotiating') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Session already concluded' });

      const conversation = (session.conversation as Array<{ role: string; content: string }>) || [];

      // Get AI response
      const spec = salaryNegotiationPrompt({
        jobTitle: session.jobTitle,
        currentOffer: session.currentOffer,
        targetSalary: session.targetSalary,
        experienceYears: session.experienceYears,
        previousMessages: conversation,
        userMessage: input.userMessage,
      });

      const { data } = await callAI({
        task: spec.task,
        prompt: spec.prompt,
        system: spec.system,
        schema: spec.schema,
      });

      // Update conversation
      const newConversation = [
        ...conversation,
        { role: 'user' as const, content: input.userMessage, timestamp: new Date().toISOString() },
        { role: 'assistant' as const, content: data.response, timestamp: new Date().toISOString() },
      ];

      let newOutcome = session.outcome;
      if (data.negotiationPhase === 'conclusion') {
        newOutcome = 'concluded';
      }

      const [updated] = await ctx.db
        .update(tables.negotiationSessions)
        .set({
          conversation: newConversation,
          outcome: newOutcome,
          finalSalary: data.suggestedFinalSalary,
          updatedAt: new Date(),
        })
        .where(eq(tables.negotiationSessions.id, input.sessionId))
        .returning();

      return {
        response: data.response,
        phase: data.negotiationPhase,
        suggestedFinalSalary: data.suggestedFinalSalary,
        isConluded: newOutcome === 'concluded',
      };
    }),

  getSalaryBenchmark: seekerProc
    .input(
      z.object({
        jobTitle: z.string().max(160).min(1),
        experienceYears: z.number().int().min(0).max(70),
      })
    )
    .query(async ({ input }) => {
      await assertAiEnabled();

      // Get user's district if available (use default as fallback)
      const spec = salaryBenchmarkDetailPrompt({
        jobTitle: input.jobTitle,
        district: 'Kerala',
        experienceYears: input.experienceYears,
      });

      try {
        const { data } = await callAI({
          task: spec.task,
          prompt: spec.prompt,
          system: spec.system,
          schema: spec.schema,
        });
        return data;
      } catch {
        // Fallback data if AI call fails
        return {
          min: 25000,
          max: 75000,
          median: 45000,
          gulfEquivalent: 65000,
          confidence: 'low' as const,
          notes: 'Market data unavailable. Please consult with HR professionals for accurate information.',
        };
      }
    }),

  getSession: seekerProc.input(z.object({ sessionId: z.string().uuid() })).query(async ({ ctx, input }) => {
    const [session] = await ctx.db
      .select()
      .from(tables.negotiationSessions)
      .where(and(eq(tables.negotiationSessions.id, input.sessionId), eq(tables.negotiationSessions.userId, ctx.user.id)))
      .limit(1);

    return session || null;
  }),

  getHistory: seekerProc.query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(tables.negotiationSessions)
      .where(eq(tables.negotiationSessions.userId, ctx.user.id))
      .orderBy(desc(tables.negotiationSessions.createdAt))
      .limit(10);
  }),
});
