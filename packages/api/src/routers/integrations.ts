import { eq, and } from "drizzle-orm";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { accounts } from "@genesis/db";
import { router, protectedProcedure } from "../trpc";

// -- Environment configuration ------------------------------------------

const YOUTUBE_CLIENT_ID = process.env.YOUTUBE_CLIENT_ID ?? "";
const YOUTUBE_CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET ?? "";
const YOUTUBE_REDIRECT_URI =
  process.env.YOUTUBE_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback/youtube";

const INSTAGRAM_CLIENT_ID = process.env.INSTAGRAM_CLIENT_ID ?? "";
const INSTAGRAM_CLIENT_SECRET = process.env.INSTAGRAM_CLIENT_SECRET ?? "";
const INSTAGRAM_REDIRECT_URI =
  process.env.INSTAGRAM_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback/instagram";

const TIKTOK_CLIENT_KEY = process.env.TIKTOK_CLIENT_KEY ?? "";
const TIKTOK_CLIENT_SECRET = process.env.TIKTOK_CLIENT_SECRET ?? "";
const TIKTOK_REDIRECT_URI =
  process.env.TIKTOK_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback/tiktok";

// -- Helpers ------------------------------------------------------------

function ensureConfigured(provider: string, clientId: string): void {
  if (!clientId) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: `${provider} integration is not configured. Set the required environment variables.`,
    });
  }
}

// -- YouTube sub-router -------------------------------------------------

const youtubeRouter = router({
  /**
   * Generate the YouTube OAuth URL for the user to authorize.
   */
  getAuthUrl: protectedProcedure.mutation(() => {
    ensureConfigured("YouTube", YOUTUBE_CLIENT_ID);

    const scopes = [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/yt-analytics.readonly",
    ].join(" ");

    const params = new URLSearchParams({
      client_id: YOUTUBE_CLIENT_ID,
      redirect_uri: YOUTUBE_REDIRECT_URI,
      response_type: "code",
      scope: scopes,
      access_type: "offline",
      prompt: "consent",
    });

    return {
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  }),

  /**
   * Exchange an authorization code for tokens and store them.
   */
  handleCallback: protectedProcedure
    .input(z.object({ code: z.string() }))
    .mutation(async ({ ctx, input }) => {
      ensureConfigured("YouTube", YOUTUBE_CLIENT_ID);
      const userId = ctx.session.user.id;

      // Exchange code for tokens
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: input.code,
          client_id: YOUTUBE_CLIENT_ID,
          client_secret: YOUTUBE_CLIENT_SECRET,
          redirect_uri: YOUTUBE_REDIRECT_URI,
          grant_type: "authorization_code",
        }),
      });

      if (!tokenRes.ok) {
        const err = await tokenRes.text().catch(() => "Unknown error");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `YouTube token exchange failed: ${err}`,
        });
      }

      const tokens = (await tokenRes.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in: number;
        token_type: string;
        scope: string;
      };

      // Upsert the account record
      const existing = await ctx.db.query.accounts.findFirst({
        where: and(
          eq(accounts.userId, userId),
          eq(accounts.provider, "youtube")
        ),
      });

      const expiresAt = Math.floor(Date.now() / 1000) + tokens.expires_in;

      if (existing) {
        await ctx.db
          .update(accounts)
          .set({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token ?? existing.refresh_token,
            expires_at: expiresAt,
            token_type: tokens.token_type,
            scope: tokens.scope,
          })
          .where(eq(accounts.id, existing.id));
      } else {
        await ctx.db.insert(accounts).values({
          userId,
          type: "oauth",
          provider: "youtube",
          providerAccountId: userId, // Will be updated after first sync
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token ?? null,
          expires_at: expiresAt,
          token_type: tokens.token_type,
          scope: tokens.scope,
        });
      }

      return { connected: true };
    }),

  /**
   * Disconnect YouTube by removing stored tokens.
   */
  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await ctx.db
      .delete(accounts)
      .where(
        and(eq(accounts.userId, userId), eq(accounts.provider, "youtube"))
      );

    return { disconnected: true };
  }),

  /**
   * Check whether YouTube is connected.
   */
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const account = await ctx.db.query.accounts.findFirst({
      where: and(
        eq(accounts.userId, userId),
        eq(accounts.provider, "youtube")
      ),
      columns: {
        id: true,
        expires_at: true,
        scope: true,
      },
    });

    if (!account) {
      return { connected: false, configured: !!YOUTUBE_CLIENT_ID };
    }

    const isExpired = account.expires_at
      ? account.expires_at < Math.floor(Date.now() / 1000)
      : false;

    return {
      connected: true,
      configured: true,
      expired: isExpired,
      scope: account.scope,
    };
  }),
});

