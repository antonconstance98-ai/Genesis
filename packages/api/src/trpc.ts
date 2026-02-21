import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { Database } from "@genesis/db";

// ── Context ────────────────────────────────────────────────────
export type Session = {
  user: {
    id: string;
    email: string;
    name: string | null;
  };
};

export type Context = {
  db: Database;
  session: Session | null;
};

export function createContext(opts: { db: Database; session: Session | null }): Context {
  return {
    db: opts.db,
    session: opts.session,
  };
}

// ── tRPC Initialization ────────────────────────────────────────
const t = initTRPC.context<Context>().create({
  transformer: superjson,
});

// ── Exports ────────────────────────────────────────────────────
export const router = t.router;
export const createCallerFactory = t.createCallerFactory;

/**
 * Public procedure — no auth required.
 */
export const publicProcedure = t.procedure;

/**
 * Protected procedure — enforces that session exists.
 * Every query/mutation in the app should use this for multi-tenancy safety.
 */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "You must be logged in to perform this action.",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: ctx.session,
    },
  });
});
