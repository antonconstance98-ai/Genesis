import { eq, and, desc, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { assets, contentPieces } from "@genesis/db";
import { AssetType } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const assetsRouter = router({
  /**
   * List assets with optional filtering by type, tags, and search.
   */
  list: protectedProcedure
    .input(
      z
        .object({
          type: z.string().optional(),
          tags: z.array(z.string()).optional(),
          search: z.string().optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const filters = input ?? ({} as Partial<NonNullable<typeof input>>);

      const conditions = [eq(assets.userId, userId)];

      if (filters.type) {
        conditions.push(eq(assets.type, filters.type));
      }

      if (filters.search) {
        conditions.push(ilike(assets.name, `%${filters.search}%`));
      }

      const items = await ctx.db.query.assets.findMany({
        where: and(...conditions),
        orderBy: [desc(assets.createdAt)],
        limit: filters.limit ?? 50,
        offset: filters.offset ?? 0,
      });

      // Filter by tags in-memory if provided (jsonb filtering)
      if (filters.tags && filters.tags.length > 0) {
        return items.filter((item) => {
          const itemTags = (item.tags as string[]) ?? [];
          return filters.tags!.some((tag) => itemTags.includes(tag));
        });
      }

      return items;
    }),

  /**
   * Upload (create) a new asset record.
   */
  upload: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(255),
        type: z.string().min(1),
        url: z.string().min(1),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [created] = await ctx.db
        .insert(assets)
        .values({
          userId,
          name: input.name,
          type: input.type,
          url: input.url,
          tags: input.tags ?? [],
          usageCount: 0,
        })
        .returning();

      return created;
    }),

  /**
   * Get a single asset by ID.
   */
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const asset = await ctx.db.query.assets.findFirst({
        where: and(eq(assets.id, input.id), eq(assets.userId, userId)),
      });

      if (!asset) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Asset not found.",
        });
      }

      return asset;
    }),

  /**
   * Update an existing asset's name, tags, or type.
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).max(255).optional(),
        tags: z.array(z.string()).optional(),
        type: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const updateData: Record<string, unknown> = {};
      if (input.name !== undefined) updateData.name = input.name;
      if (input.tags !== undefined) updateData.tags = input.tags;
      if (input.type !== undefined) updateData.type = input.type;

      if (Object.keys(updateData).length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No fields to update.",
        });
      }

      const [updated] = await ctx.db
        .update(assets)
        .set(updateData)
        .where(and(eq(assets.id, input.id), eq(assets.userId, userId)))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Asset not found.",
        });
      }

      return updated;
    }),

  /**
   * Delete an asset by ID.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [deleted] = await ctx.db
        .delete(assets)
        .where(and(eq(assets.id, input.id), eq(assets.userId, userId)))
        .returning();

      if (!deleted) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Asset not found.",
        });
      }

      return deleted;
    }),

  /**
   * Search assets by name and tags.
   */
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().min(1),
        type: z.string().optional(),
        limit: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const conditions = [
        eq(assets.userId, userId),
        ilike(assets.name, `%${input.query}%`),
      ];

      if (input.type) {
        conditions.push(eq(assets.type, input.type));
      }

      const results = await ctx.db.query.assets.findMany({
        where: and(...conditions),
        orderBy: [desc(assets.usageCount)],
        limit: input.limit,
      });

      return results;
    }),

  /**
   * Get usage data for an asset: which content pieces reference it.
   * Returns placeholder since content-asset linking is not yet implemented.
   */
  getUsage: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const asset = await ctx.db.query.assets.findFirst({
        where: and(eq(assets.id, input.id), eq(assets.userId, userId)),
      });

      if (!asset) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Asset not found.",
        });
      }

      // Placeholder: content-asset linking table not yet implemented
      return {
        assetId: asset.id,
        usageCount: asset.usageCount ?? 0,
        contentPieces: [] as { id: string; title: string }[],
      };
    }),

  /**
   * Increment the usage count for an asset.
   */
  incrementUsage: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [updated] = await ctx.db
        .update(assets)
        .set({
          usageCount: sql`COALESCE(${assets.usageCount}, 0) + 1`,
        })
        .where(and(eq(assets.id, input.id), eq(assets.userId, userId)))
        .returning();

      if (!updated) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Asset not found.",
        });
      }

      return updated;
    }),
});
