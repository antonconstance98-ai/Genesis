import { eq, and, desc, gte, lte, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  analyticsSnapshots,
  weeklyBriefs,
  videoCycles,
  contentPieces,
  contentPillars,
} from "@genesis/db";
import { router, protectedProcedure } from "../trpc";

// -- Helpers ---------------------------------------------------------

const AI_SERVICE_URL =
  process.env.AI_SERVICE_URL ?? "http://localhost:8000";
const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY ?? "";

async function callAIService<T>(
  path: string,
  body: Record<string, unknown>,
  method: "POST" | "GET" = "POST"
): Promise<T> {
  const url = `${AI_SERVICE_URL}${path}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(AI_SERVICE_API_KEY ? { "X-API-Key": AI_SERVICE_API_KEY } : {}),
      },
      ...(method === "POST" ? { body: JSON.stringify(body) } : {}),
    });
  } catch (err) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `AI service unreachable at ${url}`,
      cause: err,
    });
  }

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "Unknown error");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `AI service returned ${res.status}: ${errorBody}`,
    });
  }

  return (await res.json()) as T;
}

// -- Router ----------------------------------------------------------

export const analyticsRouter = router({
  /**
   * Get an overview of analytics across all platforms for a given period.
   */
  getOverview: protectedProcedure
    .input(
      z.object({
        period: z.enum(["7d", "30d", "90d"]),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const now = new Date();
      const daysMap = { "7d": 7, "30d": 30, "90d": 90 };
      const days = daysMap[input.period];

      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split("T")[0];

      const snapshots = await ctx.db.query.analyticsSnapshots.findMany({
        where: and(
          eq(analyticsSnapshots.userId, userId),
          gte(analyticsSnapshots.snapshotDate, startDateStr)
        ),
        orderBy: [desc(analyticsSnapshots.createdAt)],
      });

      // Aggregate by platform
      const platformData: Record<
        string,
        {
          totalViews: number;
          totalLikes: number;
          totalComments: number;
          totalShares: number;
          totalSaves: number;
          avgPerformanceScore: number;
          snapshotCount: number;
          scoreSum: number;
        }
      > = {};

      for (const snap of snapshots) {
        const platform = snap.platform ?? "unknown";
        if (!platformData[platform]) {
          platformData[platform] = {
            totalViews: 0,
            totalLikes: 0,
            totalComments: 0,
            totalShares: 0,
            totalSaves: 0,
            avgPerformanceScore: 0,
            snapshotCount: 0,
            scoreSum: 0,
          };
        }

        const p = platformData[platform];
        p.totalViews += snap.views ?? 0;
        p.totalLikes += snap.likes ?? 0;
        p.totalComments += snap.comments ?? 0;
        p.totalShares += snap.shares ?? 0;
        p.totalSaves += snap.saves ?? 0;
        p.snapshotCount += 1;
        if (snap.performanceScore) {
          p.scoreSum += snap.performanceScore;
        }
      }

      // Compute averages
      for (const pd of Object.values(platformData)) {
        pd.avgPerformanceScore =
          pd.snapshotCount > 0
            ? Math.round((pd.scoreSum / pd.snapshotCount) * 10000) / 10000
            : 0;
      }

      // Overall totals
      const totalViews = Object.values(platformData).reduce(
        (sum, p) => sum + p.totalViews,
        0
      );
      const totalSnapshots = Object.values(platformData).reduce(
        (sum, p) => sum + p.snapshotCount,
        0
      );
      const overallScore =
        totalSnapshots > 0
          ? Math.round(
              (Object.values(platformData).reduce(
                (sum, p) => sum + p.scoreSum,
                0
              ) /
                totalSnapshots) *
                10000
            ) / 10000
          : 0;

      return {
        period: input.period,
        totalViews,
        totalSnapshots,
        overallPerformanceScore: overallScore,
        platforms: platformData,
      };
    }),

  /**
   * Get analytics snapshots for a specific content piece with retention data.
   */
  getContentAnalytics: protectedProcedure
    .input(
      z.object({
        contentPieceId: z.string().uuid(),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const snapshots = await ctx.db.query.analyticsSnapshots.findMany({
        where: and(
          eq(analyticsSnapshots.userId, userId),
          eq(analyticsSnapshots.contentPieceId, input.contentPieceId)
        ),
        orderBy: [desc(analyticsSnapshots.createdAt)],
      });

      // Get the content piece info
      const contentPiece = await ctx.db.query.contentPieces.findFirst({
        where: and(
          eq(contentPieces.id, input.contentPieceId),
          eq(contentPieces.userId, userId)
        ),
        with: {
          pillar: true,
        },
      });

      if (!contentPiece) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Content piece not found.",
        });
      }

      // Get the latest snapshot with retention data
      const latestWithRetention = snapshots.find(
        (s) => s.retention !== null && s.retention !== undefined
      );

      return {
        contentPiece,
        snapshots,
        retentionData: latestWithRetention?.retention ?? null,
        latestScore: snapshots[0]?.performanceScore ?? null,
      };
    }),

  /**
   * Get the latest or a specific weekly brief.
   */
  getWeeklyBrief: protectedProcedure
    .input(
      z
        .object({
          weekStart: z.string().optional(),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input?.weekStart) {
        const brief = await ctx.db.query.weeklyBriefs.findFirst({
          where: and(
            eq(weeklyBriefs.userId, userId),
            eq(weeklyBriefs.weekStart, input.weekStart)
          ),
        });

        if (!brief) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `No weekly brief found for week starting ${input.weekStart}.`,
          });
        }

        return brief;
      }

      // Get the latest brief
      const brief = await ctx.db.query.weeklyBriefs.findFirst({
        where: eq(weeklyBriefs.userId, userId),
        orderBy: [desc(weeklyBriefs.createdAt)],
      });

      return brief ?? null;
    }),

  /**
   * Get video cycle data (100-Video Rule Engine).
   */
  getCycleData: protectedProcedure
    .input(
      z
        .object({
          cycleNumber: z.number().int().positive().optional(),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (input?.cycleNumber) {
        const cycle = await ctx.db.query.videoCycles.findFirst({
          where: and(
            eq(videoCycles.userId, userId),
            eq(videoCycles.cycleNumber, input.cycleNumber)
          ),
        });

        if (!cycle) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Cycle ${input.cycleNumber} not found.`,
          });
        }

        return cycle;
      }

      // Get all cycles
      const cycles = await ctx.db.query.videoCycles.findMany({
        where: eq(videoCycles.userId, userId),
        orderBy: [desc(videoCycles.cycleNumber)],
      });

      return cycles;
    }),

  /**
   * Get performance metrics grouped by mission.
   */
  getPerformanceByMission: protectedProcedure
    .input(
      z.object({
        period: z.enum(["7d", "30d", "90d"]),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const now = new Date();
      const daysMap = { "7d": 7, "30d": 30, "90d": 90 };
      const days = daysMap[input.period];

      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split("T")[0];

      // Get all snapshots with their content pieces
      const snapshots = await ctx.db.query.analyticsSnapshots.findMany({
        where: and(
          eq(analyticsSnapshots.userId, userId),
          gte(analyticsSnapshots.snapshotDate, startDateStr)
        ),
        with: {
          contentPiece: true,
        },
      });

      // Group by mission
      const byMission: Record<
        string,
        {
          mission: string;
          totalViews: number;
          avgScore: number;
          contentCount: number;
          scoreSum: number;
        }
      > = {};

      for (const snap of snapshots) {
        const mission = snap.contentPiece?.mission ?? "uncategorised";
        if (!byMission[mission]) {
          byMission[mission] = {
            mission,
            totalViews: 0,
            avgScore: 0,
            contentCount: 0,
            scoreSum: 0,
          };
        }

        byMission[mission].totalViews += snap.views ?? 0;
        byMission[mission].contentCount += 1;
        if (snap.performanceScore) {
          byMission[mission].scoreSum += snap.performanceScore;
        }
      }

      for (const m of Object.values(byMission)) {
        m.avgScore =
          m.contentCount > 0
            ? Math.round((m.scoreSum / m.contentCount) * 10000) / 10000
            : 0;
      }

      return Object.values(byMission).sort((a, b) => b.avgScore - a.avgScore);
    }),

  /**
   * Get performance metrics grouped by content pillar.
   */
  getPerformanceByPillar: protectedProcedure
    .input(
      z.object({
        period: z.enum(["7d", "30d", "90d"]),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const now = new Date();
      const daysMap = { "7d": 7, "30d": 30, "90d": 90 };
      const days = daysMap[input.period];

      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split("T")[0];

      // Get all snapshots with content pieces (which have pillarId)
      const snapshots = await ctx.db.query.analyticsSnapshots.findMany({
        where: and(
          eq(analyticsSnapshots.userId, userId),
          gte(analyticsSnapshots.snapshotDate, startDateStr)
        ),
        with: {
          contentPiece: {
            with: {
              pillar: true,
            },
          },
        },
      });

      // Get all pillars for this user (for names)
      const pillars = await ctx.db.query.contentPillars.findMany({
        where: eq(contentPillars.userId, userId),
      });

      const pillarMap = new Map(pillars.map((p) => [p.id, p.name]));

      // Group by pillar
      const byPillar: Record<
        string,
        {
          pillarId: string;
          pillarName: string;
          totalViews: number;
          avgScore: number;
          contentCount: number;
          scoreSum: number;
        }
      > = {};

      for (const snap of snapshots) {
        const pillarId = snap.contentPiece?.pillarId ?? "none";
        const pillarName =
          pillarId !== "none"
            ? pillarMap.get(pillarId) ?? "Unknown Pillar"
            : "No Pillar";

        if (!byPillar[pillarId]) {
          byPillar[pillarId] = {
            pillarId,
            pillarName,
            totalViews: 0,
            avgScore: 0,
            contentCount: 0,
            scoreSum: 0,
          };
        }

        byPillar[pillarId].totalViews += snap.views ?? 0;
        byPillar[pillarId].contentCount += 1;
        if (snap.performanceScore) {
          byPillar[pillarId].scoreSum += snap.performanceScore;
        }
      }

      for (const p of Object.values(byPillar)) {
        p.avgScore =
          p.contentCount > 0
            ? Math.round((p.scoreSum / p.contentCount) * 10000) / 10000
            : 0;
      }

      return Object.values(byPillar).sort((a, b) => b.avgScore - a.avgScore);
    }),

  /**
   * Compare the same metrics across platforms for a given period.
   */
  getPlatformComparison: protectedProcedure
    .input(
      z.object({
        period: z.enum(["7d", "30d", "90d"]),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const now = new Date();
      const daysMap = { "7d": 7, "30d": 30, "90d": 90 };
      const days = daysMap[input.period];

      const startDate = new Date(now);
      startDate.setDate(startDate.getDate() - days);
      const startDateStr = startDate.toISOString().split("T")[0];

      const snapshots = await ctx.db.query.analyticsSnapshots.findMany({
        where: and(
          eq(analyticsSnapshots.userId, userId),
          gte(analyticsSnapshots.snapshotDate, startDateStr)
        ),
      });

      // Group by platform
      const platforms: Record<
        string,
        {
          platform: string;
          totalViews: number;
          totalLikes: number;
          totalComments: number;
          totalShares: number;
          totalSaves: number;
          avgPerformanceScore: number;
          contentCount: number;
          engagementRate: number;
        }
      > = {};

      for (const snap of snapshots) {
        const platform = snap.platform ?? "unknown";
        if (!platforms[platform]) {
          platforms[platform] = {
            platform,
            totalViews: 0,
            totalLikes: 0,
            totalComments: 0,
            totalShares: 0,
            totalSaves: 0,
            avgPerformanceScore: 0,
            contentCount: 0,
            engagementRate: 0,
          };
        }

        const p = platforms[platform];
        p.totalViews += snap.views ?? 0;
        p.totalLikes += snap.likes ?? 0;
        p.totalComments += snap.comments ?? 0;
        p.totalShares += snap.shares ?? 0;
        p.totalSaves += snap.saves ?? 0;
        p.contentCount += 1;
        if (snap.performanceScore) {
          p.avgPerformanceScore += snap.performanceScore;
        }
      }

      // Compute averages and engagement rates
      for (const p of Object.values(platforms)) {
        if (p.contentCount > 0) {
          p.avgPerformanceScore =
            Math.round((p.avgPerformanceScore / p.contentCount) * 10000) /
            10000;
        }
        if (p.totalViews > 0) {
          p.engagementRate =
            Math.round(
              (((p.totalLikes + p.totalComments + p.totalShares + p.totalSaves) /
                p.totalViews) *
                100) *
                100
            ) / 100;
        }
      }

      return Object.values(platforms);
    }),

  /**
   * Submit manual retention data for platforms without API support.
   */
  submitManualRetention: protectedProcedure
    .input(
      z.object({
        contentPieceId: z.string().uuid(),
        platform: z.enum(["instagram", "tiktok"]),
        retentionData: z.array(z.number().min(0).max(1)),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Verify the content piece belongs to this user
      const piece = await ctx.db.query.contentPieces.findFirst({
        where: and(
          eq(contentPieces.id, input.contentPieceId),
          eq(contentPieces.userId, userId)
        ),
      });

      if (!piece) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Content piece not found.",
        });
      }

      // Forward to AI service
      const result = await callAIService<{
        status: string;
        message: string;
      }>("/api/v1/analytics/manual-retention", {
        user_id: userId,
        content_piece_id: input.contentPieceId,
        platform: input.platform,
        external_id: input.contentPieceId,
        retention_data: input.retentionData,
      });

      return result;
    }),
});
