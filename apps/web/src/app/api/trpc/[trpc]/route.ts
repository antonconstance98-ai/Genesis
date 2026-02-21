import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "@genesis/api";
import { auth } from "@/lib/auth";
import { db } from "@genesis/db";

export const dynamic = "force-dynamic";

const handler = async (req: Request) => {
  const session = await auth();

  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => ({
      db,
      session: session?.user
        ? {
            user: {
              id: session.user.id!,
              email: session.user.email!,
              name: session.user.name ?? null,
            },
          }
        : null,
    }),
  });
};

export { handler as GET, handler as POST };
