"use client";

import { useState } from "react";
import {
  Radar,
  Plus,
  Trash2,
  Eye,
  Youtube,
  Instagram,
  Music2,
  TrendingUp,
  Search,
  Clock,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Users,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Platform } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectItem } from "@/components/ui/select";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

// ── Constants ──────────────────────────────────────────────

const PLATFORM_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType; color: string }
> = {
  [Platform.YOUTUBE]: {
    label: "YouTube",
    icon: Youtube,
    color: "text-red-500",
  },
  [Platform.INSTAGRAM]: {
    label: "Instagram",
    icon: Instagram,
    color: "text-pink-500",
  },
  [Platform.TIKTOK]: {
    label: "TikTok",
    icon: Music2,
    color: "text-cyan-500",
  },
};

const PLATFORM_OPTIONS = [
  { value: Platform.YOUTUBE, label: "YouTube" },
  { value: Platform.INSTAGRAM, label: "Instagram" },
  { value: Platform.TIKTOK, label: "TikTok" },
];

// ── Main Page ──────────────────────────────────────────────

export default function RadarPage() {
  const [trackDialogOpen, setTrackDialogOpen] = useState(false);
  const [expandedCreatorId, setExpandedCreatorId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const creatorsQuery = trpc.radar.listTracked.useQuery();
  const insightsQuery = trpc.radar.getInsights.useQuery();
  const pillarsQuery = trpc.pillars.list.useQuery();

  const removeCreator = trpc.radar.removeCreator.useMutation({
    onSuccess: () => {
      utils.radar.listTracked.invalidate();
      utils.radar.getInsights.invalidate();
      setConfirmDeleteId(null);
    },
  });

  const creators = creatorsQuery.data ?? [];
  const insights = insightsQuery.data;
  const pillars = pillarsQuery.data ?? [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Creator Radar</h1>
          <p className="text-muted-foreground">
            Track creators in your niche, discover trends, and find content
            gaps.
          </p>
        </div>
        <Dialog open={trackDialogOpen} onOpenChange={setTrackDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4" />
              Track Creator
            </Button>
          </DialogTrigger>
          <DialogContent>
            <TrackCreatorForm
              pillars={pillars}
              onSuccess={() => {
                setTrackDialogOpen(false);
                utils.radar.listTracked.invalidate();
                utils.radar.getInsights.invalidate();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Loading state */}
      {creatorsQuery.isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!creatorsQuery.isLoading && creators.length === 0 && (
        <EmptyState
          icon={Radar}
          title="No creators tracked yet"
          description="Start tracking creators in your niche to discover trends and find content gaps."
          actionLabel="Track Creator"
          onAction={() => setTrackDialogOpen(true)}
        />
      )}

      {/* Tracked Creators Grid */}
      {!creatorsQuery.isLoading && creators.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((creator) => {
            const platformCfg = PLATFORM_CONFIG[creator.platform];
            const PlatformIcon = platformCfg?.icon ?? Users;
            const isExpanded = expandedCreatorId === creator.id;
            const isConfirmingDelete = confirmDeleteId === creator.id;
            const alignment = (creator.pillarAlignment as string[]) ?? [];

            return (
              <Card
                key={creator.id}
                className={cn(
                  "transition-shadow hover:shadow-md",
                  isExpanded && "ring-1 ring-primary/20"
                )}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-full bg-muted"
                        )}
                      >
                        <PlatformIcon
                          className={cn(
                            "h-5 w-5",
                            platformCfg?.color ?? "text-muted-foreground"
                          )}
                        />
                      </div>
                      <div>
                        <CardTitle className="text-base">
                          @{creator.username}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {platformCfg?.label ?? creator.platform}
                        </CardDescription>
                      </div>
                    </div>

                    {/* Delete Action */}
                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={removeCreator.isPending}
                          onClick={() =>
                            removeCreator.mutate({ id: creator.id })
                          }
                        >
                          {removeCreator.isPending ? "..." : "Confirm"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setConfirmDeleteId(creator.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  {/* Pillar Alignment Badges */}
                  {alignment.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {alignment.map((pillarName) => (
                        <Badge
                          key={pillarName}
                          variant="secondary"
                          className="text-[11px] px-2 py-0"
                        >
                          {pillarName}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Last checked */}
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>
                      Tracked since{" "}
                      {new Date(creator.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </CardContent>

                <CardFooter className="pt-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full gap-1"
                    onClick={() =>
                      setExpandedCreatorId(isExpanded ? null : creator.id)
                    }
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {isExpanded ? "Hide Digest" : "View Digest"}
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </CardFooter>

                {/* Expanded Digest */}
                {isExpanded && (
                  <CreatorDigest creatorId={creator.id} />
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Insights Section */}
      {!creatorsQuery.isLoading && creators.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold tracking-tight">Insights</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Trend Detection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-5 w-5" />
                  Trend Detection
                </CardTitle>
              </CardHeader>
              <CardContent>
                {insights?.trends.detectedTrends &&
                insights.trends.detectedTrends.length > 0 ? (
                  <ul className="space-y-2">
                    {insights.trends.detectedTrends.map(
                      (trend: string, i: number) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-sm"
                        >
                          <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-500" />
                          {trend}
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center py-6 text-center">
                    <TrendingUp className="h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Trends detected across your tracked creators will appear
                      here once enough data is collected.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Competitive Gap Map */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Search className="h-5 w-5" />
                  Competitive Gap Map
                </CardTitle>
              </CardHeader>
              <CardContent>
                {insights?.gaps.identifiedGaps &&
                insights.gaps.identifiedGaps.length > 0 ? (
                  <ul className="space-y-2">
                    {insights.gaps.identifiedGaps.map(
                      (gap: string, i: number) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-sm"
                        >
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                          {gap}
                        </li>
                      )
                    )}
                  </ul>
                ) : (
                  <div className="flex flex-col items-center py-6 text-center">
                    <Search className="h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Gaps in your niche will be identified as you track more
                      creators.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tracking Summary */}
          {insights && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Tracking Summary
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Total Tracked
                    </p>
                    <p className="text-2xl font-bold">
                      {insights.totalTracked}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Platforms Covered
                    </p>
                    <div className="mt-1 flex gap-2">
                      {Object.entries(insights.platformDistribution).map(
                        ([platform, count]) => {
                          const cfg = PLATFORM_CONFIG[platform];
                          const Icon = cfg?.icon ?? Users;
                          return (
                            <Badge
                              key={platform}
                              variant="outline"
                              className="gap-1"
                            >
                              <Icon className={cn("h-3 w-3", cfg?.color)} />
                              {count as number}
                            </Badge>
                          );
                        }
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">
                      Pillar Coverage
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {Object.entries(insights.pillarCoverage).length > 0 ? (
                        Object.entries(insights.pillarCoverage).map(
                          ([pillar, count]) => (
                            <Badge
                              key={pillar}
                              variant="secondary"
                              className="text-[11px]"
                            >
                              {pillar} ({count as number})
                            </Badge>
                          )
                        )
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          No pillar alignment set
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

// ── Track Creator Form ─────────────────────────────────────

function TrackCreatorForm({
  pillars,
  onSuccess,
}: {
  pillars: { id: string; name: string }[];
  onSuccess: () => void;
}) {
  const [username, setUsername] = useState("");
  const [platform, setPlatform] = useState<string>(Platform.YOUTUBE);
  const [selectedPillars, setSelectedPillars] = useState<string[]>([]);

  const addCreator = trpc.radar.addCreator.useMutation({
    onSuccess: () => {
      setUsername("");
      setPlatform(Platform.YOUTUBE);
      setSelectedPillars([]);
      onSuccess();
    },
  });

  const togglePillar = (pillarName: string) => {
    setSelectedPillars((prev) =>
      prev.includes(pillarName)
        ? prev.filter((p) => p !== pillarName)
        : [...prev, pillarName]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    addCreator.mutate({
      username: username.trim(),
      platform,
      pillarAlignment: selectedPillars,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Track a Creator</DialogTitle>
        <DialogDescription>
          Add a creator in your niche to monitor their content strategy.
        </DialogDescription>
      </DialogHeader>

      <div className="mt-4 space-y-4">
        {/* Username */}
        <div className="space-y-2">
          <Label htmlFor="track-username">Username</Label>
          <Input
            id="track-username"
            placeholder="e.g. mkbhd"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>

        {/* Platform */}
        <div className="space-y-2">
          <Label htmlFor="track-platform">Platform</Label>
          <Select
            id="track-platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            {PLATFORM_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
        </div>

        {/* Pillar Alignment */}
        {pillars.length > 0 && (
          <div className="space-y-2">
            <Label>Pillar Alignment</Label>
            <p className="text-xs text-muted-foreground">
              Which of your content pillars does this creator align with?
            </p>
            <div className="flex flex-wrap gap-2">
              {pillars.map((pillar) => (
                <button
                  key={pillar.id}
                  type="button"
                  onClick={() => togglePillar(pillar.name)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    selectedPillars.includes(pillar.name)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:border-primary/50"
                  )}
                >
                  {pillar.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Error */}
        {addCreator.isError && (
          <p className="text-sm text-destructive">
            {addCreator.error.message}
          </p>
        )}
      </div>

      <DialogFooter className="mt-6">
        <Button type="submit" disabled={addCreator.isPending || !username.trim()}>
          {addCreator.isPending ? "Adding..." : "Track Creator"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ── Creator Digest (Inline Expand) ──────────────────────────

function CreatorDigest({ creatorId }: { creatorId: string }) {
  const digestQuery = trpc.radar.getDigest.useQuery({ creatorId });
  const digest = digestQuery.data;

  if (digestQuery.isLoading) {
    return (
      <div className="border-t border-border px-6 py-4 space-y-3">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }

  if (!digest) return null;

  return (
    <div className="border-t border-border px-6 py-4 space-y-4">
      {/* Recent Posts */}
      <div>
        <h4 className="text-sm font-semibold">Recent Posts</h4>
        {digest.recentPosts.length > 0 ? (
          <ul className="mt-1 space-y-1">
            {digest.recentPosts.map((post: { title: string }, i: number) => (
              <li key={i} className="text-sm text-muted-foreground">
                {post.title}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            No recent posts collected yet. Background processing will gather
            this data over time.
          </p>
        )}
      </div>

      {/* Performance Summary */}
      <div>
        <h4 className="text-sm font-semibold">Performance Summary</h4>
        {digest.performanceSummary ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {JSON.stringify(digest.performanceSummary)}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Performance data will appear once enough content is tracked.
          </p>
        )}
      </div>

      {/* Topic Analysis */}
      <div>
        <h4 className="text-sm font-semibold">What They Are Posting About</h4>
        {digest.topicAnalysis ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {JSON.stringify(digest.topicAnalysis)}
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Topic analysis will be available after content collection begins.
          </p>
        )}
      </div>

      {/* Status message */}
      {digest.status === "pending" && (
        <div className="flex items-start gap-2 rounded-md bg-muted p-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">{digest.message}</p>
        </div>
      )}
    </div>
  );
}
