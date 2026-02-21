import NextAuth from "next-auth";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { db, users, accounts, sessions } from "@genesis/db";
import { authConfig } from "./auth.config";

/**
 * Full auth config — spreads the shared edge-safe config
 * and adds the DrizzleAdapter for user/account persistence.
 * JWT strategy is inherited from authConfig so middleware
 * and API routes use the same session format.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
  }),
});
