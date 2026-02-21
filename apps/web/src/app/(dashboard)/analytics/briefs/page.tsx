"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Sparkles,
  ChevronDown,
  ChevronUp,
  FileText,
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
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

// ── Helpers ────────────────────────────────────────────────

function getRecentWeekStarts(count: number): string[] {
  const weeks: string[] = [];
  const now = new Date();
  // Find the most recent Monday
  const day = now.getDay();
  const diff = day === 0 ? 6 : day - 1; // Monday = 0 offset
  const monday = new Date(now);
  monday.setDate(now.getDate() - diff);
  monday.setHours(0, 0, 0, 0);

  for (let i = 0; i < count; i++) {
    const weekStart = new Date(monday);
    weekStart.setDate(monday.getDate() - i * 7);
    weeks.push(weekStart.toISOString().split("T")[0]);
  }
  return weeks;
}

function formatWeekRange(weekStart: string): string {
  const start = new Date(weekStart + "T00:00:00");
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const opts: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
  };
  const yearOpts: Intl.DateTimeFormatOptions = {
    ...opts,
    year: "numeric",
  };
  return `${start.toLocaleDateString("en-US", opts)} - ${end.toLocaleDateString("en-US", yearOpts)}`;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

// ── Main Page ──────────────────────────────────────────────

export default function BriefsPage() {
  const weekStarts = useMemo(() => getRecentWeekStarts(8), []);
  const [expandedWeek, setExpandedWeek] = useState<string | null>(
    weekStarts[0] ?? null
  );

  // Fetch the latest brief with no weekStart to get the most recent
  const latestBriefQuery = trpc.analytics.getWeeklyBrief.useQuery({});

  // We'll also fetch briefs for previous weeks
  const week1Query = trpc.analytics.getWeeklyBrief.useQuery(
    { weekStart: weekStarts[1] },
    { enabled: weekStarts.length > 1 }
  );
  const week2Query = trpc.analytics.getWeeklyBrief.useQuery(
    { weekStart: weekStarts[2] },
    { enabled: weekStarts.length > 2 }
  );
  const week3Query = trpc.analytics.getWeeklyBrief.useQuery(
    { weekStart: weekStarts[3] },
    { enabled: weekStarts.length > 3 }
  );
  const week4Query = trpc.analytics.getWeeklyBrief.useQuery(
    { weekStart: weekStarts[4] },
    { enabled: weekStarts.length > 4 }
  );

  // Combine all briefs
  const allBriefs = useMemo(() => {
    const queries = [
      { weekStart: weekStarts[0], query: latestBriefQuery },
      { weekStart: weekStarts[1], query: week1Query },
      { weekStart: weekStarts[2], query: week2Query },
      { weekStart: weekStarts[3], query: week3Query },
      { weekStart: weekStarts[4], query: week4Query },
    ];

    return queries
      .filter((q) => q.query.data != null)
      .map((q) => {
        const d = q.query.data!;
        return {
          weekStart: d.weekStart ?? q.weekStart,
          content: d.content ?? undefined,
          metrics: d.metrics as
            | { totalViews?: number; totalContent?: number; avgRetention?: number }
            | undefined,
          recommendations: d.recommendations as string[] | undefined,
        };
      });
  }, [
    latestBriefQuery.data,
    week1Query.data,
    week2Query.data,
    week3Query.data,
    week4Query.data,
    weekStarts,
  ]);

  const isLoading =
    latestBriefQuery.isLoading &&
    week1Query.isLoading &&
    week2Query.isLoading;

  const toggleExpand = (weekStart: string) => {
    setExpandedWeek((prev) => (prev === weekStart ? null : weekStart));
  };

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
          <h1 className="text-2xl font-bold tracking-tight">Weekly Briefs</h1>
          <p className="text-muted-foreground">
            AI-generated weekly performance summaries with actionable
            recommendations.
          </p>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && allBriefs.length === 0 && (
        <EmptyState
          icon={FileText}
          title="No weekly briefs yet"
          description="Weekly briefs generate automatically on Mondays once you have tracked content. Check back after your first full week."
        />
      )}

      {/* Brief list */}
      {!isLoading && allBriefs.length > 0 && (
        <div className="space-y-4">
          {allBriefs.map((brief, index) => {
            const weekStart = brief.weekStart ?? weekStarts[index];
            const isExpanded =
              expandedWeek === weekStart || (index === 0 && expandedWeek === weekStarts[0]);

            return (
              <BriefCard
                key={weekStart}
                weekStart={weekStart}
                brief={brief}
                isExpanded={isExpanded}
                onToggle={() => toggleExpand(weekStart)}
                isLatest={index === 0}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Brief Card ─────────────────────────────────────────────

function BriefCard({
  weekStart,
  brief,
  isExpanded,
  onToggle,
  isLatest,
}: {
  weekStart: string;
  brief: {
    weekStart?: string;
    weekEnd?: string;
    content?: string;
    sections?: { title: string; body: string }[];
    topPerformers?: { title: string; views: number }[];
    recommendations?: string[];
    metrics?: {
      totalViews?: number;
      totalContent?: number;
      avgRetention?: number;
    };
  };
  isExpanded: boolean;
  onToggle: () => void;
  isLatest: boolean;
}) {
  return (
    <Card className={cn(isLatest && "border-primary/30")}>
      <CardHeader
        className="cursor-pointer"
        onClick={onToggle}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-muted-foreground" />
            <CardTitle className="text-base">
              {formatWeekRange(weekStart)}
            </CardTitle>
            {isLatest && (
              <Badge variant="default" className="text-[10px] px-1.5 py-0">
                Latest
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        </div>

        {/* Metrics badges */}
        {brief.metrics && (
          <div className="flex flex-wrap gap-2 pt-1">
            {brief.metrics.totalViews != null && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {formatNumber(brief.metrics.totalViews)} views
              </Badge>
            )}
            {brief.metrics.totalContent != null && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {brief.metrics.totalContent} pieces
              </Badge>
            )}
            {brief.metrics.avgRetention != null && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                {(brief.metrics.avgRetention * 100).toFixed(1)}% avg retention
              </Badge>
            )}
          </div>
        )}
      </CardHeader>

      {isExpanded && (
        <CardContent className="space-y-4">
          {/* Main content */}
          {brief.content && (
            <p className="text-sm leading-relaxed">{brief.content}</p>
          )}

          {/* Sections */}
          {brief.sections?.map((section, i) => (
            <div key={i}>
              <h4 className="text-sm font-semibold">{section.title}</h4>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                {section.body}
              </p>
            </div>
          ))}

          {/* Top performers */}
          {brief.topPerformers && brief.topPerformers.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Top Performers</h4>
              <ul className="mt-1 space-y-1">
                {brief.topPerformers.map((tp, i) => (
                  <li
                    key={i}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="truncate">{tp.title}</span>
                    <span className="ml-2 shrink-0 text-muted-foreground">
                      {formatNumber(tp.views)} views
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recommendations */}
          {brief.recommendations && brief.recommendations.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">Recommendations</h4>
              <ul className="mt-1 list-disc space-y-1 pl-4">
                {brief.recommendations.map((rec, i) => (
                  <li key={i} className="text-sm text-muted-foreground">
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
