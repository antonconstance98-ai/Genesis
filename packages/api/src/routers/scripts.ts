import { eq, and, desc } from "drizzle-orm";
import { z } from "zod";
import { scripts, contentPieces } from "@genesis/db";
import { scriptSchema, ContentStatus, Platform } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const scriptsRouter = router({
  /**
   * List scripts with optional filters.
   */
  list: protectedProcedure
    .input(
      z
        .object({
          contentPieceId: z.string().uuid().optional(),
          limit: z.number().int().min(1).max(100).default(50),
          offset: z.number().int().min(0).default(0),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      const filters = input ?? ({} as Partial<NonNullable<typeof input>>);

      const conditions = [eq(scripts.userId, ctx.session.user.id)];

      if (filters.contentPieceId) {
        conditions.push(eq(scripts.contentPieceId, filters.contentPieceId));
      }

      const result = await ctx.db.query.scripts.findMany({
        where: and(...conditions),
        orderBy: [desc(scripts.updatedAt)],
        limit: filters.limit ?? 50,
        offset: filters.offset ?? 0,
      });

      return result;
    }),

  /**
   * Get a single script by ID, including its linked content piece.
   */
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const script = await ctx.db.query.scripts.findFirst({
        where: and(
          eq(scripts.id, input.id),
          eq(scripts.userId, ctx.session.user.id)
        ),
        with: {
          contentPiece: true,
        },
      });
      return script ?? null;
    }),

  /**
   * Create a new script.
   */
  create: protectedProcedure
    .input(scriptSchema)
    .mutation(async ({ ctx, input }) => {
      const [created] = await ctx.db
        .insert(scripts)
        .values({
          userId: ctx.session.user.id,
          contentPieceId: input.contentPieceId,
          hook: input.hook,
          hookType: input.hookType,
          problem: input.problem,
          promise: input.promise,
          credibility: input.credibility,
          deliveryPoints: input.deliveryPoints,
          cta: input.cta,
          ctaType: input.ctaType,
          caption: input.caption,
          shotList: input.shotList,
          notes: input.notes,
          version: input.version,
        })
        .returning();
      return created;
    }),

  /**
   * Update an existing script (auto-save endpoint).
   */
  update: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        data: scriptSchema.partial(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(scripts)
        .set(input.data)
        .where(
          and(
            eq(scripts.id, input.id),
            eq(scripts.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a script.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(scripts)
        .where(
          and(
            eq(scripts.id, input.id),
            eq(scripts.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),
});
