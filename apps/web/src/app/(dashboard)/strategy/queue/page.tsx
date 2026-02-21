"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Youtube,
  Instagram,
  Music2,
  FileText,
  Pencil,
  Trash2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  ContentMission,
  ContentStatus,
  Platform,
  ContentFormat,
} from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

// ── Constants ──────────────────────────────────────────────

const STATUS_COLUMNS: { key: ContentStatus; label: string }[] = [
  { key: ContentStatus.IDEA, label: "Idea" },
  { key: ContentStatus.SCRIPTED, label: "Scripted" },
  { key: ContentStatus.FILMED, label: "Filmed" },
  { key: ContentStatus.EDITED, label: "Edited" },
  { key: ContentStatus.SCHEDULED, label: "Scheduled" },
  { key: ContentStatus.POSTED, label: "Posted" },
];

const MISSION_CONFIG: Record<
  string,
  { label: string; colorClass: string }
> = {
  [ContentMission.ATTRACT]: {
    label: "Attract",
    colorClass: "bg-attract text-white",
  },
  [ContentMission.NURTURE]: {
    label: "Nurture",
    colorClass: "bg-nurture text-white",
  },
  [ContentMission.POSITION]: {
    label: "Position",
    colorClass: "bg-position text-white",
  },
  [ContentMission.CONVERT]: {
    label: "Convert",
    colorClass: "bg-convert text-white",
  },
};

const PLATFORM_ICONS: Record<string, React.ElementType> = {
  [Platform.YOUTUBE]: Youtube,
  [Platform.INSTAGRAM]: Instagram,
  [Platform.TIKTOK]: Music2,
};

const FORMAT_LABELS: Record<string, string> = {
  [ContentFormat.LONG_FORM]: "Long Form",
  [ContentFormat.SHORT_FORM]: "Short Form",
  [ContentFormat.REEL]: "Reel",
  [ContentFormat.STORY]: "Story",
  [ContentFormat.CAROUSEL]: "Carousel",
  [ContentFormat.LIVE]: "Live",
  [ContentFormat.POST]: "Post",
};

const STATUS_LABELS: Record<string, string> = {
  [ContentStatus.IDEA]: "Idea",
  [ContentStatus.SCRIPTED]: "Scripted",
  [ContentStatus.FILMED]: "Filmed",
  [ContentStatus.EDITED]: "Edited",
  [ContentStatus.SCHEDULED]: "Scheduled",
  [ContentStatus.POSTED]: "Posted",
};

// ── Types ──────────────────────────────────────────────────

interface ContentPiece {
  id: string;
  title?: string | null;
  topic?: string | null;
  mission?: string | null;
  status?: string | null;
  platform?: string | null;
  format?: string | null;
  pillarId?: string | null;
  scheduledAt?: Date | string | null;
  createdAt: Date | string;
  [key: string]: unknown;
}

// ── Main Page ──────────────────────────────────────────────

