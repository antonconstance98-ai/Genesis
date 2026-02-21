import { eq, and, desc, sql } from "drizzle-orm";
import { z } from "zod";
import {
  calendarSlots,
  contentPieces,
  scripts,
  researchItems,
} from "@genesis/db";
import { router, protectedProcedure } from "../trpc";

export const dashboardRouter = router({
  /**
   * Aggregate dashboard data for the Command Center.
   * Returns today's calendar, recent content, status counts,
   * script count, burnout info, and cached AI suggestions.
   */
  getAll: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    // Today's date string
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    // Run queries in parallel
    const [
      todaySlots,
      recentPieces,
      allPieces,
      scriptCount,
      topResearch,
    ] = await Promise.all([
      // Today's calendar slots
      ctx.db.query.calendarSlots.findMany({
        where: and(
          eq(calendarSlots.userId, userId),
          eq(calendarSlots.date, todayStr)
        ),
        with: {
          contentPiece: true,
        },
      }),

      // Recent content pieces (last 5)
      ctx.db.query.contentPieces.findMany({
        where: eq(contentPieces.userId, userId),
        orderBy: [desc(contentPieces.updatedAt)],
        limit: 5,
        with: {
          pillar: true,
        },
      }),

      // All content pieces for status counts
      ctx.db.query.contentPieces.findMany({
        where: eq(contentPieces.userId, userId),
        columns: {
          id: true,
          status: true,
          postedAt: true,
        },
      }),

      // Script count
      ctx.db.query.scripts.findMany({
        where: eq(scripts.userId, userId),
        columns: { id: true },
      }),

      // Top research items by score
      ctx.db.query.researchItems.findMany({
        where: and(
          eq(researchItems.userId, userId),
          eq(researchItems.archived, false)
        ),
        orderBy: [desc(researchItems.score)],
        limit: 3,
      }),
    ]);

    // Compute content counts by status
    const statusCounts: Record<string, number> = {};
    for (const piece of allPieces) {
      const status = piece.status ?? "idea";
      statusCounts[status] = (statusCounts[status] ?? 0) + 1;
    }

    // Compute burnout: days since last posted content
    const postedPieces = allPieces
      .filter((p) => p.postedAt)
      .sort(
        (a, b) =>
          new Date(b.postedAt!).getTime() - new Date(a.postedAt!).getTime()
      );

    const lastPostedAt = postedPieces.length > 0 ? postedPieces[0].postedAt : null;
    const daysSinceLastPost = lastPostedAt
      ? Math.floor(
          (Date.now() - new Date(lastPostedAt).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

    // Try to fetch cached AI topic suggestions
    let topicSuggestions: unknown[] = [];
    try {
      const aiServiceUrl =
        process.env.AI_SERVICE_URL ?? "http://localhost:4100";
      const apiKey = process.env.AI_SERVICE_API_KEY ?? "";

      const suggestionsRes = await fetch(
        `${aiServiceUrl}/api/v1/suggestions/cached/${userId}`,
        {
          method: "GET",
          headers: { "x-api-key": apiKey },
        }
      );

      if (suggestionsRes.ok) {
        const data = await suggestionsRes.json();
        topicSuggestions = data.suggestions ?? [];
      }
    } catch {
      // Suggestions unavailable — that's fine
    }

    return {
      todaySlots,
      recentPieces,
      statusCounts,
      totalPieces: allPieces.length,
      scriptCount: scriptCount.length,
      daysSinceLastPost,
      topicSuggestions,
      topResearch,
    };
  }),
});
