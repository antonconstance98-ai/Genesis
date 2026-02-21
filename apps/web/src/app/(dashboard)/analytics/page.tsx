"use client";

import { useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Eye,
  Clock,
  FileText,
  Target,
  Layers,
  Youtube,
  Instagram,
  Music2,
  ArrowRight,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission, Platform } from "@genesis/shared";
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

// ── Constants ──────────────────────────────────────────────

type Period = "7d" | "30d" | "90d";

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

const MISSION_CONFIG: Record<
  string,
  { label: string; colorClass: string; bgClass: string }
> = {
  [ContentMission.ATTRACT]: {
    label: "Attract",
    colorClass: "text-white",
    bgClass: "bg-attract",
  },
  [ContentMission.NURTURE]: {
    label: "Nurture",
    colorClass: "text-white",
    bgClass: "bg-nurture",
  },
  [ContentMission.POSITION]: {
    label: "Position",
    colorClass: "text-white",
    bgClass: "bg-position",
  },
  [ContentMission.CONVERT]: {
    label: "Convert",
    colorClass: "text-white",
    bgClass: "bg-convert",
  },
};

const PLATFORM_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType }
> = {
  [Platform.YOUTUBE]: { label: "YouTube", icon: Youtube },
  [Platform.INSTAGRAM]: { label: "Instagram", icon: Instagram },
  [Platform.TIKTOK]: { label: "TikTok", icon: Music2 },
};

// ── Helpers ────────────────────────────────────────────────

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatDelta(delta: number): { label: string; positive: boolean } {
  const sign = delta >= 0 ? "+" : "";
  return {
    label: `${sign}${delta.toFixed(1)}%`,
    positive: delta >= 0,
  };
}

// ── Main Page ──────────────────────────────────────────────

export default function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>("30d");

  const overviewQuery = trpc.analytics.getOverview.useQuery({ period });
  const weeklyBriefQuery = trpc.analytics.getWeeklyBrief.useQuery({});
  const missionQuery = trpc.analytics.getPerformanceByMission.useQuery({
    period,
  });
  const pillarQuery = trpc.analytics.getPerformanceByPillar.useQuery({
    period,
  });
  const platformQuery = trpc.analytics.getPlatformComparison.useQuery({
    period,
  });
  const cycleQuery = trpc.analytics.getCycleData.useQuery({});

  const overview = overviewQuery.data;
  const briefRaw = weeklyBriefQuery.data;
  const brief = briefRaw
    ? {
        weekStart: briefRaw.weekStart ?? undefined,
        content: briefRaw.content ?? undefined,
        recommendations: briefRaw.recommendations as string[] | undefined,
      }
    : null;
  const missionsRaw = missionQuery.data;
  const missions = missionsRaw
    ? {
        missions: missionsRaw.map((m) => ({
          mission: m.mission,
          avgViews: m.contentCount > 0 ? m.totalViews / m.contentCount : 0,
          avgRetention: m.avgScore,
          contentCount: m.contentCount,
        })),
        bestMission: missionsRaw[0]?.mission,
      }
    : null;
  const pillarsRaw = pillarQuery.data;
  const pillars = pillarsRaw
    ? {
        pillars: pillarsRaw.map((p) => ({
          pillarId: p.pillarId,
          pillarName: p.pillarName,
          avgViews: p.contentCount > 0 ? p.totalViews / p.contentCount : 0,
          avgRetention: p.avgScore,
          contentCount: p.contentCount,
        })),
      }
    : null;
  const platformsRaw = platformQuery.data;
  const platforms = platformsRaw
    ? {
        platforms: platformsRaw.map((p) => ({
          platform: p.platform,
          totalViews: p.totalViews,
          avgEngagementRate: p.engagementRate / 100,
          contentCount: p.contentCount,
        })),
      }
    : null;
  const cycleRaw = cycleQuery.data;
  // getCycleData returns a single cycle or array; we call with {} so expect array
  const cycleArr = Array.isArray(cycleRaw) ? cycleRaw : cycleRaw ? [cycleRaw] : [];
  const currentCycleRaw = cycleArr.find((c) => !c.completedAt);
  const cycle = {
    currentCycle: currentCycleRaw
      ? {
          cycleNumber: currentCycleRaw.cycleNumber ?? 1,
          videoCount: currentCycleRaw.videoCount ?? 0,
          targetCount: 20,
          analysisAvailable:
            !!currentCycleRaw.analysis || !!currentCycleRaw.patterns,
        }
      : undefined,
    pastCycles: cycleArr
      .filter((c) => c.completedAt)
      .map((c) => ({
        cycleNumber: c.cycleNumber ?? 0,
        videoCount: c.videoCount ?? 0,
        completedAt: c.completedAt?.toISOString(),
      })),
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Analytics Center
          </h1>
          <p className="text-muted-foreground">
            Cross-platform content performance analytics and retention analysis.
          </p>
        </div>

        {/* Period Selector */}
        <div className="flex items-center gap-1 rounded-md border border-border p-0.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                period === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* The Two Metrics That Matter */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <MetricCard
          title="Views Trend"
          icon={Eye}
          isLoading={overviewQuery.isLoading}
          value={overview?.totalViews}
        />
        <MetricCard
          title="Performance Score"
          icon={Clock}
          isLoading={overviewQuery.isLoading}
          value={overview?.overallPerformanceScore}
        />
      </div>

      {/* Weekly Performance Brief */}
      <WeeklyBriefCard
        brief={brief}
        isLoading={weeklyBriefQuery.isLoading}
      />

      {/* 4-Column Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Mission Performance Breakdown */}
        <MissionBreakdownCard
          data={missions}
          isLoading={missionQuery.isLoading}
        />

        {/* Pillar Performance Breakdown */}
        <PillarBreakdownCard
          data={pillars}
          isLoading={pillarQuery.isLoading}
        />

        {/* Platform Comparison */}
        <PlatformComparisonCard
          data={platforms}
          isLoading={platformQuery.isLoading}
        />

        {/* 100-Video Rule Progress */}
        <CycleProgressCard
          data={cycle}
          isLoading={cycleQuery.isLoading}
        />
      </div>
    </div>
  );
}

