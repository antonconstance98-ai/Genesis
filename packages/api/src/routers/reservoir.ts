import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { reservoirItems } from "@genesis/db";
import { ReservoirCategory } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const reservoirRouter = router({
  /**
   * List reservoir items with optional filtering and pagination.
   */
  list: protectedProcedure
    .input(
      z
        .object({
          category: z.string().optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const filters = input ?? ({} as Partial<NonNullable<typeof input>>);

      const conditions = [eq(reservoirItems.userId, ctx.session.user.id)];

      if (filters.category) {
        conditions.push(eq(reservoirItems.category, filters.category));
      }

      const items = await ctx.db.query.reservoirItems.findMany({
        where: and(...conditions),
        orderBy: [desc(reservoirItems.createdAt)],
        limit: filters.limit ?? 50,
        offset: filters.offset ?? 0,
      });

      return items;
    }),

  /**
   * Create a new reservoir item.
   */
  create: protectedProcedure
    .input(
      z.object({
        category: z.string().min(1),
        sourceUrl: z.string().url().optional(),
        note: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [created] = await ctx.db
        .insert(reservoirItems)
        .values({
          userId: ctx.session.user.id,
          category: input.category,
          sourceUrl: input.sourceUrl,
          note: input.note,
          tags: input.tags ?? [],
        })
        .returning();
      return created;
    }),

  /**
   * Get a single reservoir item by ID.
   */
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const item = await ctx.db.query.reservoirItems.findFirst({
        where: and(
          eq(reservoirItems.id, input.id),
          eq(reservoirItems.userId, ctx.session.user.id)
        ),
      });
      return item ?? null;
    }),

  /**
   * Update a reservoir item.
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        category: z.string().optional(),
        sourceUrl: z.string().url().nullable().optional(),
        note: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;

      // Filter out undefined values
      const updateData: Record<string, unknown> = {};
      if (data.category !== undefined) updateData.category = data.category;
      if (data.sourceUrl !== undefined) updateData.sourceUrl = data.sourceUrl;
      if (data.note !== undefined) updateData.note = data.note;
      if (data.tags !== undefined) updateData.tags = data.tags;

      const [updated] = await ctx.db
        .update(reservoirItems)
        .set(updateData)
        .where(
          and(
            eq(reservoirItems.id, id),
            eq(reservoirItems.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a reservoir item.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(reservoirItems)
        .where(
          and(
            eq(reservoirItems.id, input.id),
            eq(reservoirItems.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),

  /**
   * Search reservoir items via AI service (vector search).
   */
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().min(1),
        category: z.string().optional(),
        limit: z.number().int().min(1).max(50).default(20),
      })
    )
    .query(async ({ ctx, input }) => {
      const aiServiceUrl = process.env.AI_SERVICE_URL ?? "http://localhost:4100";
      const apiKey = process.env.AI_SERVICE_API_KEY ?? "";

      try {
        const response = await fetch(`${aiServiceUrl}/api/v1/research/search`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": apiKey,
          },
          body: JSON.stringify({
            userId: ctx.session.user.id,
            query: input.query,
            limit: input.limit,
            collection: "reservoir",
            category: input.category,
          }),
        });

        if (!response.ok) {
          // Fall back to local DB listing
          const conditions = [eq(reservoirItems.userId, ctx.session.user.id)];
          if (input.category) {
            conditions.push(eq(reservoirItems.category, input.category));
          }
          return ctx.db.query.reservoirItems.findMany({
            where: and(...conditions),
            orderBy: [desc(reservoirItems.createdAt)],
            limit: input.limit,
          });
        }

        const data = await response.json();
        return data.results ?? [];
      } catch {
        // Fall back to local DB listing
        const conditions = [eq(reservoirItems.userId, ctx.session.user.id)];
        if (input.category) {
          conditions.push(eq(reservoirItems.category, input.category));
        }
        return ctx.db.query.reservoirItems.findMany({
          where: and(...conditions),
          orderBy: [desc(reservoirItems.createdAt)],
          limit: input.limit,
        });
      }
    }),
});
