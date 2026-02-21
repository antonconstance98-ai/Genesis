import { eq } from "drizzle-orm";
import { z } from "zod";
import { users } from "@genesis/db";
import { router, protectedProcedure } from "../trpc";

export const settingsRouter = router({
  /**
   * Get the current user's profile.
   */
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    const user = await ctx.db.query.users.findFirst({
      where: eq(users.id, ctx.session.user.id),
    });
    return user ?? null;
  }),

  /**
   * Update the current user's profile (name, timezone).
   */
  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(1).max(200).optional(),
        timezone: z.string().max(100).optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const [updated] = await ctx.db
        .update(users)
        .set({
          ...(input.name !== undefined && { name: input.name }),
          ...(input.timezone !== undefined && { timezone: input.timezone }),
        })
        .where(eq(users.id, ctx.session.user.id))
        .returning();
      return updated;
    }),
});