export default function StrategyQueuePage() {
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterMission, setFilterMission] = useState<string>("all");
  const [filterPillar, setFilterPillar] = useState<string>("all");
  const [filterPlatform, setFilterPlatform] = useState<string>("all");
  const [editPiece, setEditPiece] = useState<ContentPiece | null>(null);

  const utils = trpc.useUtils();

  const contentQuery = trpc.contentPieces.list.useQuery({});
  const pillarsQuery = trpc.pillars.list.useQuery();

  const pieces = contentQuery.data ?? [];
  const pillars = pillarsQuery.data ?? [];

  const pillarMap = useMemo(() => {
    const m: Record<string, { name: string; color: string | null }> = {};
    for (const p of pillars) {
      m[p.id] = { name: p.name, color: p.color };
    }
    return m;
  }, [pillars]);

  // Apply filters
  const filteredPieces = useMemo(() => {
    return pieces.filter((p) => {
      if (filterStatus !== "all" && p.status !== filterStatus) return false;
      if (filterMission !== "all" && p.mission !== filterMission) return false;
      if (filterPillar !== "all" && p.pillarId !== filterPillar) return false;
      if (filterPlatform !== "all" && p.platform !== filterPlatform)
        return false;
      return true;
    });
  }, [pieces, filterStatus, filterMission, filterPillar, filterPlatform]);

  // Group by status for pipeline view
  const piecesByStatus = useMemo(() => {
    const groups: Record<string, ContentPiece[]> = {};
    for (const col of STATUS_COLUMNS) {
      groups[col.key] = [];
    }
    for (const piece of filteredPieces) {
      const status = piece.status ?? "idea";
      if (groups[status]) {
        groups[status].push(piece);
      }
    }
    return groups;
  }, [filteredPieces]);

  const isLoading = contentQuery.isLoading || pillarsQuery.isLoading;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Strategy Engine
          </h1>
          <p className="text-muted-foreground">
            Track your content pipeline from idea to posted.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-border">
        <Link
          href="/strategy"
          className="border-b-2 border-transparent px-3 pb-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Calendar
        </Link>
        <Link
          href="/strategy/queue"
          className="border-b-2 border-primary px-3 pb-2 text-sm font-medium text-foreground"
        >
          Queue
        </Link>
        <Link
          href="/strategy/series"
          className="border-b-2 border-transparent px-3 pb-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Series
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="filter-status" className="text-xs whitespace-nowrap">
            Status
          </Label>
          <Select
            id="filter-status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All</option>
            {STATUS_COLUMNS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Label htmlFor="filter-mission" className="text-xs whitespace-nowrap">
            Mission
          </Label>
          <Select
            id="filter-mission"
            value={filterMission}
            onChange={(e) => setFilterMission(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All</option>
            {Object.entries(ContentMission).map(([key, val]) => (
              <option key={val} value={val}>
                {key.charAt(0) + key.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Label htmlFor="filter-pillar" className="text-xs whitespace-nowrap">
            Pillar
          </Label>
          <Select
            id="filter-pillar"
            value={filterPillar}
            onChange={(e) => setFilterPillar(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Label
            htmlFor="filter-platform"
            className="text-xs whitespace-nowrap"
          >
            Platform
          </Label>
          <Select
            id="filter-platform"
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All</option>
            {Object.entries(Platform).map(([key, val]) => (
              <option key={val} value={val}>
                {key.charAt(0) + key.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>

        {(filterStatus !== "all" ||
          filterMission !== "all" ||
          filterPillar !== "all" ||
          filterPlatform !== "all") && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setFilterStatus("all");
              setFilterMission("all");
              setFilterPillar("all");
              setFilterPlatform("all");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Pipeline */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {STATUS_COLUMNS.map((col) => (
            <div key={col.key} className="space-y-2">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : filteredPieces.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No content pieces yet"
          description="Create your first content piece from the Calendar view to get started with your content pipeline."
          actionLabel="Go to Calendar"
          onAction={() => {
            window.location.href = "/strategy";
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {STATUS_COLUMNS.map((col) => {
            const columnPieces = piecesByStatus[col.key] ?? [];

            return (
              <div key={col.key} className="space-y-2">
                {/* Column Header */}
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">{col.label}</h3>
                  <Badge variant="secondary" className="text-[10px] px-1.5">
                    {columnPieces.length}
                  </Badge>
                </div>
                <Separator />

                {/* Column Cards */}
                <div className="space-y-2">
                  {columnPieces.map((piece) => (
                    <PipelineCard
                      key={piece.id}
                      piece={piece}
                      pillarMap={pillarMap}
                      onEdit={() => setEditPiece(piece)}
                      onStatusChange={(newStatus) => {
                        utils.contentPieces.list.invalidate();
                        utils.calendar.getSlots.invalidate();
                      }}
                    />
                  ))}

                  {columnPieces.length === 0 && (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No items
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Dialog */}
      {editPiece && (
        <EditContentDialog
          piece={editPiece}
          pillars={pillars}
          onClose={() => setEditPiece(null)}
          onUpdated={() => {
            utils.contentPieces.list.invalidate();
            utils.calendar.getSlots.invalidate();
            setEditPiece(null);
          }}
        />
      )}
    </div>
  );
}

// ── Pipeline Card ──────────────────────────────────────────

interface PipelineCardProps {
  piece: ContentPiece;
  pillarMap: Record<string, { name: string; color: string | null }>;
  onEdit: () => void;
  onStatusChange: (status: string) => void;
}

function PipelineCard({
  piece,
  pillarMap,
  onEdit,
  onStatusChange,
}: PipelineCardProps) {
  const utils = trpc.useUtils();
  const updatePiece = trpc.contentPieces.update.useMutation({
    onSuccess: () => {
      utils.contentPieces.list.invalidate();
      utils.calendar.getSlots.invalidate();
      onStatusChange(piece.status ?? "idea");
    },
  });

  const missionCfg = piece.mission ? MISSION_CONFIG[piece.mission] : null;
  const PlatformIcon = piece.platform
    ? PLATFORM_ICONS[piece.platform]
    : null;
  const pillar = piece.pillarId ? pillarMap[piece.pillarId] : null;
  const isIdea = piece.status === ContentStatus.IDEA;

  return (
    <Card className="cursor-pointer transition-shadow hover:shadow-md">
      <CardContent className="p-3">
        <div className="space-y-2">
          {/* Title */}
          <button
            onClick={onEdit}
            className="w-full text-left text-sm font-medium leading-tight hover:underline"
          >
            {piece.title}
          </button>

          {/* Badges row */}
          <div className="flex flex-wrap gap-1">
            {missionCfg && (
              <Badge
                className={cn(
                  "text-[10px] px-1.5 py-0",
                  missionCfg.colorClass
                )}
              >
                {missionCfg.label}
              </Badge>
            )}
            {pillar && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0"
                style={{
                  borderColor: pillar.color ?? undefined,
                  color: pillar.color ?? undefined,
                }}
              >
                {pillar.name}
              </Badge>
            )}
          </div>

          {/* Platform + date row */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {PlatformIcon && <PlatformIcon className="h-3 w-3" />}
            {piece.scheduledAt && (
              <span>
                {new Date(piece.scheduledAt).toLocaleDateString("default", {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            )}
          </div>

          {/* Status change */}
          <div className="pt-1">
            <Select
              value={piece.status ?? "idea"}
              onChange={(e) => {
                updatePiece.mutate({
                  id: piece.id,
                  data: { status: e.target.value as ContentStatus },
                });
              }}
              className="h-7 text-[10px]"
              disabled={updatePiece.isPending}
            >
              {STATUS_COLUMNS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </Select>
          </div>

          {/* Quick action for ideas */}
          {isIdea && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 w-full text-[10px]"
              asChild
            >
              <Link href={`/scripting/new?contentPieceId=${piece.id}`}>
                <FileText className="mr-1 h-3 w-3" />
                Create Script
              </Link>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ── Edit Content Dialog ────────────────────────────────────

interface EditContentDialogProps {
  piece: ContentPiece;
  pillars: { id: string; name: string }[];
  onClose: () => void;
  onUpdated: () => void;
}

function EditContentDialog({
  piece,
  pillars,
  onClose,
  onUpdated,
}: EditContentDialogProps) {
  const [title, setTitle] = useState(piece.title ?? "");
  const [topic, setTopic] = useState(piece.topic ?? "");
  const [mission, setMission] = useState(piece.mission ?? ContentMission.ATTRACT);
  const [pillarId, setPillarId] = useState(piece.pillarId ?? "");
  const [platform, setPlatform] = useState(piece.platform ?? Platform.YOUTUBE);
  const [format, setFormat] = useState(piece.format ?? ContentFormat.LONG_FORM);
  const [status, setStatus] = useState(piece.status ?? "idea");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updatePiece = trpc.contentPieces.update.useMutation();
  const deletePiece = trpc.contentPieces.delete.useMutation();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      await updatePiece.mutateAsync({
        id: piece.id,
        data: {
          title: title.trim(),
          topic: topic.trim() || undefined,
          mission: mission as ContentMission,
          pillarId: pillarId || undefined,
          platform: platform as Platform,
          format: format as ContentFormat,
          status: status as ContentStatus,
        },
      });
      onUpdated();
    } catch {
      // Error shown via mutation state
    }
  };

  const handleDelete = async () => {
    try {
      await deletePiece.mutateAsync({ id: piece.id });
      onUpdated();
    } catch {
      // Error shown via mutation state
    }
  };

  const isPending = updatePiece.isPending || deletePiece.isPending;
  const error = updatePiece.error?.message || deletePiece.error?.message;

  return (
    <Dialog open={true} onOpenChange={(val) => !val && onClose()}>
      <DialogContent>
        <form onSubmit={handleSave}>
          <DialogHeader>
            <DialogTitle>Edit Content Piece</DialogTitle>
            <DialogDescription>
              Update the details of this content piece.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="eq-title">Title</Label>
              <Input
                id="eq-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="eq-topic">Topic (optional)</Label>
              <Input
                id="eq-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="eq-mission">Mission</Label>
                <Select
                  id="eq-mission"
                  value={mission}
                  onChange={(e) => setMission(e.target.value)}
                >
                  {Object.entries(ContentMission).map(([key, val]) => (
                    <option key={val} value={val}>
                      {key.charAt(0) + key.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="eq-status">Status</Label>
                <Select
                  id="eq-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {STATUS_COLUMNS.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="eq-pillar">Pillar</Label>
                <Select
                  id="eq-pillar"
                  value={pillarId}
                  onChange={(e) => setPillarId(e.target.value)}
                >
                  <option value="">None</option>
                  {pillars.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="eq-platform">Platform</Label>
                <Select
                  id="eq-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                >
                  {Object.entries(Platform).map(([key, val]) => (
                    <option key={val} value={val}>
                      {key.charAt(0) + key.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="eq-format">Format</Label>
              <Select
                id="eq-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {Object.entries(ContentFormat).map(([key, val]) => (
                  <option key={val} value={val}>
                    {FORMAT_LABELS[val] ?? key}
                  </option>
                ))}
              </Select>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <div className="flex w-full items-center justify-between">
              <div>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={handleDelete}
                      disabled={isPending}
                    >
                      {deletePiece.isPending ? "Deleting..." : "Confirm Delete"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="mr-1 h-3 w-3" />
                    Delete
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onClose}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || !title.trim()}>
                  {updatePiece.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
