"use client";

import { useState } from "react";
import {
  Sparkles,
  Loader2,
  Check,
  X,
  RefreshCw,
  Hash,
  FileText,
  Zap,
  ChevronLeft,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";

// ── Types ───────────────────────────────────────────────────

type GenerationMode = "full-script" | "hooks" | "caption";

interface CreatorVisionData {
  coreMessage?: string | null;
  avatar?: string | null;
  uniqueness?: string | null;
  brandVoice?: string | null;
}

interface ContentPieceData {
  id: string;
  title?: string | null;
  mission?: string | null;
  platform?: string | null;
  pillarId?: string | null;
  pillar?: { name: string; color: string | null } | null;
}

interface ScriptData {
  hook: string;
  hookType: string;
  problem: string;
  promise: string;
  credibility: string;
  deliveryPoints: { text: string; pacingNote?: string; sortOrder: number }[];
  cta: string;
  ctaType: string;
  caption: string;
}

interface GeneratedScript {
  hook: string;
  hookType?: string;
  problem: string;
  promise: string;
  credibility: string;
  deliveryPoints?: { text: string; pacingNote?: string; sortOrder: number }[];
  cta: string;
  ctaType?: string;
  caption?: string;
}

interface GeneratedHook {
  text: string;
  hookType: string;
  reasoning?: string;
}

interface AIScriptPanelProps {
  scriptData: ScriptData;
  contentPiece: ContentPieceData | null | undefined;
  creatorVision: CreatorVisionData | null | undefined;
  onApplyScript: (script: GeneratedScript) => void;
  onApplyHook: (hookText: string, hookType: string) => void;
  onApplyCaption: (caption: string) => void;
}

// ── Loading Dots ────────────────────────────────────────────

function LoadingDots() {
  return (
    <span className="inline-flex items-center gap-0.5">
      <span className="animate-bounce [animation-delay:0ms] inline-block h-1.5 w-1.5 rounded-full bg-current" />
      <span className="animate-bounce [animation-delay:150ms] inline-block h-1.5 w-1.5 rounded-full bg-current" />
      <span className="animate-bounce [animation-delay:300ms] inline-block h-1.5 w-1.5 rounded-full bg-current" />
    </span>
  );
}

// ── Component ───────────────────────────────────────────────

export function AIScriptPanel({
  scriptData,
  contentPiece,
  creatorVision,
  onApplyScript,
  onApplyHook,
  onApplyCaption,
}: AIScriptPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<GenerationMode | null>(null);
  const [topicOverride, setTopicOverride] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Generation results
  const [generatedScript, setGeneratedScript] =
    useState<GeneratedScript | null>(null);
  const [generatedHooks, setGeneratedHooks] = useState<GeneratedHook[]>([]);
  const [generatedCaption, setGeneratedCaption] = useState<string | null>(null);
  const [generatedHashtags, setGeneratedHashtags] = useState<string[]>([]);

  // tRPC mutations
  const generateScriptMutation = trpc.ai.generateScript.useMutation();
  const generateHooksMutation = trpc.ai.generateHooks.useMutation();
  const generateCaptionMutation = trpc.ai.generateCaption.useMutation();

  const isLoading =
    generateScriptMutation.isPending ||
    generateHooksMutation.isPending ||
    generateCaptionMutation.isPending;

  const visionPayload = creatorVision
    ? {
        coreMessage: creatorVision.coreMessage ?? undefined,
        avatar: creatorVision.avatar ?? undefined,
        uniqueness: creatorVision.uniqueness ?? undefined,
        brandVoice: creatorVision.brandVoice ?? undefined,
      }
    : undefined;

  const topic = topicOverride.trim() || contentPiece?.title || "";

  // ── Handlers ──────────────────────────────────────────────

  const handleGenerateScript = async () => {
    if (!topic) return;
    setError(null);
    setGeneratedScript(null);
    try {
      const result = await generateScriptMutation.mutateAsync({
        topic,
        pillar: contentPiece?.pillar?.name,
        mission: contentPiece?.mission ?? undefined,
        creatorVision: visionPayload,
      });
      setGeneratedScript(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate script. Please try again."
      );
    }
  };

  const handleGenerateHooks = async () => {
    if (!topic) return;
    setError(null);
    setGeneratedHooks([]);
    try {
      const result = await generateHooksMutation.mutateAsync({
        topic,
        pillar: contentPiece?.pillar?.name,
        mission: contentPiece?.mission ?? undefined,
        creatorVision: visionPayload,
      });
      setGeneratedHooks(result.hooks);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate hooks. Please try again."
      );
    }
  };

  const handleGenerateCaption = async () => {
    setError(null);
    setGeneratedCaption(null);
    setGeneratedHashtags([]);

    const scriptContent = [
      scriptData.hook,
      scriptData.problem,
      scriptData.promise,
      scriptData.credibility,
      scriptData.deliveryPoints.map((dp) => dp.text).join("\n"),
      scriptData.cta,
    ]
      .filter(Boolean)
      .join("\n\n");

    if (!scriptContent.trim()) {
      setError("Write some script content first before generating a caption.");
      return;
    }

    try {
      const result = await generateCaptionMutation.mutateAsync({
        scriptContent,
        platform: contentPiece?.platform ?? "instagram",
        mission: contentPiece?.mission ?? undefined,
        creatorVision: visionPayload,
      });
      setGeneratedCaption(result.caption);
      setGeneratedHashtags(result.hashtags ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate caption. Please try again."
      );
    }
  };

  const handleGenerate = () => {
    switch (mode) {
      case "full-script":
        handleGenerateScript();
        break;
      case "hooks":
        handleGenerateHooks();
        break;
      case "caption":
        handleGenerateCaption();
        break;
    }
  };

  const resetResults = () => {
    setGeneratedScript(null);
    setGeneratedHooks([]);
    setGeneratedCaption(null);
    setGeneratedHashtags([]);
    setError(null);
  };

  const handleBack = () => {
    if (generatedScript || generatedHooks.length > 0 || generatedCaption) {
      resetResults();
    } else if (mode) {
      setMode(null);
      resetResults();
    } else {
      setIsOpen(false);
    }
  };

  // ── Closed state ──────────────────────────────────────────

  if (!isOpen) {
    return (
      <Button
        variant="outline"
        className="w-full gap-2"
        onClick={() => setIsOpen(true)}
      >
        <Sparkles className="h-4 w-4" />
        Generate with AI
      </Button>
    );
  }

  // ── Open panel ────────────────────────────────────────────

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-violet-500" />
            AI Generate
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0"
            onClick={handleBack}
          >
            {mode ? (
              <ChevronLeft className="h-4 w-4" />
            ) : (
              <X className="h-4 w-4" />
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Mode selection */}
        {!mode && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Choose what to generate:
            </p>
            <button
              onClick={() => {
                setMode("full-script");
                resetResults();
              }}
              className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50"
            >
              <FileText className="h-5 w-5 shrink-0 text-violet-500" />
              <div>
                <p className="text-sm font-medium">Full Script</p>
                <p className="text-[10px] text-muted-foreground">
                  Generate all 6 framework sections
                </p>
              </div>
            </button>
            <button
              onClick={() => {
                setMode("hooks");
                resetResults();
              }}
              className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50"
            >
              <Zap className="h-5 w-5 shrink-0 text-amber-500" />
              <div>
                <p className="text-sm font-medium">Hooks Only</p>
                <p className="text-[10px] text-muted-foreground">
                  Get 3-5 hook variations to choose from
                </p>
              </div>
            </button>
            <button
              onClick={() => {
                setMode("caption");
                resetResults();
              }}
              className="flex w-full items-center gap-3 rounded-lg border border-border p-3 text-left transition-colors hover:bg-muted/50"
            >
              <Hash className="h-5 w-5 shrink-0 text-blue-500" />
              <div>
                <p className="text-sm font-medium">Caption</p>
                <p className="text-[10px] text-muted-foreground">
                  Generate caption from current script
                </p>
              </div>
            </button>
          </div>
        )}

        {/* Full Script generation form */}
        {mode === "full-script" && !generatedScript && (
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">
                Topic
              </Label>
              <Textarea
                placeholder={
                  contentPiece?.title
                    ? `Using: "${contentPiece.title}"`
                    : "Enter a topic for the script..."
                }
                value={topicOverride}
                onChange={(e) => setTopicOverride(e.target.value)}
                className="min-h-[60px] text-xs"
              />
              {contentPiece?.title && !topicOverride && (
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Will use content piece title as topic
                </p>
              )}
            </div>

            {contentPiece?.mission && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground">
                  Mission:
                </span>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {contentPiece.mission}
                </Badge>
              </div>
            )}

            {creatorVision && (
              <div className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-emerald-500" />
                <span className="text-[10px] text-muted-foreground">
                  Creator Vision loaded
                </span>
              </div>
            )}

            <Button
              size="sm"
              className="w-full gap-2"
              onClick={handleGenerate}
              disabled={isLoading || !topic}
            >
              {isLoading ? (
                <>
                  Generating <LoadingDots />
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Full Script
                </>
              )}
            </Button>
          </div>
        )}

        {/* Full Script result */}
        {mode === "full-script" && generatedScript && (
          <div className="space-y-3">
            <div className="rounded-lg border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-800 dark:bg-violet-950/20">
              <p className="text-xs font-medium text-violet-700 dark:text-violet-300 mb-2">
                Generated Script Preview
              </p>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div>
                  <span className="font-medium text-foreground">Hook:</span>{" "}
                  {generatedScript.hook.slice(0, 80)}
                  {generatedScript.hook.length > 80 ? "..." : ""}
                </div>
                <div>
                  <span className="font-medium text-foreground">Problem:</span>{" "}
                  {generatedScript.problem.slice(0, 80)}
                  {generatedScript.problem.length > 80 ? "..." : ""}
                </div>
                <div>
                  <span className="font-medium text-foreground">Promise:</span>{" "}
                  {generatedScript.promise.slice(0, 80)}
                  {generatedScript.promise.length > 80 ? "..." : ""}
                </div>
                <div>
                  <span className="font-medium text-foreground">
                    Credibility:
                  </span>{" "}
                  {generatedScript.credibility.slice(0, 80)}
                  {generatedScript.credibility.length > 80 ? "..." : ""}
                </div>
                {generatedScript.deliveryPoints &&
                  generatedScript.deliveryPoints.length > 0 && (
                    <div>
                      <span className="font-medium text-foreground">
                        Delivery:
                      </span>{" "}
                      {generatedScript.deliveryPoints.length} points
                    </div>
                  )}
                <div>
                  <span className="font-medium text-foreground">CTA:</span>{" "}
                  {generatedScript.cta.slice(0, 80)}
                  {generatedScript.cta.length > 80 ? "..." : ""}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                className="flex-1 gap-1.5"
                onClick={() => {
                  onApplyScript(generatedScript);
                  setIsOpen(false);
                  resetResults();
                  setMode(null);
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Apply to Editor
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleGenerate}
                disabled={isLoading}
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    isLoading && "animate-spin"
                  )}
                />
                Retry
              </Button>
            </div>
          </div>
        )}

        {/* Hooks generation form */}
        {mode === "hooks" && generatedHooks.length === 0 && !isLoading && (
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">
                Topic
              </Label>
              <Textarea
                placeholder={
                  contentPiece?.title
                    ? `Using: "${contentPiece.title}"`
                    : "Enter a topic for hook generation..."
                }
                value={topicOverride}
                onChange={(e) => setTopicOverride(e.target.value)}
                className="min-h-[60px] text-xs"
              />
            </div>

            <Button
              size="sm"
              className="w-full gap-2"
              onClick={handleGenerate}
              disabled={isLoading || !topic}
            >
              <Zap className="h-3.5 w-3.5" />
              Generate Hooks
            </Button>
          </div>
        )}

        {/* Hooks loading */}
        {mode === "hooks" && isLoading && (
          <div className="flex flex-col items-center gap-2 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-amber-500" />
            <p className="text-xs text-muted-foreground">
              Crafting hooks <LoadingDots />
            </p>
          </div>
        )}

        {/* Hooks result */}
        {mode === "hooks" && generatedHooks.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium">
              Choose a hook ({generatedHooks.length} options):
            </p>
            {generatedHooks.map((hookItem, index) => (
              <button
                key={index}
                onClick={() => {
                  onApplyHook(hookItem.text, hookItem.hookType);
                  setIsOpen(false);
                  resetResults();
                  setMode(null);
                }}
                className="w-full rounded-lg border border-border p-3 text-left transition-colors hover:border-amber-400 hover:bg-amber-50/50 dark:hover:bg-amber-950/20"
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 shrink-0"
                  >
                    {hookItem.hookType}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed">{hookItem.text}</p>
                {hookItem.reasoning && (
                  <p className="mt-1.5 text-[10px] text-muted-foreground italic">
                    {hookItem.reasoning}
                  </p>
                )}
              </button>
            ))}

            <Separator />

            <Button
              variant="outline"
              size="sm"
              className="w-full gap-1.5"
              onClick={handleGenerate}
              disabled={isLoading}
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", isLoading && "animate-spin")}
              />
              Generate More
            </Button>
          </div>
        )}

        {/* Caption generation form */}
        {mode === "caption" && !generatedCaption && !isLoading && (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Generate a caption based on your current script content.
            </p>
            {contentPiece?.platform && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted-foreground">
                  Platform:
                </span>
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {contentPiece.platform.charAt(0).toUpperCase() +
                    contentPiece.platform.slice(1)}
                </Badge>
              </div>
            )}

            <Button
              size="sm"
              className="w-full gap-2"
              onClick={handleGenerate}
              disabled={isLoading}
            >
              <Hash className="h-3.5 w-3.5" />
              Generate Caption
            </Button>
          </div>
        )}

        {/* Caption loading */}
        {mode === "caption" && isLoading && (
          <div className="flex flex-col items-center gap-2 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
            <p className="text-xs text-muted-foreground">
              Writing caption <LoadingDots />
            </p>
          </div>
        )}

        {/* Caption result */}
        {mode === "caption" && generatedCaption && (
          <div className="space-y-3">
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 dark:border-blue-800 dark:bg-blue-950/20">
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300 mb-2">
                Generated Caption
              </p>
              <p className="text-xs leading-relaxed whitespace-pre-wrap">
                {generatedCaption}
              </p>
              {generatedHashtags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {generatedHashtags.map((tag, i) => (
                    <Badge
                      key={i}
                      variant="secondary"
                      className="text-[10px]"
                    >
                      {tag.startsWith("#") ? tag : `#${tag}`}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button
                size="sm"
                className="flex-1 gap-1.5"
                onClick={() => {
                  const fullCaption = generatedHashtags.length > 0
                    ? `${generatedCaption}\n\n${generatedHashtags.map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" ")}`
                    : generatedCaption;
                  onApplyCaption(fullCaption);
                  setIsOpen(false);
                  resetResults();
                  setMode(null);
                }}
              >
                <Check className="h-3.5 w-3.5" />
                Apply Caption
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={handleGenerate}
                disabled={isLoading}
              >
                <RefreshCw
                  className={cn(
                    "h-3.5 w-3.5",
                    isLoading && "animate-spin"
                  )}
                />
                Retry
              </Button>
            </div>
          </div>
        )}

        {/* Full Script loading */}
        {mode === "full-script" &&
          !generatedScript &&
          generateScriptMutation.isPending && (
            <div className="flex flex-col items-center gap-2 py-6">
              <Loader2 className="h-6 w-6 animate-spin text-violet-500" />
              <p className="text-xs text-muted-foreground">
                Generating script <LoadingDots />
              </p>
            </div>
          )}

        {/* Error state */}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-xs text-destructive">{error}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2 w-full gap-1.5"
              onClick={handleGenerate}
              disabled={isLoading}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