// -- Instagram sub-router -----------------------------------------------

const instagramRouter = router({
  /**
   * Generate the Instagram OAuth URL.
   */
  getAuthUrl: protectedProcedure.mutation(() => {
    ensureConfigured("Instagram", INSTAGRAM_CLIENT_ID);

    const scopes = [
      "instagram_basic",
      "instagram_manage_insights",
    ].join(",");

    const params = new URLSearchParams({
      client_id: INSTAGRAM_CLIENT_ID,
      redirect_uri: INSTAGRAM_REDIRECT_URI,
      response_type: "code",
      scope: scopes,
    });

    return {
      url: `https://api.instagram.com/oauth/authorize?${params.toString()}`,
    };
  }),

  /**
   * Exchange an authorization code for tokens and store them.
   */
  handleCallback: protectedProcedure
    .input(z.object({ code: z.string() }))
    .mutation(async ({ ctx, input }) => {
      ensureConfigured("Instagram", INSTAGRAM_CLIENT_ID);
      const userId = ctx.session.user.id;

      // Step 1: Exchange code for short-lived token
      const shortTokenRes = await fetch(
        "https://api.instagram.com/oauth/access_token",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: INSTAGRAM_CLIENT_ID,
            client_secret: INSTAGRAM_CLIENT_SECRET,
            grant_type: "authorization_code",
            redirect_uri: INSTAGRAM_REDIRECT_URI,
            code: input.code,
          }),
        }
      );

      if (!shortTokenRes.ok) {
        const err = await shortTokenRes.text().catch(() => "Unknown error");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Instagram short-lived token exchange failed: ${err}`,
        });
      }

      const shortTokenData = (await shortTokenRes.json()) as {
        access_token: string;
        user_id: string;
      };

      // Step 2: Exchange short-lived token for long-lived token
      const longTokenParams = new URLSearchParams({
        grant_type: "ig_exchange_token",
        client_secret: INSTAGRAM_CLIENT_SECRET,
        access_token: shortTokenData.access_token,
      });

      const longTokenRes = await fetch(
        `https://graph.instagram.com/access_token?${longTokenParams.toString()}`
      );

      if (!longTokenRes.ok) {
        const err = await longTokenRes.text().catch(() => "Unknown error");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `Instagram long-lived token exchange failed: ${err}`,
        });
      }

      const longTokenData = (await longTokenRes.json()) as {
        access_token: string;
        token_type: string;
        expires_in: number;
      };

      // Upsert the account record
      const existing = await ctx.db.query.accounts.findFirst({
        where: and(
          eq(accounts.userId, userId),
          eq(accounts.provider, "instagram")
        ),
      });

      const expiresAt =
        Math.floor(Date.now() / 1000) + longTokenData.expires_in;

      if (existing) {
        await ctx.db
          .update(accounts)
          .set({
            access_token: longTokenData.access_token,
            providerAccountId: shortTokenData.user_id,
            expires_at: expiresAt,
            token_type: longTokenData.token_type,
          })
          .where(eq(accounts.id, existing.id));
      } else {
        await ctx.db.insert(accounts).values({
          userId,
          type: "oauth",
          provider: "instagram",
          providerAccountId: shortTokenData.user_id,
          access_token: longTokenData.access_token,
          expires_at: expiresAt,
          token_type: longTokenData.token_type,
          scope: "instagram_basic,instagram_manage_insights",
        });
      }

      return { connected: true };
    }),

  /**
   * Disconnect Instagram by removing stored tokens.
   */
  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await ctx.db
      .delete(accounts)
      .where(
        and(eq(accounts.userId, userId), eq(accounts.provider, "instagram"))
      );

    return { disconnected: true };
  }),

  /**
   * Check whether Instagram is connected.
   */
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const account = await ctx.db.query.accounts.findFirst({
      where: and(
        eq(accounts.userId, userId),
        eq(accounts.provider, "instagram")
      ),
      columns: {
        id: true,
        expires_at: true,
        scope: true,
      },
    });

    if (!account) {
      return { connected: false, configured: !!INSTAGRAM_CLIENT_ID };
    }

    const isExpired = account.expires_at
      ? account.expires_at < Math.floor(Date.now() / 1000)
      : false;

    return {
      connected: true,
      configured: true,
      expired: isExpired,
      scope: account.scope,
    };
  }),
});

