import { eq } from "drizzle-orm";
import { z } from "zod";
import { creatorVisions, contentPillars, visionReviews } from "@genesis/db";
import { creatorVisionSchema } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const creatorVisionRouter = router({
  /**
   * Get the current user's creator vision with content pillars.
   */
  get: protectedProcedure.query(async ({ ctx }) => {
    const vision = await ctx.db.query.creatorVisions.findFirst({
      where: eq(creatorVisions.userId, ctx.session.user.id),
      with: {
        contentPillars: {
          orderBy: (pillars, { asc }) => [asc(pillars.sortOrder)],
        },
      },
    });
    return vision ?? null;
  }),

  /**
   * Upsert the creator vision. Creates if none exists, updates if one does.
   */
  update: protectedProcedure
    .input(creatorVisionSchema)
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.query.creatorVisions.findFirst({
        where: eq(creatorVisions.userId, ctx.session.user.id),
      });

      if (existing) {
        const [updated] = await ctx.db
          .update(creatorVisions)
          .set({
            coreMessage: input.coreMessage,
            avatar: input.avatar,
            uniqueness: input.uniqueness,
            monetizationStage: input.monetizationStage,
            brandVoice: input.brandVoice,
          })
          .where(eq(creatorVisions.id, existing.id))
          .returning();
        return updated;
      }

      const [created] = await ctx.db
        .insert(creatorVisions)
        .values({
          userId: ctx.session.user.id,
          coreMessage: input.coreMessage,
          avatar: input.avatar,
          uniqueness: input.uniqueness,
          monetizationStage: input.monetizationStage,
          brandVoice: input.brandVoice,
        })
        .returning();
      return created;
    }),

  /**
   * Get the creator vision together with its review history.
   */
  getHistory: protectedProcedure.query(async ({ ctx }) => {
    const vision = await ctx.db.query.creatorVisions.findFirst({
      where: eq(creatorVisions.userId, ctx.session.user.id),
      with: {
        visionReviews: {
          orderBy: (reviews, { desc }) => [desc(reviews.createdAt)],
        },
      },
    });
    return vision ?? null;
  }),
});
