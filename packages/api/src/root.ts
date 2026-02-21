import { router } from "./trpc";
import { creatorVisionRouter } from "./routers/creatorVision";
import { pillarsRouter } from "./routers/pillars";
import { visionReviewsRouter } from "./routers/visionReviews";
import { contentPiecesRouter } from "./routers/contentPieces";
import { calendarRouter } from "./routers/calendar";
import { seriesRouter } from "./routers/series";
import { scriptsRouter } from "./routers/scripts";
import { burnoutRouter } from "./routers/burnout";
import { settingsRouter } from "./routers/settings";
import { aiRouter } from "./routers/ai";
import { researchRouter } from "./routers/research";
import { reservoirRouter } from "./routers/reservoir";
import { dashboardRouter } from "./routers/dashboard";
import { analyticsRouter } from "./routers/analytics";
import { integrationsRouter } from "./routers/integrations";
import { radarRouter } from "./routers/radar";
import { assetsRouter } from "./routers/assets";

export const appRouter = router({
  creatorVision: creatorVisionRouter,
  pillars: pillarsRouter,
  visionReviews: visionReviewsRouter,
  contentPieces: contentPiecesRouter,
  calendar: calendarRouter,
  series: seriesRouter,
  scripts: scriptsRouter,
  burnout: burnoutRouter,
  settings: settingsRouter,
  ai: aiRouter,
  research: researchRouter,
  reservoir: reservoirRouter,
  dashboard: dashboardRouter,
  analytics: analyticsRouter,
  integrations: integrationsRouter,
  radar: radarRouter,
  assets: assetsRouter,
});

export type AppRouter = typeof appRouter;