// ── Metric Card ────────────────────────────────────────────

function MetricCard({
  title,
  icon: Icon,
  isLoading,
  value,
  delta,
  sparklineData,
  isPercentage,
}: {
  title: string;
  icon: React.ElementType;
  isLoading: boolean;
  value?: number;
  delta?: number;
  sparklineData?: number[];
  isPercentage?: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <Icon className="h-4 w-4 text-muted-foreground" />
            <Skeleton className="h-4 w-24" />
          </div>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-9 w-32" />
          <Skeleton className="mt-2 h-4 w-20" />
          <Skeleton className="mt-3 h-10 w-full" />
        </CardContent>
      </Card>
    );
  }

  const displayValue =
    value != null
      ? isPercentage
        ? `${(value * 100).toFixed(1)}%`
        : formatNumber(value)
      : "--";

  const deltaInfo = delta != null ? formatDelta(delta) : null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Icon className="h-4 w-4" />
          {title}
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-end gap-3">
          <span className="text-3xl font-bold tracking-tight">
            {displayValue}
          </span>
          {deltaInfo && (
            <span
              className={cn(
                "mb-1 flex items-center gap-0.5 text-sm font-medium",
                deltaInfo.positive ? "text-green-600" : "text-red-500"
              )}
            >
              {deltaInfo.positive ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {deltaInfo.label}
            </span>
          )}
        </div>

        {/* Mini sparkline visualization */}
        {sparklineData && sparklineData.length > 1 && (
          <div className="mt-3">
            <MiniSparkline data={sparklineData} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Mini Sparkline ─────────────────────────────────────────

function MiniSparkline({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const barCount = data.length;

  return (
    <div
      className="flex items-end gap-[2px]"
      style={{ height: 40 }}
      aria-label="Sparkline chart"
    >
      {data.map((value, i) => {
        const height = Math.max((value / max) * 100, 4);
        const isLast = i === barCount - 1;
        return (
          <div
            key={i}
            className={cn(
              "flex-1 rounded-sm transition-colors",
              isLast ? "bg-primary" : "bg-primary/30"
            )}
            style={{ height: `${height}%` }}
            title={value.toLocaleString()}
          />
        );
      })}
    </div>
  );
}

// ── Weekly Brief Card ──────────────────────────────────────

function WeeklyBriefCard({
  brief,
  isLoading,
}: {
  brief?: {
    weekStart?: string;
    weekEnd?: string;
    content?: string;
    sections?: { title: string; body: string }[];
    topPerformers?: { title: string; views: number }[];
    recommendations?: string[];
  } | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-6 w-48" />
          </div>
          <Skeleton className="h-4 w-64" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-4/6" />
          <Skeleton className="h-4 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!brief) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5" />
            Weekly Performance Brief
          </CardTitle>
          <CardDescription>
            AI-generated analysis of your content performance.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center py-6 text-center">
            <FileText className="h-10 w-10 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No weekly brief yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Briefs generate automatically on Mondays. Check back after your
              first full week of tracked content.
            </p>
          </div>
        </CardContent>
        <CardFooter>
          <Link href="/analytics/briefs">
            <Button variant="ghost" size="sm" className="gap-1">
              View Past Briefs
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5" />
          Weekly Performance Brief
        </CardTitle>
        {brief.weekStart && brief.weekEnd && (
          <CardDescription>
            {brief.weekStart} &mdash; {brief.weekEnd}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Content / sections */}
        {brief.content && (
          <p className="text-sm leading-relaxed">{brief.content}</p>
        )}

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
      <CardFooter>
        <Link href="/analytics/briefs">
          <Button variant="ghost" size="sm" className="gap-1">
            View Past Briefs
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}

// ── Mission Breakdown Card ─────────────────────────────────

function MissionBreakdownCard({
  data,
  isLoading,
}: {
  data?: {
    missions: {
      mission: string;
      avgViews: number;
      avgRetention: number;
      contentCount: number;
    }[];
    bestMission?: string;
  } | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-5 w-48" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-5 w-20" />
              <div className="flex gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-8" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  const missionList = data?.missions ?? [];
  const best = data?.bestMission;

  if (missionList.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-5 w-5" />
            Mission Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No mission data yet. Start posting content to see performance by
            mission.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-5 w-5" />
          Mission Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Header row */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 text-xs text-muted-foreground">
            <span>Mission</span>
            <span className="w-16 text-right">Avg Views</span>
            <span className="w-16 text-right">Avg Ret.</span>
            <span className="w-10 text-right">Count</span>
          </div>
          <Separator />
          {missionList.map((m) => {
            const cfg = MISSION_CONFIG[m.mission];
            const isBest = m.mission === best;
            return (
              <div
                key={m.mission}
                className={cn(
                  "grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 rounded-md px-1 py-1.5",
                  isBest && "bg-primary/5"
                )}
              >
                <div className="flex items-center gap-2">
                  <Badge
                    className={cn(
                      "text-[10px] px-1.5 py-0",
                      cfg?.bgClass,
                      cfg?.colorClass
                    )}
                  >
                    {cfg?.label ?? m.mission}
                  </Badge>
                  {isBest && (
                    <Badge variant="outline" className="text-[10px] px-1 py-0">
                      Best
                    </Badge>
                  )}
                </div>
                <span className="w-16 text-right text-sm font-medium">
                  {formatNumber(m.avgViews)}
                </span>
                <span className="w-16 text-right text-sm">
                  {(m.avgRetention * 100).toFixed(1)}%
                </span>
                <span className="w-10 text-right text-sm text-muted-foreground">
                  {m.contentCount}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Pillar Breakdown Card ──────────────────────────────────

function PillarBreakdownCard({
  data,
  isLoading,
}: {
  data?: {
    pillars: {
      pillarId: string;
      pillarName: string;
      pillarColor?: string | null;
      avgViews: number;
      avgRetention: number;
      contentCount: number;
    }[];
  } | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-5 w-44" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-5 w-24" />
              <div className="flex gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-8" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  const pillarList = data?.pillars ?? [];

  if (pillarList.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers className="h-5 w-5" />
            Pillar Performance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No pillar data yet. Assign pillars to your content to see
            performance breakdowns.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Layers className="h-5 w-5" />
          Pillar Performance
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Header row */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 text-xs text-muted-foreground">
            <span>Pillar</span>
            <span className="w-16 text-right">Avg Views</span>
            <span className="w-16 text-right">Avg Ret.</span>
            <span className="w-10 text-right">Count</span>
          </div>
          <Separator />
          {pillarList.map((p) => (
            <div
              key={p.pillarId}
              className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-1 py-1.5"
            >
              <div className="flex items-center gap-2">
                <div
                  className="h-3 w-3 rounded-full"
                  style={{
                    backgroundColor: p.pillarColor ?? "hsl(var(--primary))",
                  }}
                />
                <span className="text-sm font-medium truncate">
                  {p.pillarName}
                </span>
              </div>
              <span className="w-16 text-right text-sm font-medium">
                {formatNumber(p.avgViews)}
              </span>
              <span className="w-16 text-right text-sm">
                {(p.avgRetention * 100).toFixed(1)}%
              </span>
              <span className="w-10 text-right text-sm text-muted-foreground">
                {p.contentCount}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Platform Comparison Card ───────────────────────────────

function PlatformComparisonCard({
  data,
  isLoading,
}: {
  data?: {
    platforms: {
      platform: string;
      totalViews: number;
      avgEngagementRate: number;
      contentCount: number;
    }[];
  } | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-5 w-40" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-8 rounded" />
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="flex gap-4">
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 w-8" />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  const platformList = data?.platforms ?? [];
  const filteredPlatforms = platformList.filter((p) => p.contentCount > 0);

  if (filteredPlatforms.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5" />
            Platform Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No platform data yet. Connect your accounts and start tracking
            content to see cross-platform comparisons.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-5 w-5" />
          Platform Comparison
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* Header row */}
          <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 text-xs text-muted-foreground">
            <span>Platform</span>
            <span className="w-16 text-right">Views</span>
            <span className="w-16 text-right">Eng. Rate</span>
            <span className="w-10 text-right">Count</span>
          </div>
          <Separator />
          {filteredPlatforms.map((p) => {
            const cfg = PLATFORM_CONFIG[p.platform];
            const PlatIcon = cfg?.icon ?? BarChart3;
            return (
              <div
                key={p.platform}
                className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-3 px-1 py-1.5"
              >
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted">
                    <PlatIcon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <span className="text-sm font-medium">
                    {cfg?.label ?? p.platform}
                  </span>
                </div>
                <span className="w-16 text-right text-sm font-medium">
                  {formatNumber(p.totalViews)}
                </span>
                <span className="w-16 text-right text-sm">
                  {(p.avgEngagementRate * 100).toFixed(1)}%
                </span>
                <span className="w-10 text-right text-sm text-muted-foreground">
                  {p.contentCount}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Cycle Progress Card ────────────────────────────────────

function CycleProgressCard({
  data,
  isLoading,
}: {
  data?: {
    currentCycle?: {
      cycleNumber: number;
      videoCount: number;
      targetCount: number;
      analysisAvailable?: boolean;
    };
    pastCycles?: {
      cycleNumber: number;
      videoCount: number;
      completedAt?: string;
    }[];
  } | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 text-muted-foreground" />
            <Skeleton className="h-5 w-44" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-4 w-24" />
          <Separator />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-36" />
        </CardContent>
      </Card>
    );
  }

  const current = data?.currentCycle;
  const past = data?.pastCycles ?? [];

  if (!current && past.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-5 w-5" />
            100-Video Rule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No cycle data yet. The 100-Video Rule engine tracks your content in
            20-video cycles to find performance patterns.
          </p>
        </CardContent>
        <CardFooter>
          <Link href="/analytics/cycles">
            <Button variant="ghost" size="sm" className="gap-1">
              Learn More
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const progress = current
    ? Math.min(
        (current.videoCount / current.targetCount) * 100,
        100
      )
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-5 w-5" />
          100-Video Rule
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {current && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                Cycle {current.cycleNumber}: {current.videoCount}/
                {current.targetCount} videos
              </span>
              <span className="text-muted-foreground">
                {progress.toFixed(0)}%
              </span>
            </div>
            {/* Progress bar */}
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            {current.analysisAvailable && (
              <Link href="/analytics/cycles">
                <Button variant="outline" size="sm" className="mt-1 gap-1">
                  <Sparkles className="h-3.5 w-3.5" />
                  Analysis Available
                </Button>
              </Link>
            )}
          </div>
        )}

        {past.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Past Cycles
              </h4>
              {past.slice(0, 3).map((c) => (
                <div
                  key={c.cycleNumber}
                  className="flex items-center justify-between text-sm"
                >
                  <span>
                    Cycle {c.cycleNumber}{" "}
                    <span className="text-muted-foreground">
                      ({c.videoCount} videos)
                    </span>
                  </span>
                  {c.completedAt && (
                    <span className="text-xs text-muted-foreground">
                      {new Date(c.completedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
      <CardFooter>
        <Link href="/analytics/cycles">
          <Button variant="ghost" size="sm" className="gap-1">
            View All Cycles
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
}
