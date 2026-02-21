import { eq, and, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { calendarSlots } from "@genesis/db";
import { calendarSlotSchema } from "@genesis/shared";
import { router, protectedProcedure } from "../trpc";

export const calendarRouter = router({
  /**
   * Get calendar slots within a date range, including linked content pieces.
   */
  getSlots: protectedProcedure
    .input(
      z.object({
        startDate: z.coerce.date(),
        endDate: z.coerce.date(),
      })
    )
    .query(async ({ ctx, input }) => {
      // Convert dates to YYYY-MM-DD strings for the date column
      const startStr = input.startDate.toISOString().split("T")[0]!;
      const endStr = input.endDate.toISOString().split("T")[0]!;

      const slots = await ctx.db.query.calendarSlots.findMany({
        where: and(
          eq(calendarSlots.userId, ctx.session.user.id),
          gte(calendarSlots.date, startStr),
          lte(calendarSlots.date, endStr)
        ),
        with: {
          contentPiece: true,
        },
      });
      return slots;
    }),

  /**
   * Create a new calendar slot.
   */
  createSlot: protectedProcedure
    .input(calendarSlotSchema)
    .mutation(async ({ ctx, input }) => {
      const dateStr = input.date.toISOString().split("T")[0]!;

      const [slot] = await ctx.db
        .insert(calendarSlots)
        .values({
          userId: ctx.session.user.id,
          date: dateStr,
          timeSlot: input.timeSlot,
          platform: input.platform,
          contentPieceId: input.contentPieceId,
          isContentSeason: input.isContentSeason,
        })
        .returning();
      return slot;
    }),

  /**
   * Move a calendar slot to a new date/time.
   */
  moveSlot: protectedProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        date: z.coerce.date(),
        timeSlot: z.string().max(50).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const dateStr = input.date.toISOString().split("T")[0]!;

      const [updated] = await ctx.db
        .update(calendarSlots)
        .set({
          date: dateStr,
          timeSlot: input.timeSlot,
        })
        .where(
          and(
            eq(calendarSlots.id, input.id),
            eq(calendarSlots.userId, ctx.session.user.id)
          )
        )
        .returning();
      return updated;
    }),

  /**
   * Delete a calendar slot.
   */
  deleteSlot: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const [deleted] = await ctx.db
        .delete(calendarSlots)
        .where(
          and(
            eq(calendarSlots.id, input.id),
            eq(calendarSlots.userId, ctx.session.user.id)
          )
        )
        .returning();
      return deleted;
    }),
});
