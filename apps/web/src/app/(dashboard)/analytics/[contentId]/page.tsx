"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  Zap,
  Youtube,
  Instagram,
  Music2,
  BarChart3,
  Target,
  Layers,
  Calendar,
  Link2,
  ArrowUpRight,
  Loader2,
  Info,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission, Platform } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { RetentionChart } from "@/components/modules/retention-chart";

// ── Constants ──────────────────────────────────────────────

const MISSION_CONFIG: Record<
  string,
  { label: string; bgClass: string; colorClass: string }
> = {
  [ContentMission.ATTRACT]: {
    label: "Attract",
    bgClass: "bg-attract",
    colorClass: "text-white",
  },
  [ContentMission.NURTURE]: {
    label: "Nurture",
    bgClass: "bg-nurture",
    colorClass: "text-white",
  },
  [ContentMission.POSITION]: {
    label: "Position",
    bgClass: "bg-position",
    colorClass: "text-white",
  },
  [ContentMission.CONVERT]: {
    label: "Convert",
    bgClass: "bg-convert",
    colorClass: "text-white",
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

// ── Main Page ──────────────────────────────────────────────

export default function ContentAnalyticsPage() {
  const params = useParams<{ contentId: string }>();
  const contentId = params.contentId;

  const analyticsQuery = trpc.analytics.getContentAnalytics.useQuery({
    contentPieceId: contentId,
  });

  const data = analyticsQuery.data;

  if (analyticsQuery.isLoading) {
    return <ContentAnalyticsLoading />;
  }

  if (analyticsQuery.error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2">
          <Link href="/analytics">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-1 h-4 w-4" />
              Back to Analytics
            </Button>
          </Link>
        </div>
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-sm text-destructive">
              {analyticsQuery.error.message}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const contentPiece = data?.contentPiece;
  const metrics = data?.metrics;
  const retentionData = data?.retentionData;
  const platform = contentPiece?.platform;
  const isYouTube = platform === Platform.YOUTUBE;
  const hasRetentionData = retentionData && retentionData.length > 0;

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
            {contentPiece?.title ?? "Content Analytics"}
          </h1>
          {contentPiece?.topic && (
            <p className="text-muted-foreground">{contentPiece.topic}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        {/* Main content */}
        <div className="space-y-6">
          {/* Retention Curve Visualization */}
          <RetentionCurveSection
            contentId={contentId}
            platform={platform}
            retentionData={retentionData}
            averageRetention={metrics?.averageRetention}
            dropOffPoints={data?.dropOffPoints}
          />

          {/* Performance Metrics Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <MetricTile
              icon={Eye}
              label="Views"
              value={metrics?.views}
              comparison={metrics?.viewsVsAvg}
            />
            <MetricTile
              icon={Heart}
              label="Likes"
              value={metrics?.likes}
              comparison={metrics?.likesVsAvg}
            />
            <MetricTile
              icon={MessageCircle}
              label="Comments"
              value={metrics?.comments}
              comparison={metrics?.commentsVsAvg}
            />
            <MetricTile
              icon={Share2}
              label="Shares"
              value={metrics?.shares}
              comparison={metrics?.sharesVsAvg}
            />
            <MetricTile
              icon={Bookmark}
              label="Saves"
              value={metrics?.saves}
              comparison={metrics?.savesVsAvg}
            />
            <MetricTile
              icon={Zap}
              label="Performance Score"
              value={metrics?.performanceScore}
              comparison={metrics?.scoreVsAvg}
              isScore
            />
          </div>

          {/* AI Assessment */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Info className="h-5 w-5" />
                AI Assessment
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data?.aiAssessment ? (
                <p className="text-sm leading-relaxed">
                  {data.aiAssessment}
                </p>
              ) : (
                <div className="flex flex-col items-center py-4 text-center">
                  <BarChart3 className="h-8 w-8 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">
                    AI performance assessment coming soon
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                    Once you have enough data, Genesis will analyze why this
                    content performed the way it did and suggest improvements
                    for future content.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <ContentInfoSidebar contentPiece={contentPiece} />
        </div>
      </div>
    </div>
  );
}

// ── Retention Curve Section ────────────────────────────────

function RetentionCurveSection({
  contentId,
  platform,
  retentionData,
  averageRetention,
  dropOffPoints,
}: {
  contentId: string;
  platform?: string | null;
  retentionData?: number[] | null;
  averageRetention?: number;
  dropOffPoints?: { position: number; label: string }[];
}) {
  const isYouTube = platform === Platform.YOUTUBE;
  const hasData = retentionData && retentionData.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Retention Curve</CardTitle>
        <CardDescription>
          {isYouTube
            ? "Audience retention from YouTube Analytics API (100-point curve)."
            : `Manual retention data for ${
                PLATFORM_CONFIG[platform ?? ""]?.label ?? "this platform"
              }.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hasData ? (
          <RetentionChart
            data={retentionData}
            averageRetention={averageRetention}
            highlights={dropOffPoints}
          />
        ) : isYouTube ? (
          <div className="flex flex-col items-center py-6 text-center">
            <Youtube className="h-8 w-8 text-muted-foreground" />
            <p className="mt-2 text-sm text-muted-foreground">
              Retention data will appear once YouTube syncs analytics for this
              video.
            </p>
          </div>
        ) : (
          <ManualRetentionForm contentId={contentId} platform={platform} />
        )}
      </CardContent>
    </Card>
  );
}

// ── Manual Retention Form ──────────────────────────────────

function ManualRetentionForm({
  contentId,
  platform,
}: {
  contentId: string;
  platform?: string | null;
}) {
  const [inputMode, setInputMode] = useState<"csv" | "individual">("csv");
  const [csvValue, setCsvValue] = useState("");
  const [individualValues, setIndividualValues] = useState<string[]>(
    Array(10).fill("")
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const submitMutation = trpc.analytics.submitManualRetention.useMutation({
    onSuccess: () => {
      utils.analytics.getContentAnalytics.invalidate({
        contentPieceId: contentId,
      });
    },
    onError: (err) => {
      setSubmitError(err.message);
    },
  });

  const handleSubmit = () => {
    setSubmitError(null);
    let values: number[];

    if (inputMode === "csv") {
      const parts = csvValue
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s !== "");
      values = parts.map((s) => {
        const num = parseFloat(s);
        return isNaN(num) ? -1 : num / 100; // Convert percentage to 0-1
      });
      if (values.some((v) => v < 0 || v > 1)) {
        setSubmitError(
          "All values must be numbers between 0 and 100 (percentages)."
        );
        return;
      }
    } else {
      values = individualValues
        .filter((v) => v.trim() !== "")
        .map((s) => {
          const num = parseFloat(s);
          return isNaN(num) ? -1 : num / 100;
        });
      if (values.some((v) => v < 0 || v > 1)) {
        setSubmitError(
          "All values must be numbers between 0 and 100 (percentages)."
        );
        return;
      }
    }

    if (values.length < 5) {
      setSubmitError("Please provide at least 5 data points.");
      return;
    }

    submitMutation.mutate({
      contentPieceId: contentId,
      platform: (platform ?? Platform.INSTAGRAM) as typeof Platform.YOUTUBE,
      retentionData: values,
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Retention curves aren&apos;t available via API for{" "}
        {PLATFORM_CONFIG[platform ?? ""]?.label ?? "this platform"}. You can
        input retention data manually from your platform&apos;s native
        analytics.
      </p>

      {/* Input mode toggle */}
      <div className="flex items-center gap-1 rounded-md border border-border p-0.5 w-fit">
        <button
          onClick={() => setInputMode("csv")}
          className={cn(
            "rounded px-3 py-1 text-xs font-medium transition-colors",
            inputMode === "csv"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Comma-separated
        </button>
        <button
          onClick={() => setInputMode("individual")}
          className={cn(
            "rounded px-3 py-1 text-xs font-medium transition-colors",
            inputMode === "individual"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Individual inputs
        </button>
      </div>

      {inputMode === "csv" ? (
        <div className="space-y-2">
          <Label htmlFor="retention-csv">
            Retention percentages (comma-separated, e.g., 100, 85, 72, 65, 58,
            52, 48, 44, 40, 38)
          </Label>
          <Input
            id="retention-csv"
            placeholder="100, 85, 72, 65, 58, 52, 48, 44, 40, 38"
            value={csvValue}
            onChange={(e) => setCsvValue(e.target.value)}
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label>
            Retention at each checkpoint (0% to 100% of video progress)
          </Label>
          <div className="grid grid-cols-5 gap-2">
            {individualValues.map((val, i) => (
              <div key={i} className="space-y-1">
                <span className="text-[10px] text-muted-foreground">
                  {((i / (individualValues.length - 1)) * 100).toFixed(0)}%
                </span>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="--"
                  value={val}
                  onChange={(e) => {
                    const next = [...individualValues];
                    next[i] = e.target.value;
                    setIndividualValues(next);
                  }}
                  className="h-8 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {submitError && (
        <p className="text-sm text-destructive">{submitError}</p>
      )}

      {submitMutation.isSuccess && (
        <p className="text-sm text-green-600">
          Retention data saved successfully.
        </p>
      )}

      <Button
        onClick={handleSubmit}
        disabled={submitMutation.isPending}
        size="sm"
      >
        {submitMutation.isPending ? (
          <>
            <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            Submitting...
          </>
        ) : (
          "Submit Retention Data"
        )}
      </Button>
    </div>
  );
}

// ── Metric Tile ────────────────────────────────────────────

function MetricTile({
  icon: Icon,
  label,
  value,
  comparison,
  isScore,
}: {
  icon: React.ElementType;
  label: string;
  value?: number | null;
  comparison?: number | null;
  isScore?: boolean;
}) {
  const displayValue =
    value != null
      ? isScore
        ? value.toFixed(0)
        : formatNumber(value)
      : "--";

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Icon className="h-4 w-4" />
          <span className="text-xs font-medium">{label}</span>
        </div>
        <p className="mt-2 text-2xl font-bold">{displayValue}</p>
        {comparison != null && (
          <p
            className={cn(
              "mt-1 text-xs",
              comparison >= 0 ? "text-green-600" : "text-red-500"
            )}
          >
            {comparison >= 0 ? "+" : ""}
            {(comparison * 100).toFixed(0)}% vs avg
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Content Info Sidebar ───────────────────────────────────

function ContentInfoSidebar({
  contentPiece,
}: {
  contentPiece?: {
    id: string;
    title: string;
    topic?: string | null;
    mission?: string | null;
    platform?: string | null;
    format?: string | null;
    status?: string | null;
    postedAt?: string | null;
    pillarId?: string | null;
    pillarName?: string | null;
    pillarColor?: string | null;
    seriesId?: string | null;
    seriesName?: string | null;
    repurposingLevel?: number | null;
    parentPlatform?: string | null;
  } | null;
}) {
  if (!contentPiece) return null;

  const mission = contentPiece.mission;
  const missionCfg = mission ? MISSION_CONFIG[mission] : null;
  const platform = contentPiece.platform;
  const platCfg = platform ? PLATFORM_CONFIG[platform] : null;
  const PlatIcon = platCfg?.icon;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Content Info</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Mission */}
        {missionCfg && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Mission</span>
            <Badge
              className={cn(
                "text-[10px] px-1.5 py-0",
                missionCfg.bgClass,
                missionCfg.colorClass
              )}
            >
              {missionCfg.label}
            </Badge>
          </div>
        )}

        {/* Pillar */}
        {contentPiece.pillarName && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Pillar</span>
            <div className="flex items-center gap-1.5">
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{
                  backgroundColor:
                    contentPiece.pillarColor ?? "hsl(var(--primary))",
                }}
              />
              <span className="text-xs font-medium">
                {contentPiece.pillarName}
              </span>
            </div>
          </div>
        )}

        {/* Platform */}
        {platCfg && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Platform</span>
            <div className="flex items-center gap-1.5">
              {PlatIcon && <PlatIcon className="h-3.5 w-3.5" />}
              <span className="text-xs font-medium">{platCfg.label}</span>
            </div>
          </div>
        )}

        {/* Format */}
        {contentPiece.format && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Format</span>
            <span className="text-xs font-medium capitalize">
              {contentPiece.format.replace(/_/g, " ")}
            </span>
          </div>
        )}

        {/* Status */}
        {contentPiece.status && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Status</span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {contentPiece.status.charAt(0).toUpperCase() +
                contentPiece.status.slice(1)}
            </Badge>
          </div>
        )}

        {/* Posted date */}
        {contentPiece.postedAt && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">Posted</span>
            <span className="text-xs font-medium">
              {new Date(contentPiece.postedAt).toLocaleDateString()}
            </span>
          </div>
        )}

        <Separator />

        {/* Series link */}
        {contentPiece.seriesName && (
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Series</span>
            <p className="text-xs font-medium">{contentPiece.seriesName}</p>
          </div>
        )}

        {/* Repurposing ladder */}
        {contentPiece.repurposingLevel != null && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Repurpose Level
            </span>
            <span className="text-xs font-medium">
              Level {contentPiece.repurposingLevel}
            </span>
          </div>
        )}

        <Separator />

        {/* Actions */}
        <div className="space-y-2">
          {platform !== Platform.YOUTUBE && (
            <Button variant="outline" size="sm" className="w-full gap-1 text-xs">
              <ArrowUpRight className="h-3.5 w-3.5" />
              Escalate to YouTube
            </Button>
          )}
          <Button variant="outline" size="sm" className="w-full gap-1 text-xs">
            <Link2 className="h-3.5 w-3.5" />
            Create Derivative
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Loading State ──────────────────────────────────────────

function ContentAnalyticsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          {/* Retention chart skeleton */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-64" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-[200px] w-full" />
            </CardContent>
          </Card>

          {/* Metrics grid skeleton */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-16" />
                  <Skeleton className="mt-2 h-8 w-20" />
                  <Skeleton className="mt-1 h-3 w-24" />
                </CardContent>
              </Card>
            ))}
          </div>

          {/* AI Assessment skeleton */}
          <Card>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-4/5" />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar skeleton */}
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
          </CardHeader>
          <CardContent className="space-y-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
