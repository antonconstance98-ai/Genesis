import { eq, desc } from "drizzle-orm";
import { z } from "zod";
import { visionReviews, creatorVisions } from "@genesis/db";
import { visionReviewSchema } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const visionReviewsRouter = router({
  /**
   * Create a new vision review entry.
   */
  create: protectedProcedure
    .input(visionReviewSchema)
    .mutation(async ({ ctx, input }) => {
      // Find the user's vision to link the review
      const vision = await ctx.db.query.creatorVisions.findFirst({
        where: eq(creatorVisions.userId, ctx.session.user.id),
      });

      if (!vision) {
        throw new Error(
          "You must create a Creator Vision before adding reviews."
        );
      }

      const [review] = await ctx.db
        .insert(visionReviews)
        .values({
          userId: ctx.session.user.id,
          visionId: vision.id,
          responses: input.responses,
          aiAnalysis: input.aiAnalysis,
        })
        .returning();
      return review;
    }),

  /**
   * List all vision reviews for the current user, most recent first.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const reviews = await ctx.db.query.visionReviews.findMany({
      where: eq(visionReviews.userId, ctx.session.user.id),
      orderBy: [desc(visionReviews.createdAt)],
    });
    return reviews;
  }),
});
