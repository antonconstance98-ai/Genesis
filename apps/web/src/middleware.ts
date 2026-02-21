import { auth } from "@/lib/auth";
import { NextResponse } from "next/server";

const protectedRoutes = [
  "/command-center",
  "/creator-vision",
  "/strategy",
  "/scripting",
  "/research",
  "/reservoir",
  "/analytics",
  "/radar",
  "/assets",
  "/settings",
];

const publicRoutes = ["/", "/login", "/signup", "/api/auth"];

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Allow public routes and API auth routes
  const isPublicRoute = publicRoutes.some(
    (route) => pathname === route || pathname.startsWith("/api/auth")
  );

  // Allow tRPC API route (auth is handled at the procedure level)
  if (pathname.startsWith("/api/trpc")) {
    return NextResponse.next();
  }

  const isProtectedRoute = protectedRoutes.some((route) =>
    pathname.startsWith(route)
  );

  const isAuthenticated = !!req.auth?.user;

  // Redirect unauthenticated users trying to access protected routes
  if (isProtectedRoute && !isAuthenticated) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect authenticated users who haven't completed onboarding
  if (
    isAuthenticated &&
    isProtectedRoute &&
    !pathname.startsWith("/onboarding")
  ) {
    const session = req.auth;
    // Check if user has completed onboarding
    // The onboardingCompletedAt field is checked via the session
    if (!(session as any)?.user?.onboardingCompletedAt) {
      return NextResponse.redirect(new URL("/onboarding", req.url));
    }
  }

  // Allow onboarding for authenticated users
  if (pathname === "/onboarding" && !isAuthenticated) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon)
     * - public files (e.g. images)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
