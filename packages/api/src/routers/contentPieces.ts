import { eq, and, desc, asc, sql } from "drizzle-orm";
import { z } from "zod";
import { contentPieces } from "@genesis/db";
import {
  contentPieceSchema,
  ContentStatus,
  ContentMission,
  Platform,
} from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const contentPiecesRouter = router({
  /**
   * List content pieces with optional filtering and pagination.
   */
  list: protectedProcedure
    .input(
      z
        .object({
          status: z.nativeEnum(ContentStatus).optional(),
          mission: z.nativeEnum(ContentMission).optional(),
          pillarId: z.string().uuid().optional(),
          platform: z.nativeEnum(Platform).optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const filters = input ?? ({} as Partial<NonNullable<typeof input>>);

      // Build where conditions
      const conditions = [eq(contentPieces.userId, ctx.session.user.id)];

      if (filters.status) {
        conditions.push(eq(contentPieces.status, filters.status));
      }
      if (filters.mission) {
        conditions.push(eq(contentPieces.mission, filters.mission));
      }
      if (filters.pillarId) {
        conditions.push(eq(contentPieces.pillarId, filters.pillarId));
      }
      if (filters.platform) {
        conditions.push(eq(contentPieces.platform, filters.platform));
      }

      const pieces = await ctx.db.query.contentPieces.findMany({
        where: and(...conditions),
        with: {
          pillar: true,
        },
        orderBy: [desc(contentPieces.updatedAt)],
        limit: filters.limit ?? 50,
        offset: filters.offset ?? 0,
      });

      return pieces;
    }),

  /**
   * Create a new content piece.
   */
  create: protectedProcedure
    .input(contentPieceSchema)
    .mutation(async ({ ctx, input }) => {
      const [piece] = await ctx.db
        .insert(contentPieces)
        .values({
          userId: ctx.session.user.id,
          title: input.title,
          topic: input.topic,
          status: input.status,
          mission: input.mission,
          pillarId: input.pillarId,
          platform: input.platform,
          format: input.format,
          style: input.style,
          ladderPosition: input.ladderPosition,
          parentContentId: input.parentContentId,
          scheduledAt: input.scheduledAt,
          postedAt: input.postedAt,
          externalIds: input.externalIds,
        })
        .returning();
      return piece;
    }),

  /**
   * Update an existing content piece.
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: contentPieceSchema.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(contentPieces)
        .set(input.data)
        .where(
          and(
            eq(contentPieces.id, input.id),
            eq(contentPieces.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a content piece.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(contentPieces)
        .where(
          and(
            eq(contentPieces.id, input.id),
            eq(contentPieces.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),

  /**
   * Update just the status of a content piece (quick status transitions).
   */
  updateStatus: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        status: z.nativeEnum(ContentStatus),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updateData: Record<string, unknown> = { status: input.status };

      // Auto-set postedAt when moving to "posted" status
      if (input.status === ContentStatus.POSTED) {
        updateData.postedAt = new Date();
      }

      const [updated] = await ctx.db
        .update(contentPieces)
        .set(updateData)
        .where(
          and(
            eq(contentPieces.id, input.id),
            eq(contentPieces.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),
});
