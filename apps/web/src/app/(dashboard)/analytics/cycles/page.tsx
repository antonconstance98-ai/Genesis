"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Target,
  ChevronDown,
  ChevronUp,
  Sparkles,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

// ── Main Page ──────────────────────────────────────────────

export default function CyclesPage() {
  const cycleQuery = trpc.analytics.getCycleData.useQuery({});
  const rawData = cycleQuery.data;

  // getCycleData returns a single cycle or array; we always call with {} so expect array
  const cycles = Array.isArray(rawData) ? rawData : rawData ? [rawData] : [];
  const currentCycleRaw = cycles.find((c) => !c.completedAt);
  const pastCyclesRaw = cycles.filter((c) => c.completedAt);

  const currentCycle = currentCycleRaw
    ? {
        cycleNumber: currentCycleRaw.cycleNumber ?? 1,
        videoCount: currentCycleRaw.videoCount ?? 0,
        targetCount: 20,
        analysisAvailable:
          !!currentCycleRaw.analysis || !!currentCycleRaw.patterns,
        analysis: currentCycleRaw.patterns as
          | {
              patterns?: { name: string; description: string; confidence: number }[];
              recommendations?: string[];
              topPerformingAttributes?: { attribute: string; impact: string }[];
            }
          | undefined,
      }
    : null;

  const pastCycles = pastCyclesRaw.map((c) => ({
    cycleNumber: c.cycleNumber ?? 0,
    videoCount: c.videoCount ?? 0,
    completedAt: c.completedAt?.toISOString(),
    analysis: c.patterns as
      | {
          patterns?: { name: string; description: string; confidence: number }[];
          recommendations?: string[];
          topPerformingAttributes?: { attribute: string; impact: string }[];
        }
      | undefined,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2">
        <Link href="/analytics">
          <Button variant="ghost" size="sm" className="w-fit">
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back to Analytics
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            100-Video Rule Engine
          </h1>
          <p className="text-muted-foreground">
            Track your content in 20-video cycles. The 100-Video Rule uses
            Bayesian analysis across 5 cycles to discover what makes your
            content resonate.
          </p>
        </div>
      </div>

      {/* Loading state */}
      {cycleQuery.isLoading && <CyclesLoading />}

      {/* Empty state */}
      {!cycleQuery.isLoading && !currentCycle && (
        <EmptyState
          icon={Target}
          title="No cycles started yet"
          description="Once you start posting tracked content, Genesis will automatically group your videos into 20-video cycles and analyze performance patterns."
        />
      )}

      {/* Current Cycle */}
      {!cycleQuery.isLoading && currentCycle && (
        <CurrentCycleCard cycle={currentCycle} />
      )}

      {/* Past Cycles */}
      {!cycleQuery.isLoading && pastCycles.length > 0 && (
        <PastCyclesList cycles={pastCycles} />
      )}

      {/* How it works */}
      <HowItWorksCard />
    </div>
  );
}

// ── Current Cycle Card ─────────────────────────────────────

function CurrentCycleCard({
  cycle,
}: {
  cycle: {
    cycleNumber: number;
    videoCount: number;
    targetCount: number;
    analysisAvailable?: boolean;
    analysis?: {
      patterns?: {
        name: string;
        description: string;
        confidence: number;
      }[];
      recommendations?: string[];
      topPerformingAttributes?: { attribute: string; impact: string }[];
    };
  };
}) {
  const progress = Math.min(
    (cycle.videoCount / cycle.targetCount) * 100,
    100
  );
  const isComplete = cycle.videoCount >= cycle.targetCount;

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Target className="h-5 w-5" />
            Current Cycle
          </CardTitle>
          <Badge
            variant={isComplete ? "default" : "outline"}
            className="text-xs"
          >
            Cycle {cycle.cycleNumber}
          </Badge>
        </div>
        <CardDescription>
          {isComplete
            ? "This cycle is complete. Review the analysis below."
            : `${cycle.targetCount - cycle.videoCount} more videos to complete this cycle.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">
              {cycle.videoCount} / {cycle.targetCount} videos
            </span>
            <span className="text-muted-foreground">
              {progress.toFixed(0)}%
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all",
                isComplete ? "bg-green-500" : "bg-primary"
              )}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Analysis (if available) */}
        {cycle.analysisAvailable && cycle.analysis && (
          <>
            <Separator />
            <CycleAnalysis analysis={cycle.analysis} />
          </>
        )}

        {cycle.analysisAvailable && !cycle.analysis && (
          <>
            <Separator />
            <div className="flex items-center gap-2 rounded-md bg-primary/5 p-3">
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">
                Analysis is available for this cycle.
              </span>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ── Cycle Analysis ─────────────────────────────────────────

function CycleAnalysis({
  analysis,
}: {
  analysis: {
    patterns?: {
      name: string;
      description: string;
      confidence: number;
    }[];
    recommendations?: string[];
    topPerformingAttributes?: { attribute: string; impact: string }[];
  };
}) {
  return (
    <div className="space-y-4">
      {/* Detected Patterns */}
      {analysis.patterns && analysis.patterns.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Detected Patterns</h4>
          <div className="space-y-2">
            {analysis.patterns.map((pattern, i) => (
              <div
                key={i}
                className="rounded-md border border-border p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{pattern.name}</span>
                  <ConfidenceBadge confidence={pattern.confidence} />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {pattern.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top Performing Attributes */}
      {analysis.topPerformingAttributes &&
        analysis.topPerformingAttributes.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">
              Top Performing Attributes
            </h4>
            <div className="space-y-1">
              {analysis.topPerformingAttributes.map((attr, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm"
                >
                  <span>{attr.attribute}</span>
                  <span className="text-xs text-muted-foreground">
                    {attr.impact}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Recommendations */}
      {analysis.recommendations && analysis.recommendations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Recommendations</h4>
          <ul className="list-disc space-y-1 pl-4">
            {analysis.recommendations.map((rec, i) => (
              <li key={i} className="text-sm text-muted-foreground">
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Confidence Badge ───────────────────────────────────────

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const pct = (confidence * 100).toFixed(0);
  const level =
    confidence >= 0.8
      ? "high"
      : confidence >= 0.5
        ? "medium"
        : "low";
  const colorClass =
    level === "high"
      ? "text-green-600 border-green-200 bg-green-50"
      : level === "medium"
        ? "text-amber-600 border-amber-200 bg-amber-50"
        : "text-red-500 border-red-200 bg-red-50";

  return (
    <Badge
      variant="outline"
      className={cn("text-[10px] px-1.5 py-0", colorClass)}
    >
      {pct}% confidence
    </Badge>
  );
}

// ── Past Cycles List ───────────────────────────────────────

function PastCyclesList({
  cycles,
}: {
  cycles: {
    cycleNumber: number;
    videoCount: number;
    completedAt?: string;
    analysis?: {
      patterns?: {
        name: string;
        description: string;
        confidence: number;
      }[];
      recommendations?: string[];
      topPerformingAttributes?: { attribute: string; impact: string }[];
    };
  }[];
}) {
  const [expandedCycle, setExpandedCycle] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Past Cycles</h2>
      {cycles.map((cycle) => {
        const isExpanded = expandedCycle === cycle.cycleNumber;
        return (
          <Card key={cycle.cycleNumber}>
            <CardHeader
              className="cursor-pointer"
              onClick={() =>
                setExpandedCycle((prev) =>
                  prev === cycle.cycleNumber ? null : cycle.cycleNumber
                )
              }
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <CardTitle className="text-base">
                    Cycle {cycle.cycleNumber}
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0"
                  >
                    {cycle.videoCount} videos
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  {cycle.completedAt && (
                    <span className="text-xs text-muted-foreground">
                      Completed{" "}
                      {new Date(cycle.completedAt).toLocaleDateString()}
                    </span>
                  )}
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </CardHeader>

            {isExpanded && (
              <CardContent>
                {cycle.analysis ? (
                  <CycleAnalysis analysis={cycle.analysis} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No detailed analysis available for this cycle.
                  </p>
                )}
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}

// ── How It Works Card ──────────────────────────────────────

function HowItWorksCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-5 w-5" />
          How the 100-Video Rule Works
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              step: "1",
              title: "Post Content",
              desc: "Create and post videos as part of your regular schedule.",
            },
            {
              step: "2",
              title: "20-Video Cycle",
              desc: "Every 20 videos completes a cycle for analysis.",
            },
            {
              step: "3",
              title: "Pattern Detection",
              desc: "Bayesian analysis finds what attributes correlate with performance.",
            },
            {
              step: "4",
              title: "Recommendations",
              desc: "Get actionable suggestions based on detected patterns.",
            },
            {
              step: "5",
              title: "5 Cycles = Mastery",
              desc: "After 100 videos (5 cycles), you'll have a deep understanding of your audience.",
            },
          ].map((item) => (
            <div key={item.step} className="text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {item.step}
              </div>
              <h4 className="mt-2 text-sm font-semibold">{item.title}</h4>
              <p className="mt-1 text-xs text-muted-foreground">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Loading State ──────────────────────────────────────────

function CyclesLoading() {
  return (
    <div className="space-y-4">
      {/* Current cycle skeleton */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-5 w-16" />
          </div>
          <Skeleton className="h-4 w-56" />
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 w-12" />
          </div>
          <Skeleton className="h-3 w-full rounded-full" />
        </CardContent>
      </Card>

      {/* Past cycles skeleton */}
      {Array.from({ length: 2 }).map((_, i) => (
        <Card key={i}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-full" />
                <Skeleton className="h-5 w-20" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-4 w-32" />
            </div>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
