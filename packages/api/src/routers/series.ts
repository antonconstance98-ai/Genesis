import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { signatureSeries } from "@genesis/db";
import { signatureSeriesSchema } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const seriesRouter = router({
  /**
   * List all signature series for the current user.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const series = await ctx.db.query.signatureSeries.findMany({
      where: eq(signatureSeries.userId, ctx.session.user.id),
      with: {
        pillar: true,
      },
    });
    return series;
  }),

  /**
   * Create a new signature series.
   */
  create: protectedProcedure
    .input(signatureSeriesSchema)
    .mutation(async ({ ctx, input }) => {
      const [created] = await ctx.db
        .insert(signatureSeries)
        .values({
          userId: ctx.session.user.id,
          name: input.name,
          cadence: input.cadence,
          pillarId: input.pillarId,
          mission: input.mission,
        })
        .returning();
      return created;
    }),

  /**
   * Update an existing signature series.
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: signatureSeriesSchema.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(signatureSeries)
        .set(input.data)
        .where(
          and(
            eq(signatureSeries.id, input.id),
            eq(signatureSeries.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a signature series.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(signatureSeries)
        .where(
          and(
            eq(signatureSeries.id, input.id),
            eq(signatureSeries.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),
});
