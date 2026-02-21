"use client";

import { useState } from "react";
import { Sparkles, Loader2, Check, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// ── Types ───────────────────────────────────────────────────

interface CreatorVisionData {
  coreMessage?: string | null;
  avatar?: string | null;
  uniqueness?: string | null;
  brandVoice?: string | null;
}

interface SectionRegenerateProps {
  /** The section name (e.g. "hook", "problem", "promise") */
  section: string;
  /** Current content of this section */
  currentContent: string;
  /** Context about the content piece for better generation */
  context?: {
    topic?: string;
    mission?: string;
    creatorVision?: CreatorVisionData | null;
    otherSections?: Record<string, string>;
  };
  /** Called when the user accepts the new content */
  onAccept: (newContent: string) => void;
}

// ── Component ───────────────────────────────────────────────

export function SectionRegenerate({
  section,
  currentContent,
  context,
  onAccept,
}: SectionRegenerateProps) {
  const [showPreview, setShowPreview] = useState(false);
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const regenerateMutation = trpc.ai.regenerateSection.useMutation();

  const handleRegenerate = async () => {
    setError(null);
    setGeneratedContent(null);
    setShowPreview(true);

    try {
      const result = await regenerateMutation.mutateAsync({
        section,
        currentContent,
        context: context
          ? {
              topic: context.topic,
              mission: context.mission,
              creatorVision: context.creatorVision
                ? {
                    coreMessage:
                      context.creatorVision.coreMessage ?? undefined,
                    avatar: context.creatorVision.avatar ?? undefined,
                    uniqueness:
                      context.creatorVision.uniqueness ?? undefined,
                    brandVoice:
                      context.creatorVision.brandVoice ?? undefined,
                  }
                : undefined,
              otherSections: context.otherSections,
            }
          : undefined,
      });
      setGeneratedContent(result.content);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to regenerate. Please try again."
      );
    }
  };

  const handleAccept = () => {
    if (generatedContent) {
      onAccept(generatedContent);
    }
    setShowPreview(false);
    setGeneratedContent(null);
    setError(null);
  };

  const handleReject = () => {
    setShowPreview(false);
    setGeneratedContent(null);
    setError(null);
  };

  // ── Preview overlay ───────────────────────────────────────

  if (showPreview) {
    return (
      <div className="mt-2 space-y-2">
        {/* Loading state */}
        {regenerateMutation.isPending && (
          <div className="flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50/50 p-3 dark:border-violet-800 dark:bg-violet-950/20">
            <Loader2 className="h-4 w-4 animate-spin text-violet-500" />
            <span className="text-xs text-muted-foreground">
              Regenerating {section}...
            </span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
            <p className="text-xs text-destructive">{error}</p>
            <div className="mt-2 flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={handleRegenerate}
              >
                <Sparkles className="h-3 w-3" />
                Retry
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs"
                onClick={handleReject}
              >
                Dismiss
              </Button>
            </div>
          </div>
        )}

        {/* Generated content preview */}
        {generatedContent && (
          <div className="space-y-2">
            {/* Current vs new comparison */}
            <div className="rounded-lg border border-border">
              {currentContent && (
                <div className="border-b border-border p-3">
                  <p className="mb-1 text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    Current
                  </p>
                  <p className="text-xs text-muted-foreground line-through leading-relaxed">
                    {currentContent.slice(0, 200)}
                    {currentContent.length > 200 ? "..." : ""}
                  </p>
                </div>
              )}
              <div className="bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
                <p className="mb-1 text-[10px] font-medium text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                  Suggested
                </p>
                <p className="text-xs leading-relaxed whitespace-pre-wrap">
                  {generatedContent}
                </p>
              </div>
            </div>

            {/* Accept / Reject buttons */}
            <div className="flex gap-2">
              <Button
                size="sm"
                className="flex-1 h-7 text-xs gap-1"
                onClick={handleAccept}
              >
                <Check className="h-3 w-3" />
                Accept
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 h-7 text-xs gap-1"
                onClick={handleReject}
              >
                <X className="h-3 w-3" />
                Reject
              </Button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── Inline hover button ───────────────────────────────────

  return (
    <button
      onClick={handleRegenerate}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1",
        "text-[10px] font-medium text-muted-foreground",
        "opacity-0 group-hover:opacity-100 transition-opacity",
        "hover:bg-violet-50 hover:text-violet-600",
        "dark:hover:bg-violet-950/30 dark:hover:text-violet-400"
      )}
    >
      <Sparkles className="h-3 w-3" />
      Regenerate
    </button>
  );
}
