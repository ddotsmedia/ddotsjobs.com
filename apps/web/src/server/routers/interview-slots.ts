import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, desc, eq, gte, lte, tables } from '@ddotsjobs/db';
import { roleProcedure, router } from '../trpc.js';

export const interviewSlotsRouter = router({
  proposeSlots: roleProcedure('employer')
    .input(
      z.object({
        applicationId: z.string().uuid(),
        slots: z
          .array(z.object({ startsAt: z.string().datetime(), endsAt: z.string().datetime(), notes: z.string().optional() }))
          .max(5),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [app] = await ctx.db
        .select()
        .from(tables.applications)
        .where(eq(tables.applications.id, input.applicationId))
        .limit(1);

      if (!app || app.employer_id !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });

      const toInsert = input.slots.map((slot) => ({
        applicationId: input.applicationId,
        employerId: ctx.user.id,
        startsAt: new Date(slot.startsAt),
        endsAt: new Date(slot.endsAt),
        status: 'open' as const,
        notes: slot.notes,
      }));

      await ctx.db.insert(tables.interviewSlots).values(toInsert);
      return { success: true as const };
    }),

  bookSlot: roleProcedure('seeker')
    .input(z.object({ slotId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [slot] = await ctx.db.select().from(tables.interviewSlots).where(eq(tables.interviewSlots.id, input.slotId)).limit(1);

      if (!slot) throw new TRPCError({ code: 'NOT_FOUND' });
      if (slot.status !== 'open') throw new TRPCError({ code: 'BAD_REQUEST', message: 'Slot not available' });

      const [app] = await ctx.db.select().from(tables.applications).where(eq(tables.applications.id, slot.applicationId)).limit(1);

      if (!app || app.user_id !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });

      await ctx.db
        .update(tables.interviewSlots)
        .set({ status: 'booked', bookedBy: ctx.user.id, updatedAt: new Date() })
        .where(eq(tables.interviewSlots.id, input.slotId));

      // Move application to interview stage
      await ctx.db
        .update(tables.applications)
        .set({ stage: 'interview', updatedAt: new Date() })
        .where(eq(tables.applications.id, slot.applicationId));

      return { success: true as const };
    }),

  cancelSlot: roleProcedure('seeker')
    .input(z.object({ slotId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [slot] = await ctx.db.select().from(tables.interviewSlots).where(eq(tables.interviewSlots.id, input.slotId)).limit(1);

      if (!slot) throw new TRPCError({ code: 'NOT_FOUND' });

      const [app] = await ctx.db.select().from(tables.applications).where(eq(tables.applications.id, slot.applicationId)).limit(1);

      if (!app || app.user_id !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });

      await ctx.db
        .update(tables.interviewSlots)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(tables.interviewSlots.id, input.slotId));

      return { success: true as const };
    }),

  getMySlots: roleProcedure('seeker').query(async ({ ctx }) => {
    return ctx.db
      .select()
      .from(tables.interviewSlots)
      .innerJoin(tables.applications, eq(tables.interviewSlots.applicationId, tables.applications.id))
      .where(and(eq(tables.applications.user_id, ctx.user.id), gte(tables.interviewSlots.startsAt, new Date())))
      .orderBy(tables.interviewSlots.startsAt)
      .limit(20);
  }),

  getEmployerSlots: roleProcedure('employer')
    .input(z.object({ applicationId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [app] = await ctx.db
        .select()
        .from(tables.applications)
        .where(eq(tables.applications.id, input.applicationId))
        .limit(1);

      if (!app || app.employer_id !== ctx.user.id) throw new TRPCError({ code: 'FORBIDDEN' });

      return ctx.db
        .select()
        .from(tables.interviewSlots)
        .where(eq(tables.interviewSlots.applicationId, input.applicationId))
        .orderBy(tables.interviewSlots.startsAt);
    }),
});
