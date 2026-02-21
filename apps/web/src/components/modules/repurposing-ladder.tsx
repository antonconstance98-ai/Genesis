"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Lightbulb,
  GitBranch,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ContentFormat } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";

// ── Types ──────────────────────────────────────────────────

interface ContentPieceData {
  id: string;
  title: string;
  format?: string | null;
  platform?: string | null;
  parentContentId?: string | null;
  views?: number;
  avgViews?: number;
  children?: { id: string; title: string; format?: string | null }[];
}

interface RepurposingLadderProps {
  contentPiece: ContentPieceData;
}

// ── Ladder Configuration ───────────────────────────────────

const FORMAT_HIERARCHY: Record<
  string,
  {
    level: number;
    label: string;
    escalateTo?: { format: string; label: string };
    condenseTo?: { format: string; label: string };
  }
> = {
  [ContentFormat.STORY]: {
    level: 1,
    label: "Story",
    escalateTo: { format: ContentFormat.REEL, label: "Reel" },
  },
  [ContentFormat.POST]: {
    level: 2,
    label: "Post",
    escalateTo: { format: ContentFormat.REEL, label: "Reel" },
  },
  [ContentFormat.REEL]: {
    level: 3,
    label: "Short-form Reel",
    escalateTo: { format: ContentFormat.SHORT_FORM, label: "Short-form Video" },
    condenseTo: { format: ContentFormat.STORY, label: "Story" },
  },
  [ContentFormat.SHORT_FORM]: {
    level: 4,
    label: "Short-form Video",
    escalateTo: { format: ContentFormat.LONG_FORM, label: "YouTube Long-form" },
    condenseTo: { format: ContentFormat.REEL, label: "Reel" },
  },
  [ContentFormat.CAROUSEL]: {
    level: 3,
    label: "Carousel",
    escalateTo: { format: ContentFormat.LONG_FORM, label: "YouTube Long-form" },
    condenseTo: { format: ContentFormat.POST, label: "Post" },
  },
  [ContentFormat.LONG_FORM]: {
    level: 5,
    label: "YouTube Long-form",
    condenseTo: { format: ContentFormat.SHORT_FORM, label: "Short-form Clips" },
  },
  [ContentFormat.LIVE]: {
    level: 5,
    label: "Live Stream",
    condenseTo: { format: ContentFormat.SHORT_FORM, label: "Highlight Clips" },
  },
};

// ── Component ──────────────────────────────────────────────

export function RepurposingLadder({ contentPiece }: RepurposingLadderProps) {
  const router = useRouter();

  const currentFormat = contentPiece.format ?? ContentFormat.SHORT_FORM;
  const hierarchy = FORMAT_HIERARCHY[currentFormat];

  const suggestion = useMemo(() => {
    if (!hierarchy) return null;

    const views = contentPiece.views ?? 0;
    const avgViews = contentPiece.avgViews ?? 0;
    const performanceRatio = avgViews > 0 ? views / avgViews : 0;

    // Escalate if performing above average
    if (performanceRatio >= 1.5 && hierarchy.escalateTo) {
      return {
        direction: "escalate" as const,
        targetFormat: hierarchy.escalateTo.format,
        targetLabel: hierarchy.escalateTo.label,
        reason: `This ${hierarchy.label.toLowerCase()} got ${performanceRatio.toFixed(1)}x your average views -- the topic deserves deeper coverage.`,
      };
    }

    // Condense if it is long-form or could be repurposed
    if (hierarchy.condenseTo) {
      return {
        direction: "condense" as const,
        targetFormat: hierarchy.condenseTo.format,
        targetLabel: hierarchy.condenseTo.label,
        reason: `Repurpose this ${hierarchy.label.toLowerCase()} into ${hierarchy.condenseTo.label.toLowerCase()} to reach a wider audience on other platforms.`,
      };
    }

    // Default escalation
    if (hierarchy.escalateTo) {
      return {
        direction: "escalate" as const,
        targetFormat: hierarchy.escalateTo.format,
        targetLabel: hierarchy.escalateTo.label,
        reason: `Consider developing this ${hierarchy.label.toLowerCase()} into a ${hierarchy.escalateTo.label.toLowerCase()} for deeper engagement.`,
      };
    }

    return null;
  }, [contentPiece, hierarchy]);

  const handleCreateDerivative = () => {
    const params = new URLSearchParams({
      parentContentId: contentPiece.id,
    });
    if (suggestion?.targetFormat) {
      params.set("format", suggestion.targetFormat);
    }
    router.push(`/scripting/new?${params.toString()}`);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <GitBranch className="h-5 w-5" />
          Repurposing Ladder
        </CardTitle>
        <CardDescription>
          Content repurposing suggestions based on performance data.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Current Position */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-medium">Current Format</p>
            <p className="text-sm text-muted-foreground">
              {hierarchy?.label ?? currentFormat}
            </p>
          </div>
        </div>

        {/* Suggestion */}
        {suggestion && (
          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3">
            <div className="flex items-center gap-2">
              {suggestion.direction === "escalate" ? (
                <ArrowUp className="h-4 w-4 text-green-600" />
              ) : (
                <ArrowDown className="h-4 w-4 text-blue-600" />
              )}
              <p className="text-sm font-semibold">
                {suggestion.direction === "escalate"
                  ? "Escalate"
                  : "Condense"}{" "}
                to {suggestion.targetLabel}
              </p>
            </div>

            <div className="flex items-start gap-2">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-sm text-muted-foreground">
                {suggestion.reason}
              </p>
            </div>

            <Button
              size="sm"
              className="gap-1"
              onClick={handleCreateDerivative}
            >
              Create Derivative
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        {!suggestion && (
          <p className="text-sm text-muted-foreground">
            No repurposing suggestions available for this content format at the
            moment.
          </p>
        )}

        {/* Lineage View */}
        {(contentPiece.parentContentId ||
          (contentPiece.children && contentPiece.children.length > 0)) && (
          <div className="space-y-2">
            <h4 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Content Lineage
            </h4>

            {contentPiece.parentContentId && (
              <div className="flex items-center gap-2 text-sm">
                <Badge variant="outline" className="text-[10px] px-1.5">
                  Parent
                </Badge>
                <button
                  className="text-primary hover:underline"
                  onClick={() =>
                    router.push(
                      `/analytics/${contentPiece.parentContentId}`
                    )
                  }
                >
                  View parent content
                  <ChevronRight className="ml-0.5 inline h-3 w-3" />
                </button>
              </div>
            )}

            {contentPiece.children && contentPiece.children.length > 0 && (
              <div className="space-y-1">
                {contentPiece.children.map((child) => (
                  <div
                    key={child.id}
                    className="flex items-center gap-2 text-sm"
                  >
                    <Badge variant="outline" className="text-[10px] px-1.5">
                      Derivative
                    </Badge>
                    <button
                      className="truncate text-primary hover:underline"
                      onClick={() =>
                        router.push(`/analytics/${child.id}`)
                      }
                    >
                      {child.title}
                      <ChevronRight className="ml-0.5 inline h-3 w-3" />
                    </button>
                    {child.format && (
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {FORMAT_HIERARCHY[child.format]?.label ?? child.format}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
