import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { trackedCreators } from "@genesis/db";
import { Platform } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const radarRouter = router({
  /**
   * List all tracked creators for the current user, with pillar alignment data.
   */
  listTracked: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const creators = await ctx.db.query.trackedCreators.findMany({
      where: eq(trackedCreators.userId, userId),
      orderBy: [desc(trackedCreators.createdAt)],
    });

    return creators;
  }),

  /**
   * Add a new creator to track.
   */
  addCreator: protectedProcedure
    .input(
      z.object({
        username: z.string().min(1).max(100),
        platform: z.string().min(1),
        pillarAlignment: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Check for duplicate
      const existing = await ctx.db.query.trackedCreators.findFirst({
        where: and(
          eq(trackedCreators.userId, userId),
          eq(trackedCreators.username, input.username),
          eq(trackedCreators.platform, input.platform)
        ),
      });

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `You are already tracking @${input.username} on ${input.platform}.`,
        });
      }

      const [created] = await ctx.db
        .insert(trackedCreators)
        .values({
          userId,
          username: input.username,
          platform: input.platform,
          pillarAlignment: input.pillarAlignment ?? [],
        })
        .returning();

      return created;
    }),

  /**
   * Remove a tracked creator.
   */
  removeCreator: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [deleted] = await ctx.db
        .delete(trackedCreators)
        .where(
          and(
            eq(trackedCreators.id, input.id),
            eq(trackedCreators.userId, userId)
          )
        )
        .returning();

      if (!deleted) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Tracked creator not found.",
        });
      }

      return deleted;
    }),

  /**
   * Get the latest digest/summary for a tracked creator.
   * Returns a placeholder structure since digests require background processing.
   */
  getDigest: protectedProcedure
    .input(
      z
        .object({
          creatorId: z.string().uuid().optional(),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input?.creatorId) {
        // Verify the creator belongs to the user
        const creator = await ctx.db.query.trackedCreators.findFirst({
          where: and(
            eq(trackedCreators.id, input.creatorId),
            eq(trackedCreators.userId, userId)
          ),
        });

        if (!creator) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Tracked creator not found.",
          });
        }

        // Return placeholder digest structure
        return {
          creatorId: creator.id,
          username: creator.username,
          platform: creator.platform,
          generatedAt: null,
          recentPosts: [],
          performanceSummary: null,
          topicAnalysis: null,
          status: "pending" as const,
          message:
            "Digest generation requires background processing. Data will appear here once enough content has been collected.",
        };
      }

      // Return general digest status
      return {
        creatorId: null,
        username: null,
        platform: null,
        generatedAt: null,
        recentPosts: [],
        performanceSummary: null,
        topicAnalysis: null,
        status: "pending" as const,
        message:
          "Digests are generated through background processing. Track creators to start collecting data.",
      };
    }),

  /**
   * Get aggregated insights across all tracked creators (trends, gaps).
   */
  getInsights: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const creators = await ctx.db.query.trackedCreators.findMany({
      where: eq(trackedCreators.userId, userId),
    });

    const creatorCount = creators.length;

    // Aggregate pillar alignment across tracked creators
    const pillarCounts: Record<string, number> = {};
    for (const creator of creators) {
      const alignment = (creator.pillarAlignment as string[]) ?? [];
      for (const pillar of alignment) {
        pillarCounts[pillar] = (pillarCounts[pillar] ?? 0) + 1;
      }
    }

    // Platform distribution
    const platformCounts: Record<string, number> = {};
    for (const creator of creators) {
      platformCounts[creator.platform] =
        (platformCounts[creator.platform] ?? 0) + 1;
    }

    return {
      totalTracked: creatorCount,
      pillarCoverage: pillarCounts,
      platformDistribution: platformCounts,
      trends: {
        status: "pending" as const,
        message:
          "Trend detection requires enough data to be collected from tracked creators. Keep tracking to unlock insights.",
        detectedTrends: [],
      },
      gaps: {
        status: "pending" as const,
        message:
          "Competitive gap analysis will be available once enough content data has been gathered.",
        identifiedGaps: [],
      },
    };
  }),
});
