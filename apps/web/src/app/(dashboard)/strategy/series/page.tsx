"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, Pencil, Trash2, Repeat, Layers } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

// ── Constants ──────────────────────────────────────────────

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

// ── Types ──────────────────────────────────────────────────

interface Series {
  id: string;
  name: string;
  cadence: string | null;
  pillarId: string | null;
  mission: string | null;
}

// ── Main Page ──────────────────────────────────────────────

export default function SeriesPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editSeries, setEditSeries] = useState<Series | null>(null);

  const utils = trpc.useUtils();

  const seriesQuery = trpc.series.list.useQuery();
  const pillarsQuery = trpc.pillars.list.useQuery();

  const seriesList = seriesQuery.data ?? [];
  const pillars = pillarsQuery.data ?? [];

  const isLoading = seriesQuery.isLoading || pillarsQuery.isLoading;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Strategy Engine
          </h1>
          <p className="text-muted-foreground">
            Manage your Signature Series -- recurring content formats.
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus className="mr-1 h-4 w-4" />
          Create Series
        </Button>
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
          className="border-b-2 border-transparent px-3 pb-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Queue
        </Link>
        <Link
          href="/strategy/series"
          className="border-b-2 border-primary px-3 pb-2 text-sm font-medium text-foreground"
        >
          Series
        </Link>
      </div>

      {/* Subtitle */}
      <div>
        <h2 className="text-lg font-semibold">Signature Series</h2>
        <p className="text-sm text-muted-foreground">
          Recurring content formats that build audience expectations and
          consistency.
        </p>
      </div>

      {/* Series List */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-4 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : seriesList.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No Signature Series yet"
          description="Create recurring content formats to build audience expectations. Examples: 'Monday Motivation', 'Friday Q&A', 'Weekly Tips'."
          actionLabel="Create Your First Series"
          onAction={() => setCreateDialogOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {seriesList.map((series) => (
            <SeriesCard
              key={series.id}
              series={series}
              pillars={pillars}
              onEdit={() => setEditSeries(series)}
              onDeleted={() => {
                utils.series.list.invalidate();
              }}
            />
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <SeriesFormDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        pillars={pillars}
        onSaved={() => {
          utils.series.list.invalidate();
          setCreateDialogOpen(false);
        }}
      />

      {/* Edit Dialog */}
      {editSeries && (
        <SeriesFormDialog
          open={true}
          onOpenChange={(val) => !val && setEditSeries(null)}
          series={editSeries}
          pillars={pillars}
          onSaved={() => {
            utils.series.list.invalidate();
            setEditSeries(null);
          }}
        />
      )}
    </div>
  );
}

// ── Series Card ────────────────────────────────────────────

interface SeriesCardProps {
  series: Series;
  pillars: { id: string; name: string; color: string | null }[];
  onEdit: () => void;
  onDeleted: () => void;
}

function SeriesCard({ series, pillars, onEdit, onDeleted }: SeriesCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const deleteSeries = trpc.series.delete.useMutation({
    onSuccess: () => onDeleted(),
  });

  const missionCfg = series.mission ? MISSION_CONFIG[series.mission] : null;
  const pillar = pillars.find((p) => p.id === series.pillarId);

  return (
    <Card className="transition-shadow hover:shadow-md">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <CardTitle className="text-base">{series.name}</CardTitle>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onEdit}
            >
              <Pencil className="h-3 w-3" />
            </Button>
            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => deleteSeries.mutate({ id: series.id })}
                  disabled={deleteSeries.isPending}
                >
                  {deleteSeries.isPending ? "..." : "Yes"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setConfirmDelete(false)}
                >
                  No
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
        {series.cadence && (
          <CardDescription className="flex items-center gap-1">
            <Repeat className="h-3 w-3" />
            {series.cadence}
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-1.5">
          {pillar && (
            <Badge
              variant="outline"
              className="text-xs"
              style={{
                borderColor: pillar.color ?? undefined,
                color: pillar.color ?? undefined,
              }}
            >
              <Layers className="mr-1 h-3 w-3" />
              {pillar.name}
            </Badge>
          )}
          {missionCfg && (
            <Badge className={cn("text-xs", missionCfg.colorClass)}>
              {missionCfg.label}
            </Badge>
          )}
        </div>
        {deleteSeries.isError && (
          <p className="mt-2 text-xs text-destructive">
            {deleteSeries.error.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Series Form Dialog ─────────────────────────────────────

interface SeriesFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  series?: Series;
  pillars: { id: string; name: string }[];
  onSaved: () => void;
}

function SeriesFormDialog({
  open,
  onOpenChange,
  series,
  pillars,
  onSaved,
}: SeriesFormDialogProps) {
  const isEditing = !!series;

  const [name, setName] = useState(series?.name ?? "");
  const [cadence, setCadence] = useState(series?.cadence ?? "");
  const [pillarId, setPillarId] = useState(series?.pillarId ?? "");
  const [mission, setMission] = useState(
    series?.mission ?? ContentMission.ATTRACT
  );

  const createSeries = trpc.series.create.useMutation();
  const updateSeries = trpc.series.update.useMutation();

  const handleOpenChange = (val: boolean) => {
    if (val && !series) {
      setName("");
      setCadence("");
      setPillarId("");
      setMission(ContentMission.ATTRACT);
    }
    onOpenChange(val);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      if (isEditing && series) {
        await updateSeries.mutateAsync({
          id: series.id,
          data: {
            name: name.trim(),
            cadence: cadence.trim() || undefined,
            pillarId: pillarId || undefined,
            mission: mission as ContentMission,
          },
        });
      } else {
        await createSeries.mutateAsync({
          name: name.trim(),
          cadence: cadence.trim(),
          pillarId: pillarId || undefined,
          mission: mission as ContentMission,
        });
      }
      onSaved();
    } catch {
      // Error shown via mutation state
    }
  };

  const isPending = createSeries.isPending || updateSeries.isPending;
  const error = createSeries.error?.message || updateSeries.error?.message;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Edit Series" : "Create Signature Series"}
            </DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update the details of this series."
                : "Define a recurring content format to build consistency."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="sf-name">Name</Label>
              <Input
                id="sf-name"
                placeholder="e.g., Monday Motivation, Weekly Tips"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sf-cadence">Cadence</Label>
              <Input
                id="sf-cadence"
                placeholder="e.g., Every Monday, Bi-weekly on Fridays"
                value={cadence}
                onChange={(e) => setCadence(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sf-pillar">Pillar</Label>
                <Select
                  id="sf-pillar"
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
                <Label htmlFor="sf-mission">Mission</Label>
                <Select
                  id="sf-mission"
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
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim()}>
              {isPending
                ? isEditing
                  ? "Saving..."
                  : "Creating..."
                : isEditing
                  ? "Save"
                  : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
