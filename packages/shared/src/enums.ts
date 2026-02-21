export const ContentMission = {
  ATTRACT: "attract",
  NURTURE: "nurture",
  POSITION: "position",
  CONVERT: "convert",
} as const;
export type ContentMission = (typeof ContentMission)[keyof typeof ContentMission];

export const ContentStatus = {
  IDEA: "idea",
  SCRIPTED: "scripted",
  FILMED: "filmed",
  EDITED: "edited",
  SCHEDULED: "scheduled",
  POSTED: "posted",
} as const;
export type ContentStatus = (typeof ContentStatus)[keyof typeof ContentStatus];

export const Platform = {
  YOUTUBE: "youtube",
  INSTAGRAM: "instagram",
  TIKTOK: "tiktok",
} as const;
export type Platform = (typeof Platform)[keyof typeof Platform];

export const ContentFormat = {
  LONG_FORM: "long_form",
  SHORT_FORM: "short_form",
  REEL: "reel",
  STORY: "story",
  CAROUSEL: "carousel",
  LIVE: "live",
  POST: "post",
} as const;
export type ContentFormat = (typeof ContentFormat)[keyof typeof ContentFormat];

export const HookType = {
  QUESTION: "question",
  BOLD_CLAIM: "bold_claim",
  STORY: "story",
  CURIOSITY_GAP: "curiosity_gap",
  CONTRADICTION: "contradiction",
  STATISTIC: "statistic",
  EMPATHY: "empathy",
} as const;
export type HookType = (typeof HookType)[keyof typeof HookType];

export const CtaType = {
  DIRECT: "direct",
  SUBLIMINAL: "subliminal",
} as const;
export type CtaType = (typeof CtaType)[keyof typeof CtaType];

export const MonetizationStage = {
  PRE_MONETIZATION: "pre_monetization",
  EARLY_MONETIZATION: "early_monetization",
  GROWING: "growing",
  ESTABLISHED: "established",
} as const;
export type MonetizationStage =
  (typeof MonetizationStage)[keyof typeof MonetizationStage];

export const BurnoutSignalType = {
  POSTING_GAP: "posting_gap",
  SENTIMENT: "sentiment",
  MANUAL: "manual",
} as const;
export type BurnoutSignalType =
  (typeof BurnoutSignalType)[keyof typeof BurnoutSignalType];

export const ResearchSourceType = {
  REDDIT: "reddit",
  RSS: "rss",
  SCHOLAR: "scholar",
  NEWS: "news",
  YOUTUBE: "youtube",
  MANUAL: "manual",
} as const;
export type ResearchSourceType =
  (typeof ResearchSourceType)[keyof typeof ResearchSourceType];

export const ReservoirCategory = {
  HOOKS: "hooks",
  STORYTELLING: "storytelling",
  VISUAL_SOUND: "visual_sound",
  TEXT_CAPTIONS: "text_captions",
  CTAS: "ctas",
  CONCEPTS: "concepts",
} as const;
export type ReservoirCategory =
  (typeof ReservoirCategory)[keyof typeof ReservoirCategory];

export const AssetType = {
  BROLL: "broll",
  SCREENSHOT: "screenshot",
  GRAPHIC: "graphic",
  AUDIO: "audio",
  TEMPLATE: "template",
} as const;
export type AssetType = (typeof AssetType)[keyof typeof AssetType];

export const BurnoutSeverity = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
} as const;
export type BurnoutSeverity =
  (typeof BurnoutSeverity)[keyof typeof BurnoutSeverity];
