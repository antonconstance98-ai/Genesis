import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { burnoutSignals, contentPieces } from "@genesis/db";
import { router, protectedProcedure } from "../trpc";

export const burnoutRouter = router({
  /**
   * Get recent burnout signals for the current user.
   */
  getSignals: protectedProcedure.query(async ({ ctx }) => {
    const signals = await ctx.db.query.burnoutSignals.findMany({
      where: eq(burnoutSignals.userId, ctx.session.user.id),
      orderBy: [desc(burnoutSignals.createdAt)],
      limit: 50,
    });
    return signals;
  }),

  /**
   * Acknowledge a burnout signal (mark as seen/handled).
   */
  acknowledge: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(burnoutSignals)
        .set({ acknowledged: true })
        .where(
          and(
            eq(burnoutSignals.id, input.id),
            eq(burnoutSignals.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Get computed burnout status: days since last post and active (unacknowledged) signals.
   */
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    // Find the most recent posted content piece
    const lastPosted = await ctx.db.query.contentPieces.findFirst({
      where: and(
        eq(contentPieces.userId, ctx.session.user.id),
        eq(contentPieces.status, "posted")
      ),
      orderBy: [desc(contentPieces.postedAt)],
    });

    // Calculate days since last post
    let daysSinceLastPost: number | null = null;
    if (lastPosted?.postedAt) {
      const now = new Date();
      const diffMs = now.getTime() - new Date(lastPosted.postedAt).getTime();
      daysSinceLastPost = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    }

    // Get active (unacknowledged) signals
    const activeSignals = await ctx.db.query.burnoutSignals.findMany({
      where: and(
        eq(burnoutSignals.userId, ctx.session.user.id),
        eq(burnoutSignals.acknowledged, false)
      ),
      orderBy: [desc(burnoutSignals.createdAt)],
    });

    return {
      daysSinceLastPost,
      activeSignals,
      activeSignalCount: activeSignals.length,
    };
  }),
});