// -- TikTok sub-router --------------------------------------------------

const tiktokRouter = router({
  /**
   * Generate the TikTok OAuth URL.
   */
  getAuthUrl: protectedProcedure.mutation(() => {
    ensureConfigured("TikTok", TIKTOK_CLIENT_KEY);

    const scopes = ["user.info.basic", "video.list"].join(",");

    const params = new URLSearchParams({
      client_key: TIKTOK_CLIENT_KEY,
      redirect_uri: TIKTOK_REDIRECT_URI,
      response_type: "code",
      scope: scopes,
    });

    return {
      url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`,
    };
  }),

  /**
   * Exchange an authorization code for tokens and store them.
   */
  handleCallback: protectedProcedure
    .input(z.object({ code: z.string() }))
    .mutation(async ({ ctx, input }) => {
      ensureConfigured("TikTok", TIKTOK_CLIENT_KEY);
      const userId = ctx.session.user.id;

      const tokenRes = await fetch(
        "https://open.tiktokapis.com/v2/oauth/token/",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_key: TIKTOK_CLIENT_KEY,
            client_secret: TIKTOK_CLIENT_SECRET,
            code: input.code,
            grant_type: "authorization_code",
            redirect_uri: TIKTOK_REDIRECT_URI,
          }),
        }
      );

      if (!tokenRes.ok) {
        const err = await tokenRes.text().catch(() => "Unknown error");
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: `TikTok token exchange failed: ${err}`,
        });
      }

      const tokens = (await tokenRes.json()) as {
        access_token: string;
        refresh_token: string;
        expires_in: number;
        token_type: string;
        scope: string;
        open_id: string;
      };

      // Upsert the account record
      const existing = await ctx.db.query.accounts.findFirst({
        where: and(
          eq(accounts.userId, userId),
          eq(accounts.provider, "tiktok")
        ),
      });

      const expiresAt = Math.floor(Date.now() / 1000) + tokens.expires_in;

      if (existing) {
        await ctx.db
          .update(accounts)
          .set({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            providerAccountId: tokens.open_id,
            expires_at: expiresAt,
            token_type: tokens.token_type,
            scope: tokens.scope,
          })
          .where(eq(accounts.id, existing.id));
      } else {
        await ctx.db.insert(accounts).values({
          userId,
          type: "oauth",
          provider: "tiktok",
          providerAccountId: tokens.open_id,
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expires_at: expiresAt,
          token_type: tokens.token_type,
          scope: tokens.scope,
        });
      }

      return { connected: true };
    }),

  /**
   * Disconnect TikTok by removing stored tokens.
   */
  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    await ctx.db
      .delete(accounts)
      .where(
        and(eq(accounts.userId, userId), eq(accounts.provider, "tiktok"))
      );

    return { disconnected: true };
  }),

  /**
   * Check whether TikTok is connected.
   */
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const account = await ctx.db.query.accounts.findFirst({
      where: and(
        eq(accounts.userId, userId),
        eq(accounts.provider, "tiktok")
      ),
      columns: {
        id: true,
        expires_at: true,
        scope: true,
      },
    });

    if (!account) {
      return { connected: false, configured: !!TIKTOK_CLIENT_KEY };
    }

    const isExpired = account.expires_at
      ? account.expires_at < Math.floor(Date.now() / 1000)
      : false;

    return {
      connected: true,
      configured: true,
      expired: isExpired,
      scope: account.scope,
    };
  }),
});

// -- Combined integrations router ---------------------------------------

export const integrationsRouter = router({
  youtube: youtubeRouter,
  instagram: instagramRouter,
  tiktok: tiktokRouter,
});
