import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { and, eq, tables } from '@ddotsjobs/db';
import { roleProcedure, router } from '../trpc.js';
import { rateLimit } from '../rate-limit.js';

const emp = roleProcedure('employer');

const DISTRICTS = ['thiruvananthapuram', 'kollam', 'pathanamthitta', 'alappuzha', 'kottayam', 'idukki', 'ernakulam', 'thrissur', 'palakkad', 'malappuram', 'kozhikode', 'wayanad', 'kannur', 'kasaragod'];
const JOB_TYPES = ['fulltime', 'parttime', 'contract', 'internship'];

const validateRow = (row: Record<string, string>) => {
  const errors: string[] = [];
  if (!row.title?.trim()) errors.push('Missing title');
  if (!row.description?.trim()) errors.push('Missing description');
  if (!row.category?.trim()) errors.push('Missing category');
  if (!DISTRICTS.includes(row.district)) errors.push(`Invalid district: ${row.district}`);
  if (!JOB_TYPES.includes(row.jobType || '')) errors.push(`Invalid job type: ${row.jobType}`);
  if (row.salaryMin && isNaN(parseInt(row.salaryMin))) errors.push('Invalid salary min');
  if (row.salaryMax && isNaN(parseInt(row.salaryMax))) errors.push('Invalid salary max');
  return errors;
};

export const bulkImportRouter = router({
  validateRows: emp
    .input(
      z.object({
        rows: z.array(
          z.object({
            title: z.string(),
            description: z.string(),
            category: z.string(),
            district: z.string(),
            jobType: z.string(),
            salaryMin: z.string().optional(),
            salaryMax: z.string().optional(),
          })
        ),
      })
    )
    .query(({ input }) => {
      const results = input.rows.map((row, idx) => ({
        rowIndex: idx,
        row,
        errors: validateRow(row),
        valid: validateRow(row).length === 0,
      }));

      const valid = results.filter((r) => r.valid).length;
      return { results, validCount: valid, totalCount: input.rows.length };
    }),

  importJobs: emp
    .input(
      z.object({
        rows: z.array(
          z.object({
            title: z.string().max(160).min(1),
            description: z.string().max(4000).min(10),
            category: z.string().max(60),
            district: z.string(),
            jobType: z.string(),
            salaryMin: z.coerce.number().int().optional(),
            salaryMax: z.coerce.number().int().optional(),
          })
        ),
      })
    )
    .mutation(async ({ ctx, input }) => {
      await rateLimit(ctx.redis, `bulk_import:${ctx.user.id}`, 2, 86_400);

      const [emp] = await ctx.db
        .select()
        .from(tables.employers)
        .where(eq(tables.employers.ownerUserId, ctx.user.id))
        .limit(1);

      if (!emp) throw new TRPCError({ code: 'FORBIDDEN' });

      const toInsert = input.rows
        .filter((row) => validateRow(row).length === 0)
        .map((row) => ({
          employerId: emp.id,
          titleEn: row.title,
          descriptionEn: row.description,
          category: row.category,
          district: row.district as any,
          jobType: row.jobType as any,
          salaryMinPaise: row.salaryMin ? Math.round(row.salaryMin * 100) : null,
          salaryMaxPaise: row.salaryMax ? Math.round(row.salaryMax * 100) : null,
          isApproved: false,
          isActive: true,
        }));

      if (toInsert.length === 0) throw new TRPCError({ code: 'BAD_REQUEST', message: 'No valid rows' });

      await ctx.db.insert(tables.jobs).values(toInsert);

      return { imported: toInsert.length, total: input.rows.length };
    }),

  getTemplate: emp.query(async () => {
    return {
      headers: ['title', 'description', 'category', 'district', 'jobType', 'salaryMin', 'salaryMax'],
      example: {
        title: 'Senior Developer',
        description: 'We are looking for a senior developer with 5+ years experience',
        category: 'it',
        district: 'ernakulam',
        jobType: 'fulltime',
        salaryMin: '100000',
        salaryMax: '150000',
      },
    };
  }),
});
