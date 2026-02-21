"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  HeartPulse,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

// ── Gentle suggestion pool ──────────────────────────────────

const GENTLE_SUGGESTIONS = [
  "Consider simplifying captions this week",
  "Maybe try a lower-effort content format",
  "Rest days are part of the process",
  "A behind-the-scenes post counts as content too",
  "Repurposing old content is a valid strategy",
  "One post is better than no posts - keep the bar low",
  "Your audience will wait for quality",
];

function getRotatingSuggestion(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  return GENTLE_SUGGESTIONS[dayOfYear % GENTLE_SUGGESTIONS.length];
}

// ── Color helpers ───────────────────────────────────────────

function getDaysColor(days: number | null): {
  bg: string;
  text: string;
  label: string;
} {
  if (days === null) {
    return {
      bg: "bg-muted",
      text: "text-muted-foreground",
      label: "No posts yet",
    };
  }
  if (days <= 3) {
    return {
      bg: "bg-emerald-500/10",
      text: "text-emerald-600 dark:text-emerald-400",
      label: "On track",
    };
  }
  if (days <= 6) {
    return {
      bg: "bg-amber-500/10",
      text: "text-amber-600 dark:text-amber-400",
      label: "Getting stale",
    };
  }
  return {
    bg: "bg-red-500/10",
    text: "text-red-600 dark:text-red-400",
    label: "Overdue",
  };
}

// ── Component ───────────────────────────────────────────────

export function BurnoutWidget() {
  const [expanded, setExpanded] = useState(false);

  const statusQuery = trpc.burnout.getStatus.useQuery(undefined, {
    refetchInterval: 5 * 60 * 1000, // Refresh every 5 minutes
  });

  const acknowledgeMutation = trpc.burnout.acknowledge.useMutation({
    onSuccess: () => {
      statusQuery.refetch();
    },
  });

  const status = statusQuery.data;

  const daysColor = useMemo(
    () => getDaysColor(status?.daysSinceLastPost ?? null),
    [status?.daysSinceLastPost]
  );

  const suggestion = useMemo(() => getRotatingSuggestion(), []);

  const hasBurnoutRisk =
    status &&
    ((status.daysSinceLastPost !== null && status.daysSinceLastPost >= 7) ||
      status.activeSignalCount > 0);

  // Loading state
  if (statusQuery.isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-5 rounded" />
            <Skeleton className="h-5 w-28" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state
  if (statusQuery.isError) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <HeartPulse className="h-5 w-5 text-muted-foreground" />
            Wellness Check
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Unable to load wellness data. Please try again later.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <HeartPulse
              className={cn(
                "h-5 w-5",
                hasBurnoutRisk
                  ? "text-amber-500"
                  : "text-emerald-500"
              )}
            />
            Wellness Check
          </CardTitle>
          {status && status.activeSignalCount > 0 && (
            <Badge
              variant="destructive"
              className="text-[10px] px-1.5 py-0"
            >
              {status.activeSignalCount} signal
              {status.activeSignalCount !== 1 ? "s" : ""}
            </Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {/* Days since last post indicator */}
        <div
          className={cn(
            "flex items-center justify-between rounded-lg px-3 py-2",
            daysColor.bg
          )}
        >
          <div>
            <p className="text-xs text-muted-foreground">
              Days since last post
            </p>
            <p className={cn("text-2xl font-bold", daysColor.text)}>
              {status?.daysSinceLastPost !== null
                ? status?.daysSinceLastPost
                : "--"}
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn("text-[10px]", daysColor.text)}
          >
            {daysColor.label}
          </Badge>
        </div>

        {/* Most recent signal */}
        {status &&
          status.activeSignals.length > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Latest signal
                </p>
                <p className="mt-0.5 text-xs text-amber-600 dark:text-amber-300">
                  {status.activeSignals[0].message ??
                    `${status.activeSignals[0].signalType} detected`}
                </p>
              </div>
            </div>
          )}

        {/* Gentle suggestion when burnout risk is detected */}
        {hasBurnoutRisk && (
          <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-xs text-muted-foreground italic">
              {suggestion}
            </p>
          </div>
        )}

        {/* Expand/collapse for details */}
        {status && status.activeSignals.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-center gap-1 text-xs"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? (
                <>
                  Hide details <ChevronUp className="h-3 w-3" />
                </>
              ) : (
                <>
                  View details ({status.activeSignals.length} signals)
                  <ChevronDown className="h-3 w-3" />
                </>
              )}
            </Button>

            {expanded && (
              <div className="space-y-2">
                <Separator />
                {status.activeSignals.map((signal) => (
                  <div
                    key={signal.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-border p-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {signal.signalType}
                        </Badge>
                        {signal.severity && (
                          <Badge
                            variant={
                              signal.severity === "high"
                                ? "destructive"
                                : "outline"
                            }
                            className="text-[10px] px-1.5 py-0"
                          >
                            {signal.severity}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {signal.message ?? "No details"}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {new Date(signal.createdAt).toLocaleDateString(
                          "default",
                          {
                            month: "short",
                            day: "numeric",
                          }
                        )}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-[10px] shrink-0"
                      disabled={acknowledgeMutation.isPending}
                      onClick={() =>
                        acknowledgeMutation.mutate({ id: signal.id })
                      }
                    >
                      Dismiss
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* All clear state */}
        {status &&
          status.activeSignalCount === 0 &&
          status.daysSinceLastPost !== null &&
          status.daysSinceLastPost <= 3 && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 text-center">
              You are on a good posting rhythm. Keep it up!
            </p>
          )}
      </CardContent>
    </Card>
  );
}
