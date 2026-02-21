"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  FileText,
  BarChart3,
  Clock,
  Lightbulb,
  Search,
  Sparkles,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentStatus } from "@genesis/shared";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/shared/empty-state";
import { BurnoutWidget } from "@/components/modules/burnout-widget";

// ── Helpers ─────────────────────────────────────────────────

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatTodayDate(): string {
  return new Date().toLocaleDateString("default", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const STATUS_LABELS: Record<string, string> = {
  [ContentStatus.IDEA]: "Idea",
  [ContentStatus.SCRIPTED]: "Scripted",
  [ContentStatus.FILMED]: "Filmed",
  [ContentStatus.EDITED]: "Edited",
  [ContentStatus.SCHEDULED]: "Scheduled",
  [ContentStatus.POSTED]: "Posted",
};

const STATUS_COLORS: Record<string, string> = {
  [ContentStatus.IDEA]: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  [ContentStatus.SCRIPTED]: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  [ContentStatus.FILMED]: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
  [ContentStatus.EDITED]: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
  [ContentStatus.SCHEDULED]: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900 dark:text-cyan-300",
  [ContentStatus.POSTED]: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300",
};

const SOURCE_TYPE_COLORS: Record<string, string> = {
  reddit: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
  rss: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  scholar: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
  news: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  youtube: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300",
  manual: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  reddit: "Reddit",
  rss: "RSS",
  scholar: "Scholar",
  news: "News",
  youtube: "YouTube",
  manual: "Manual",
};

function getScoreColor(score: number): string {
  if (score > 70) return "text-green-600 dark:text-green-400";
  if (score >= 40) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ── Main Page ───────────────────────────────────────────────

export default function CommandCenterPage() {
  const router = useRouter();
  const greeting = useMemo(() => getGreeting(), []);
  const todayStr = useMemo(() => formatTodayDate(), []);

  // Dashboard aggregate query
  const dashboardQuery = trpc.dashboard.getAll.useQuery();

  // Individual queries kept for calendar 7-day view (dashboard only returns today)
  const calendarRange = useMemo(() => {
    const today = new Date();
    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + 6);
    return {
      startDate: formatDateString(today),
      endDate: formatDateString(endDate),
    };
  }, []);

  const calendarQuery = trpc.calendar.getSlots.useQuery(calendarRange);
  const calendarSlots = calendarQuery.data ?? [];

  // Dashboard data
  const dashboard = dashboardQuery.data;
  const todaySlots = dashboard?.todaySlots ?? [];
  const recentPieces = dashboard?.recentPieces ?? [];
  const totalPieces = dashboard?.totalPieces ?? 0;
  const scriptCount = dashboard?.scriptCount ?? 0;
  const topicSuggestions = (dashboard?.topicSuggestions ?? []) as any[];
  const topResearch = (dashboard?.topResearch ?? []) as any[];

  // Compute days active from recent pieces
  const daysActive = useMemo(() => {
    if (recentPieces.length === 0) return 0;
    const sorted = [...recentPieces].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const firstDate = new Date(sorted[0].createdAt);
    const diffMs = Date.now() - firstDate.getTime();
    return Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }, [recentPieces]);

  // Today's content
  const todayDateStr = useMemo(() => formatDateString(new Date()), []);

  // 7-day calendar grouped by date
  const next7Days = useMemo(() => {
    const days: { date: Date; dateStr: string; label: string }[] = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      days.push({
        date: d,
        dateStr: formatDateString(d),
        label:
          i === 0
            ? "Today"
            : i === 1
              ? "Tomorrow"
              : d.toLocaleDateString("default", { weekday: "short" }),
      });
    }
    return days;
  }, []);

  const slotsByDate = useMemo(() => {
    const map: Record<string, typeof calendarSlots> = {};
    for (const slot of calendarSlots) {
      const key = slot.date.substring(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(slot);
    }
    return map;
  }, [calendarSlots]);

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          {greeting}
        </h1>
        <p className="text-muted-foreground">{todayStr}</p>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {/* 1. Today's Content Plan */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5 text-primary" />
              Today&apos;s Content Plan
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboardQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            ) : todaySlots.length === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <Calendar className="h-8 w-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No content scheduled for today
                </p>
                <Link
                  href="/strategy"
                  className="mt-2 text-xs text-primary hover:underline"
                >
                  Plan content in Strategy Engine
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {todaySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex items-center justify-between rounded-md border border-border p-2"
                  >
                    <p className="truncate text-sm font-medium">
                      {slot.contentPiece?.title ?? "Untitled"}
                    </p>
                    {slot.contentPiece?.status && (
                      <Badge
                        className={cn(
                          "text-[10px] px-1.5 py-0 shrink-0 ml-2",
                          STATUS_COLORS[slot.contentPiece.status] ?? ""
                        )}
                      >
                        {STATUS_LABELS[slot.contentPiece.status] ??
                          slot.contentPiece.status}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Burnout Widget */}
        <BurnoutWidget />

        {/* 3. Quick Stats */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-5 w-5 text-primary" />
              Quick Stats
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboardQuery.isLoading ? (
              <div className="grid grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="text-center">
                    <Skeleton className="mx-auto h-8 w-12" />
                    <Skeleton className="mx-auto mt-1 h-3 w-16" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold">{totalPieces}</p>
                  <p className="text-xs text-muted-foreground">
                    Content pieces
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{scriptCount}</p>
                  <p className="text-xs text-muted-foreground">
                    Scripts
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{daysActive}</p>
                  <p className="text-xs text-muted-foreground">
                    Days active
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 4. Recent Activity */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-5 w-5 text-primary" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboardQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="h-4 w-14 rounded-full" />
                  </div>
                ))}
              </div>
            ) : recentPieces.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No content pieces yet. Start by creating your first piece.
              </p>
            ) : (
              <div className="space-y-2">
                {recentPieces.map((piece) => (
                  <div
                    key={piece.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        {piece.title ?? "Untitled"}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(piece.updatedAt).toLocaleDateString(
                          "default",
                          { month: "short", day: "numeric" }
                        )}
                      </p>
                    </div>
                    {piece.status && (
                      <Badge
                        className={cn(
                          "text-[10px] px-1.5 py-0 shrink-0",
                          STATUS_COLORS[piece.status] ?? ""
                        )}
                      >
                        {STATUS_LABELS[piece.status] ?? piece.status}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 5. 7-Day Calendar Glance */}
        <Card className="lg:col-span-2 xl:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5 text-primary" />
              7-Day Glance
            </CardTitle>
          </CardHeader>
          <CardContent>
            {calendarQuery.isLoading ? (
              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="space-y-1 text-center">
                    <Skeleton className="mx-auto h-3 w-8" />
                    <Skeleton className="mx-auto h-6 w-6 rounded-full" />
                    <Skeleton className="mx-auto h-3 w-10" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {next7Days.map((day) => {
                  const daySlots = slotsByDate[day.dateStr] ?? [];
                  const isToday = day.label === "Today";

                  return (
                    <Link
                      key={day.dateStr}
                      href="/strategy"
                      className={cn(
                        "flex flex-col items-center rounded-lg p-1.5 sm:p-2 transition-colors hover:bg-accent/50",
                        isToday && "bg-primary/5 ring-1 ring-primary/20"
                      )}
                    >
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {day.label}
                      </span>
                      <span
                        className={cn(
                          "mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold",
                          isToday
                            ? "bg-primary text-primary-foreground"
                            : "text-foreground"
                        )}
                      >
                        {day.date.getDate()}
                      </span>
                      {daySlots.length > 0 ? (
                        <div className="mt-1 flex flex-wrap justify-center gap-0.5">
                          {daySlots.slice(0, 3).map((_, idx) => (
                            <div
                              key={idx}
                              className="h-1.5 w-1.5 rounded-full bg-primary"
                            />
                          ))}
                          {daySlots.length > 3 && (
                            <span className="text-[8px] text-muted-foreground">
                              +{daySlots.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="mt-1 text-[10px] text-muted-foreground">
                          --
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 6. AI Topic Suggestions */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Topic Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {dashboardQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="space-y-2 rounded-md border border-border p-3">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                    <Skeleton className="h-7 w-24" />
                  </div>
                ))}
              </div>
            ) : topicSuggestions.length === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <Sparkles className="h-8 w-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No AI suggestions available yet
                </p>
                <Link
                  href="/creator-vision"
                  className="mt-2 text-xs text-primary hover:underline"
                >
                  Connect your Creator Vision to get AI suggestions
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {topicSuggestions.slice(0, 5).map((suggestion: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-md border border-border p-3 space-y-2"
                  >
                    <p className="text-sm font-medium">
                      {suggestion.title ?? suggestion.topic ?? "Topic"}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {suggestion.pillar && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {suggestion.pillar}
                        </Badge>
                      )}
                      {suggestion.mission && (
                        <Badge
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {suggestion.mission}
                        </Badge>
                      )}
                    </div>
                    {suggestion.angle && (
                      <p className="text-xs text-muted-foreground">
                        {suggestion.angle}
                      </p>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        router.push(
                          `/scripting/new?topic=${encodeURIComponent(
                            suggestion.title ?? suggestion.topic ?? ""
                          )}`
                        )
                      }
                    >
                      <FileText className="mr-1 h-3 w-3" />
                      Script This
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 7. Research Highlights */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Search className="h-5 w-5 text-primary" />
                Research Highlights
              </CardTitle>
              <Link
                href="/research"
                className="text-xs text-primary hover:underline"
              >
                View All
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {dashboardQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="space-y-1 flex-1">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-1/4" />
                    </div>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : topResearch.length === 0 ? (
              <div className="flex flex-col items-center py-4 text-center">
                <Search className="h-8 w-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">
                  No research items yet
                </p>
                <Link
                  href="/research"
                  className="mt-2 text-xs text-primary hover:underline"
                >
                  Start researching content ideas
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {topResearch.map((item: any) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-medium">
                        {item.title ?? "Untitled"}
                      </p>
                      <div className="flex items-center gap-2">
                        {item.sourceType && (
                          <Badge
                            className={cn(
                              "text-[9px] px-1 py-0",
                              SOURCE_TYPE_COLORS[item.sourceType] ?? ""
                            )}
                          >
                            {SOURCE_TYPE_LABELS[item.sourceType] ??
                              item.sourceType}
                          </Badge>
                        )}
                        {item.score !== null && item.score !== undefined && (
                          <span
                            className={cn(
                              "text-[10px] font-medium",
                              getScoreColor(item.score)
                            )}
                          >
                            {Math.round(item.score)}/100
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
