import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, desc, eq, gte, ilike, isNull, lte, sql, tables } from '@ddotsjobs/db';
import { protectedProcedure, publicProcedure, roleProcedure, router } from '../trpc.js';

const ALERT_EVENTS = ['new_notification', 'exam_date', 'rank_list', 'advice'] as const;

export const pscRouter = router({
  list: publicProcedure
    .input(
      z.object({
        status: z.string().optional(),
        department: z.string().optional(),
        q: z.string().trim().min(1).max(120).optional(),
        cursor: z.number().int().nonnegative().optional(),
        limit: z.number().int().min(1).max(50).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      const t = tables.pscNotifications;
      const conds = [isNull(t.deletedAt)];
      if (input.status) conds.push(eq(t.status, input.status));
      if (input.department) conds.push(ilike(t.departmentEn, `%${input.department}%`));
      if (input.q) conds.push(sql`${t.tsv} @@ websearch_to_tsquery('simple', ${input.q})`);

      const offset = input.cursor ?? 0;
      const rows = await ctx.db
        .select({
          id: t.id,
          categoryNo: t.categoryNumber,
          postName: t.titleEn,
          postNameMl: t.titleMl,
          department: t.departmentEn,
          totalVacancies: t.vacancies,
          applicationEnd: t.lastDateToApply,
          examDate: t.examDate,
          status: t.status,
        })
        .from(t)
        .where(and(...conds))
        .orderBy(desc(t.updatedAt))
        .limit(input.limit)
        .offset(offset);

      const nextCursor = rows.length === input.limit ? offset + input.limit : null;
      return { items: rows, nextCursor };
    }),

  getByCategory: publicProcedure
    .input(z.object({ categoryNo: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const t = tables.pscNotifications;
      const [row] = await ctx.db
        .select({
          id: t.id,
          categoryNo: t.categoryNumber,
          postName: t.titleEn,
          postNameMl: t.titleMl,
          department: t.departmentEn,
          departmentMl: t.departmentMl,
          descriptionEn: t.descriptionEn,
          descriptionMl: t.descriptionMl,
          totalVacancies: t.vacancies,
          qualificationText: t.qualificationEn,
          scaleOfPay: t.scaleOfPay,
          district: t.district,
          applicationEnd: t.lastDateToApply,
          examDate: t.examDate,
          gazetteDate: t.gazetteDate,
          status: t.status,
          sourceUrl: t.sourceUrl,
        })
        .from(t)
        .where(and(eq(t.categoryNumber, input.categoryNo), isNull(t.deletedAt)))
        .limit(1);
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Notification not found' });
      return row;
    }),

  subscribe: roleProcedure('seeker')
    .input(
      z.object({
        categoryNo: z.string().min(1),
        alertFor: z.array(z.enum(ALERT_EVENTS)).default([...ALERT_EVENTS]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const t = tables.pscSubscriptions;
      await ctx.db
        .insert(t)
        .values({
          userId: ctx.user.id,
          subscriptionType: 'category',
          subscriptionValue: input.categoryNo,
          alertFor: input.alertFor,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [t.userId, t.subscriptionValue],
          targetWhere: isNull(t.deletedAt),
          set: { alertFor: input.alertFor, isActive: true, updatedAt: new Date() },
        });
      return { success: true as const };
    }),

  unsubscribe: protectedProcedure
    .input(z.object({ categoryNo: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const t = tables.pscSubscriptions;
      await ctx.db
        .update(t)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(t.userId, ctx.user.id),
            eq(t.subscriptionValue, input.categoryNo),
            isNull(t.deletedAt),
          ),
        );
      return { success: true as const };
    }),

  myTracker: protectedProcedure.query(async ({ ctx }) => {
    const subs = tables.pscSubscriptions;
    const notif = tables.pscNotifications;
    const rows = await ctx.db
      .select({
        categoryNo: notif.categoryNumber,
        postName: notif.titleEn,
        postNameMl: notif.titleMl,
        department: notif.departmentEn,
        status: notif.status,
        examDate: notif.examDate,
        applicationEnd: notif.lastDateToApply,
        alertFor: subs.alertFor,
      })
      .from(subs)
      .innerJoin(
        notif,
        and(eq(subs.subscriptionValue, notif.categoryNumber), isNull(notif.deletedAt)),
      )
      .where(
        and(
          eq(subs.userId, ctx.user.id),
          eq(subs.subscriptionType, 'category'),
          eq(subs.isActive, true),
          isNull(subs.deletedAt),
        ),
      )
      .orderBy(desc(subs.updatedAt));
    return rows;
  }),

  examCalendar: publicProcedure.query(async ({ ctx }) => {
    const t = tables.pscNotifications;
    const rows = await ctx.db
      .select({
        id: t.id,
        categoryNo: t.categoryNumber,
        postName: t.titleEn,
        postNameMl: t.titleMl,
        examDate: t.examDate,
      })
      .from(t)
      .where(
        and(
          isNull(t.deletedAt),
          sql`${t.examDate} IS NOT NULL`,
          gte(t.examDate, sql`now()`),
          lte(t.examDate, sql`now() + interval '90 days'`),
        ),
      )
      .orderBy(t.examDate);
    return rows;
  }),

  // Mock tests
  listTests: publicProcedure
    .input(z.object({ subject: z.string().optional(), limit: z.number().int().max(50).default(20) }))
    .query(async ({ ctx, input }) => {
      const where: any[] = [eq(tables.pscMockTests.isPublished, true)];
      if (input.subject) where.push(eq(tables.pscMockTests.subject, input.subject));
      return ctx.db
        .select({ id: tables.pscMockTests.id, title: tables.pscMockTests.title, subject: tables.pscMockTests.subject, durationMinutes: tables.pscMockTests.durationMinutes, difficulty: tables.pscMockTests.difficulty, totalQuestions: tables.pscMockTests.totalQuestions })
        .from(tables.pscMockTests)
        .where(and(...where))
        .orderBy(desc(tables.pscMockTests.createdAt))
        .limit(input.limit);
    }),

  getTest: publicProcedure
    .input(z.object({ testId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [test] = await ctx.db
        .select({
          id: tables.pscMockTests.id,
          title: tables.pscMockTests.title,
          subject: tables.pscMockTests.subject,
          durationMinutes: tables.pscMockTests.durationMinutes,
          totalQuestions: tables.pscMockTests.totalQuestions,
          passScore: tables.pscMockTests.passScore,
        })
        .from(tables.pscMockTests)
        .where(and(eq(tables.pscMockTests.id, input.testId), eq(tables.pscMockTests.isPublished, true)))
        .limit(1);
      if (!test) throw new TRPCError({ code: 'NOT_FOUND' });
      return test;
    }),

  getTestQuestions: publicProcedure
    .input(z.object({ testId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [test] = await ctx.db.select().from(tables.pscMockTests).where(eq(tables.pscMockTests.id, input.testId)).limit(1);
      if (!test) throw new TRPCError({ code: 'NOT_FOUND' });
      return (test.questions as any[]).map((q, idx) => ({ index: idx, question: q.question, options: q.options }));
    }),

  submitTest: roleProcedure('seeker')
    .input(z.object({ testId: z.string().uuid(), answers: z.array(z.object({ questionIndex: z.number().int(), selectedIndex: z.number().int() })), timeSpentSeconds: z.number().int() }))
    .mutation(async ({ ctx, input }) => {
      const [test] = await ctx.db.select().from(tables.pscMockTests).where(eq(tables.pscMockTests.id, input.testId)).limit(1);
      if (!test) throw new TRPCError({ code: 'NOT_FOUND' });

      let score = 0;
      (test.questions as any[]).forEach((q, idx) => {
        const answer = input.answers.find((a) => a.questionIndex === idx);
        if (answer?.selectedIndex === q.correctIndex) score += 1;
      });

      const [attempt] = await ctx.db
        .insert(tables.pscTestAttempts)
        .values({ userId: ctx.user.id, testId: input.testId, answers: input.answers, score, totalQuestions: test.totalQuestions, timeSpentSeconds: input.timeSpentSeconds })
        .returning({ id: tables.pscTestAttempts.id });

      return { attemptId: attempt?.id, score, totalQuestions: test.totalQuestions, passed: score >= test.passScore };
    }),

  getMyAttempts: roleProcedure('seeker')
    .input(z.object({ testId: z.string().uuid().optional() }))
    .query(async ({ ctx, input }) => {
      const where: any[] = [eq(tables.pscTestAttempts.userId, ctx.user.id)];
      if (input.testId) where.push(eq(tables.pscTestAttempts.testId, input.testId));
      return ctx.db
        .select({ id: tables.pscTestAttempts.id, testId: tables.pscTestAttempts.testId, score: tables.pscTestAttempts.score, totalQuestions: tables.pscTestAttempts.totalQuestions, timeSpentSeconds: tables.pscTestAttempts.timeSpentSeconds, createdAt: tables.pscTestAttempts.createdAt })
        .from(tables.pscTestAttempts)
        .where(and(...where))
        .orderBy(desc(tables.pscTestAttempts.createdAt))
        .limit(20);
    }),

  getAttempt: roleProcedure('seeker')
    .input(z.object({ attemptId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const [attempt] = await ctx.db
        .select()
        .from(tables.pscTestAttempts)
        .where(and(eq(tables.pscTestAttempts.id, input.attemptId), eq(tables.pscTestAttempts.userId, ctx.user.id)))
        .limit(1);
      if (!attempt) throw new TRPCError({ code: 'NOT_FOUND' });

      const [test] = await ctx.db.select().from(tables.pscMockTests).where(eq(tables.pscMockTests.id, attempt.testId)).limit(1);
      return { attempt, test, questions: test?.questions };
    }),
});
