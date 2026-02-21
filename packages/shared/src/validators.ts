import { z } from "zod";
import {
  ContentMission,
  ContentStatus,
  Platform,
  ContentFormat,
  HookType,
  CtaType,
  MonetizationStage,
  BurnoutSignalType,
  BurnoutSeverity,
  ResearchSourceType,
  ReservoirCategory,
  AssetType,
} from "./enums";

// ── Creator Vision ──────────────────────────────────────────

export const creatorVisionSchema = z.object({
  coreMessage: z.string().min(1).max(500),
  avatar: z.object({
    demographics: z.string().max(1000),
    psychographics: z.string().max(1000),
    painPoints: z.string().max(1000),
    aspirations: z.string().max(1000),
  }),
  uniqueness: z.object({
    pain: z.string().max(500),
    passion: z.string().max(500),
    experience: z.string().max(500),
    skills: z.string().max(500),
    intersection: z.string().max(500),
  }),
  monetizationStage: z.nativeEnum(MonetizationStage),
  brandVoice: z.string().max(1000).optional(),
});

export type CreatorVisionInput = z.infer<typeof creatorVisionSchema>;

// ── Content Pillars ─────────────────────────────────────────

export const pillarSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  keywords: z.array(z.string().max(50)).max(50).default([]),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#3b82f6"),
  sortOrder: z.number().int().min(0).default(0),
});

export type PillarInput = z.infer<typeof pillarSchema>;

// ── Content Pieces ──────────────────────────────────────────

export const contentPieceSchema = z.object({
  title: z.string().min(1).max(300),
  topic: z.string().max(500).optional(),
  status: z.nativeEnum(ContentStatus).default(ContentStatus.IDEA),
  mission: z.nativeEnum(ContentMission),
  pillarId: z.string().uuid().optional(),
  platform: z.nativeEnum(Platform).optional(),
  format: z.nativeEnum(ContentFormat).optional(),
  style: z.string().max(200).optional(),
  ladderPosition: z.number().int().min(0).optional(),
  parentContentId: z.string().uuid().optional(),
  scheduledAt: z.coerce.date().optional(),
  postedAt: z.coerce.date().optional(),
  externalIds: z.record(z.string()).optional(),
});

export type ContentPieceInput = z.infer<typeof contentPieceSchema>;

// ── Scripts ─────────────────────────────────────────────────

export const scriptSchema = z.object({
  contentPieceId: z.string().uuid().optional(),
  hook: z.string().max(2000).optional(),
  hookType: z.nativeEnum(HookType).optional(),
  problem: z.string().max(3000).optional(),
  promise: z.string().max(2000).optional(),
  credibility: z.string().max(2000).optional(),
  deliveryPoints: z
    .array(
      z.object({
        text: z.string(),
        pacingNote: z.string().optional(),
        sortOrder: z.number().int(),
      })
    )
    .optional(),
  cta: z.string().max(2000).optional(),
  ctaType: z.nativeEnum(CtaType).optional(),
  caption: z.string().max(5000).optional(),
  shotList: z
    .array(
      z.object({
        description: z.string(),
        completed: z.boolean().default(false),
        sortOrder: z.number().int(),
      })
    )
    .optional(),
  notes: z.string().max(5000).optional(),
  version: z.number().int().default(1),
});

export type ScriptInput = z.infer<typeof scriptSchema>;

// ── Calendar ────────────────────────────────────────────────

export const calendarSlotSchema = z.object({
  date: z.coerce.date(),
  timeSlot: z.string().max(50).optional(),
  platform: z.nativeEnum(Platform).optional(),
  contentPieceId: z.string().uuid().optional(),
  isContentSeason: z.boolean().default(true),
});

export type CalendarSlotInput = z.infer<typeof calendarSlotSchema>;

// ── Signature Series ────────────────────────────────────────

export const signatureSeriesSchema = z.object({
  name: z.string().min(1).max(200),
  cadence: z.string().max(100),
  pillarId: z.string().uuid().optional(),
  mission: z.nativeEnum(ContentMission).optional(),
});

export type SignatureSeriesInput = z.infer<typeof signatureSeriesSchema>;

// ── Vision Review ───────────────────────────────────────────

export const visionReviewSchema = z.object({
  responses: z.record(z.string()),
  aiAnalysis: z.string().optional(),
});

export type VisionReviewInput = z.infer<typeof visionReviewSchema>;

// ── Research Items ──────────────────────────────────────────

export const researchItemSchema = z.object({
  sourceUrl: z.string().url().optional(),
  sourceType: z.nativeEnum(ResearchSourceType),
  title: z.string().min(1).max(500),
  summary: z.string().max(5000).optional(),
  pillarIds: z.array(z.string().uuid()).optional(),
  score: z.number().min(0).max(100).optional(),
  angles: z.array(z.string().max(500)).optional(),
});

export type ResearchItemInput = z.infer<typeof researchItemSchema>;

// ── Reservoir Items ─────────────────────────────────────────

export const reservoirItemSchema = z.object({
  category: z.nativeEnum(ReservoirCategory),
  sourceUrl: z.string().url().optional(),
  note: z.string().max(5000).optional(),
  tags: z.array(z.string().max(50)).max(20).default([]),
});

export type ReservoirItemInput = z.infer<typeof reservoirItemSchema>;

// ── Burnout Signals ─────────────────────────────────────────

export const burnoutSignalSchema = z.object({
  signalType: z.nativeEnum(BurnoutSignalType),
  severity: z.nativeEnum(BurnoutSeverity),
  message: z.string().max(1000).optional(),
});

export type BurnoutSignalInput = z.infer<typeof burnoutSignalSchema>;

// ── Assets ──────────────────────────────────────────────────

export const assetSchema = z.object({
  type: z.nativeEnum(AssetType),
  tags: z.array(z.string().max(50)).max(30).default([]),
  name: z.string().min(1).max(300),
  url: z.string().url().optional(),
});

export type AssetInput = z.infer<typeof assetSchema>;
