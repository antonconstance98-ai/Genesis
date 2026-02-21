import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "../trpc";

// ── Helpers ───────────────────────────────────────────────────

const AI_SERVICE_URL =
  process.env.AI_SERVICE_URL ?? "http://localhost:8000";
const AI_SERVICE_API_KEY = process.env.AI_SERVICE_API_KEY ?? "";

async function callAIService<T>(
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  const url = `${AI_SERVICE_URL}${path}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(AI_SERVICE_API_KEY
          ? { "X-API-Key": AI_SERVICE_API_KEY }
          : {}),
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `AI service unreachable at ${url}`,
      cause: err,
    });
  }

  if (!res.ok) {
    const errorBody = await res.text().catch(() => "Unknown error");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `AI service returned ${res.status}: ${errorBody}`,
    });
  }

  const json = (await res.json()) as T;
  return json;
}

// ── Response schemas (used for typing, validated on AI side) ──

const generatedScriptSchema = z.object({
  hook: z.string(),
  hookType: z.string().optional(),
  problem: z.string(),
  promise: z.string(),
  credibility: z.string(),
  deliveryPoints: z
    .array(
      z.object({
        text: z.string(),
        pacingNote: z.string().optional(),
        sortOrder: z.number(),
      })
    )
    .optional(),
  cta: z.string(),
  ctaType: z.string().optional(),
  caption: z.string().optional(),
});

const generatedHooksSchema = z.object({
  hooks: z.array(
    z.object({
      text: z.string(),
      hookType: z.string(),
      reasoning: z.string().optional(),
    })
  ),
});

const regeneratedSectionSchema = z.object({
  content: z.string(),
  reasoning: z.string().optional(),
});

const generatedCaptionSchema = z.object({
  caption: z.string(),
  hashtags: z.array(z.string()).optional(),
});

const suggestedTopicsSchema = z.object({
  topics: z.array(
    z.object({
      title: z.string(),
      description: z.string().optional(),
      mission: z.string().optional(),
      pillar: z.string().optional(),
      reasoning: z.string().optional(),
    })
  ),
});

// ── Router ────────────────────────────────────────────────────

export const aiRouter = router({
  /**
   * Generate a full script from topic + creator context.
   */
  generateScript: protectedProcedure
    .input(
      z.object({
        topic: z.string().min(1),
        pillar: z.string().optional(),
        mission: z.string().optional(),
        creatorVision: z
          .object({
            coreMessage: z.string().optional(),
            avatar: z.string().optional(),
            uniqueness: z.string().optional(),
            brandVoice: z.string().optional(),
          })
          .optional(),
        researchContext: z.string().optional(),
        reservoirItems: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const raw = await callAIService<unknown>(
        "/api/v1/scripts/generate",
        {
          topic: input.topic,
          pillar: input.pillar,
          mission: input.mission,
          creator_vision: input.creatorVision
            ? {
                core_message: input.creatorVision.coreMessage,
                avatar: input.creatorVision.avatar,
                uniqueness: input.creatorVision.uniqueness,
                brand_voice: input.creatorVision.brandVoice,
              }
            : undefined,
          research_context: input.researchContext,
          reservoir_items: input.reservoirItems,
        }
      );
      return generatedScriptSchema.parse(raw);
    }),

  /**
   * Generate multiple hook variations for a topic.
   */
  generateHooks: protectedProcedure
    .input(
      z.object({
        topic: z.string().min(1),
        pillar: z.string().optional(),
        mission: z.string().optional(),
        creatorVision: z
          .object({
            coreMessage: z.string().optional(),
            avatar: z.string().optional(),
            uniqueness: z.string().optional(),
            brandVoice: z.string().optional(),
          })
          .optional(),
        researchContext: z.string().optional(),
        reservoirItems: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const raw = await callAIService<unknown>(
        "/api/v1/scripts/hooks",
        {
          topic: input.topic,
          pillar: input.pillar,
          mission: input.mission,
          creator_vision: input.creatorVision
            ? {
                core_message: input.creatorVision.coreMessage,
                avatar: input.creatorVision.avatar,
                uniqueness: input.creatorVision.uniqueness,
                brand_voice: input.creatorVision.brandVoice,
              }
            : undefined,
          research_context: input.researchContext,
          reservoir_items: input.reservoirItems,
        }
      );
      return generatedHooksSchema.parse(raw);
    }),

  /**
   * Regenerate a single script section with context.
   */
  regenerateSection: protectedProcedure
    .input(
      z.object({
        section: z.string().min(1),
        currentContent: z.string(),
        context: z
          .object({
            topic: z.string().optional(),
            mission: z.string().optional(),
            creatorVision: z
              .object({
                coreMessage: z.string().optional(),
                avatar: z.string().optional(),
                uniqueness: z.string().optional(),
                brandVoice: z.string().optional(),
              })
              .optional(),
            otherSections: z.record(z.string()).optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      const raw = await callAIService<unknown>(
        "/api/v1/scripts/regenerate-section",
        {
          section: input.section,
          current_content: input.currentContent,
          context: input.context
            ? {
                topic: input.context.topic,
                mission: input.context.mission,
                creator_vision: input.context.creatorVision
                  ? {
                      core_message:
                        input.context.creatorVision.coreMessage,
                      avatar: input.context.creatorVision.avatar,
                      uniqueness:
                        input.context.creatorVision.uniqueness,
                      brand_voice:
                        input.context.creatorVision.brandVoice,
                    }
                  : undefined,
                other_sections: input.context.otherSections,
              }
            : undefined,
        }
      );
      return regeneratedSectionSchema.parse(raw);
    }),

  /**
   * Generate a platform caption from script content.
   */
  generateCaption: protectedProcedure
    .input(
      z.object({
        scriptContent: z.string().min(1),
        platform: z.string().min(1),
        mission: z.string().optional(),
        creatorVision: z
          .object({
            coreMessage: z.string().optional(),
            avatar: z.string().optional(),
            uniqueness: z.string().optional(),
            brandVoice: z.string().optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ input }) => {
      const raw = await callAIService<unknown>(
        "/api/v1/scripts/caption",
        {
          script_content: input.scriptContent,
          platform: input.platform,
          mission: input.mission,
          creator_vision: input.creatorVision
            ? {
                core_message: input.creatorVision.coreMessage,
                avatar: input.creatorVision.avatar,
                uniqueness: input.creatorVision.uniqueness,
                brand_voice: input.creatorVision.brandVoice,
              }
            : undefined,
        }
      );
      return generatedCaptionSchema.parse(raw);
    }),

  /**
   * Suggest content topics based on creator vision + pillars.
   */
  suggestTopics: protectedProcedure
    .input(
      z.object({
        creatorVision: z
          .object({
            coreMessage: z.string().optional(),
            avatar: z.string().optional(),
            uniqueness: z.string().optional(),
            brandVoice: z.string().optional(),
          })
          .optional(),
        pillars: z.array(z.string()).optional(),
        recentContent: z.array(z.string()).optional(),
        analyticsData: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const raw = await callAIService<unknown>(
        "/api/v1/suggestions/topics",
        {
          creator_vision: input.creatorVision
            ? {
                core_message: input.creatorVision.coreMessage,
                avatar: input.creatorVision.avatar,
                uniqueness: input.creatorVision.uniqueness,
                brand_voice: input.creatorVision.brandVoice,
              }
            : undefined,
          pillars: input.pillars,
          recent_content: input.recentContent,
          analytics_data: input.analyticsData,
        }
      );
      return suggestedTopicsSchema.parse(raw);
    }),
});
