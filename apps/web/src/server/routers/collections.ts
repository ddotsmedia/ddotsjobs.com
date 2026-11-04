import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, desc, eq, tables } from '@ddotsjobs/db';
import { roleProcedure, router } from '../trpc.js';

const seekerProc = roleProcedure('seeker');

export const collectionsRouter = router({
  list: seekerProc.query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(tables.savedJobCollections)
      .where(eq(tables.savedJobCollections.userId, ctx.user.id))
      .orderBy(desc(tables.savedJobCollections.createdAt))
      .limit(20);
  }),

  create: seekerProc
    .input(z.object({ name: z.string().max(60).min(1), color: z.string().max(7).optional() }))
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .insert(tables.savedJobCollections)
        .values({ userId: ctx.user.id, name: input.name, color: input.color || '#3B82F6' })
        .returning({ id: tables.savedJobCollections.id });
      if (!row) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR' });
      return row;
    }),

  delete: seekerProc
    .input(z.object({ collectionId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(tables.savedJobCollections)
        .where(and(eq(tables.savedJobCollections.id, input.collectionId), eq(tables.savedJobCollections.userId, ctx.user.id)));
      return { success: true as const };
    }),

  addJob: seekerProc
    .input(z.object({ collectionId: z.string().uuid(), jobId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [coll] = await ctx.db
        .select()
        .from(tables.savedJobCollections)
        .where(and(eq(tables.savedJobCollections.id, input.collectionId), eq(tables.savedJobCollections.userId, ctx.user.id)))
        .limit(1);
      if (!coll) throw new TRPCError({ code: 'NOT_FOUND' });

      await ctx.db
        .insert(tables.savedJobCollectionItems)
        .values({ collectionId: input.collectionId, jobId: input.jobId })
        .onConflictDoNothing();
      return { success: true as const };
    }),

  removeJob: seekerProc
    .input(z.object({ collectionId: z.string().uuid(), jobId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(tables.savedJobCollectionItems)
        .where(and(eq(tables.savedJobCollectionItems.collectionId, input.collectionId), eq(tables.savedJobCollectionItems.jobId, input.jobId)));
      return { success: true as const };
    }),

  getJobs: seekerProc
    .input(z.object({ collectionId: z.string().uuid(), limit: z.number().int().max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      return ctx.db
        .select({ job: tables.jobs })
        .from(tables.savedJobCollectionItems)
        .innerJoin(tables.jobs, eq(tables.savedJobCollectionItems.jobId, tables.jobs.id))
        .where(eq(tables.savedJobCollectionItems.collectionId, input.collectionId))
        .orderBy(desc(tables.savedJobCollectionItems.addedAt))
        .limit(input.limit);
    }),
});
