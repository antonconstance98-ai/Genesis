import { eq, and, desc, gt } from "drizzle-orm";
import { z } from "zod";
import { researchItems } from "@genesis/db";
import { ResearchSourceType } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const researchRouter = router({
  /**
   * List research items with optional filtering and pagination.
   */
  list: protectedProcedure
    .input(
      z
        .object({
          sourceType: z.string().optional(),
          archived: z.boolean().optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const filters = input ?? ({} as Partial<NonNullable<typeof input>>);

      const conditions = [eq(researchItems.userId, ctx.session.user.id)];

      if (filters.sourceType) {
        conditions.push(eq(researchItems.sourceType, filters.sourceType));
      }

      if (filters.archived !== undefined) {
        conditions.push(eq(researchItems.archived, filters.archived));
      }

      const items = await ctx.db.query.researchItems.findMany({
        where: and(...conditions),
        orderBy: [desc(researchItems.createdAt)],
        limit: filters.limit ?? 50,
        offset: filters.offset ?? 0,
      });

      return items;
    }),

  /**
   * Get a single research item by ID.
   */
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const item = await ctx.db.query.researchItems.findFirst({
        where: and(
          eq(researchItems.id, input.id),
          eq(researchItems.userId, ctx.session.user.id)
        ),
      });
      return item ?? null;
    }),

  /**
   * Search research items via AI service (vector search).
   */
  search: protectedProcedure
    .input(
      z.object({
        query: z.string().min(1),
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
            collection: "research",
          }),
        });

        if (!response.ok) {
          // Fall back to local DB search if AI service is unavailable
          const items = await ctx.db.query.researchItems.findMany({
            where: eq(researchItems.userId, ctx.session.user.id),
            orderBy: [desc(researchItems.score)],
            limit: input.limit,
          });
          return items;
        }

        const data = await response.json();
        return data.results ?? [];
      } catch {
        // Fall back to local DB search
        const items = await ctx.db.query.researchItems.findMany({
          where: eq(researchItems.userId, ctx.session.user.id),
          orderBy: [desc(researchItems.score)],
          limit: input.limit,
        });
        return items;
      }
    }),

  /**
   * Update the archived status of a research item.
   */
  updateStatus: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        archived: z.boolean(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(researchItems)
        .set({ archived: input.archived })
        .where(
          and(
            eq(researchItems.id, input.id),
            eq(researchItems.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Bulk archive research items.
   */
  archive: protectedProcedure
    .input(z.object({ ids: z.array(z.string().uuid()).min(1) }))
    .mutation(async ({ ctx, input }) => {
      const results = [];
      for (const id of input.ids) {
        const [updated] = await ctx.db
          .update(researchItems)
          .set({ archived: true })
          .where(
            and(
              eq(researchItems.id, id),
              eq(researchItems.userId, ctx.session.user.id)
            )
          )
          .returning();
        if (updated) results.push(updated);
      }
      return results;
    }),

  /**
   * Manually add a research item.
   */
  addManual: protectedProcedure
    .input(
      z.object({
        title: z.string().min(1),
        sourceUrl: z.string().url().optional(),
        note: z.string().optional(),
        sourceType: z.string().default("manual"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [created] = await ctx.db
        .insert(researchItems)
        .values({
          userId: ctx.session.user.id,
          title: input.title,
          sourceUrl: input.sourceUrl,
          summary: input.note,
          sourceType: input.sourceType,
          archived: false,
        })
        .returning();
      return created;
    }),
});
