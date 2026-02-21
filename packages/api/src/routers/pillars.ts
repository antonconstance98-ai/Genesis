import { eq, and, asc } from "drizzle-orm";
import { z } from "zod";
import { contentPillars, creatorVisions } from "@genesis/db";
import { pillarSchema } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const pillarsRouter = router({
  /**
   * List all content pillars for the current user, ordered by sortOrder.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const pillars = await ctx.db.query.contentPillars.findMany({
      where: eq(contentPillars.userId, ctx.session.user.id),
      orderBy: [asc(contentPillars.sortOrder)],
    });
    return pillars;
  }),

  /**
   * Create a new content pillar. Automatically links to the user's vision.
   */
  create: protectedProcedure
    .input(pillarSchema)
    .mutation(async ({ ctx, input }) => {
      // Find the user's vision to link the pillar
      const vision = await ctx.db.query.creatorVisions.findFirst({
        where: eq(creatorVisions.userId, ctx.session.user.id),
      });

      if (!vision) {
        throw new Error(
          "You must create a Creator Vision before adding pillars."
        );
      }

      const [pillar] = await ctx.db
        .insert(contentPillars)
        .values({
          userId: ctx.session.user.id,
          visionId: vision.id,
          name: input.name,
          description: input.description,
          keywords: input.keywords,
          color: input.color,
          sortOrder: input.sortOrder,
        })
        .returning();
      return pillar;
    }),

  /**
   * Update an existing content pillar.
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: pillarSchema.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(contentPillars)
        .set(input.data)
        .where(
          and(
            eq(contentPillars.id, input.id),
            eq(contentPillars.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a content pillar.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(contentPillars)
        .where(
          and(
            eq(contentPillars.id, input.id),
            eq(contentPillars.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),

  /**
   * Reorder pillars by updating their sortOrder values.
   */
  reorder: protectedProcedure
    .input(
      z.array(
        z.object({
          id: z.string().uuid(),
          sortOrder: z.number().int().min(0),
        })
      )
    )
    .mutation(async ({ ctx, input }) => {
      const results = await Promise.all(
        input.map(({ id, sortOrder }) =>
          ctx.db
            .update(contentPillars)
            .set({ sortOrder })
            .where(
              and(
                eq(contentPillars.id, id),
                eq(contentPillars.userId, ctx.session.user.id)
              )
            )
            .returning()
        )
      );
      return results.flat();
    }),
});
