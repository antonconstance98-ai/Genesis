"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, FileText, Search } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission, ContentStatus } from "@genesis/shared";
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
  CardContent,
} from "@/components/ui/card";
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

const STATUS_LABELS: Record<string, string> = {
  [ContentStatus.IDEA]: "Idea",
  [ContentStatus.SCRIPTED]: "Scripted",
  [ContentStatus.FILMED]: "Filmed",
  [ContentStatus.EDITED]: "Edited",
  [ContentStatus.SCHEDULED]: "Scheduled",
  [ContentStatus.POSTED]: "Posted",
};

// ── Types ──────────────────────────────────────────────────

interface ScriptRow {
  id: string;
  contentPieceId: string | null;
  hook: string | null;
  hookType: string | null;
  updatedAt: Date;
}

interface ContentPieceRow {
  id: string;
  title: string | null;
  mission: string | null;
  status: string | null;
  pillarId: string | null;
  [key: string]: unknown;
}

interface EnrichedScript {
  id: string;
  contentPieceId: string | null;
  hook: string | null;
  hookType: string | null;
  updatedAt: Date;
  contentPiece?: ContentPieceRow | null;
}

// ── Main Page ──────────────────────────────────────────────

export default function ScriptingListPage() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [filterPillar, setFilterPillar] = useState<string>("all");
  const [filterMission, setFilterMission] = useState<string>("all");

  const scriptsQuery = trpc.scripts.list.useQuery({});
  const contentPiecesQuery = trpc.contentPieces.list.useQuery({});
  const pillarsQuery = trpc.pillars.list.useQuery();

  const scripts = scriptsQuery.data ?? [];
  const contentPieces = contentPiecesQuery.data ?? [];
  const pillars = pillarsQuery.data ?? [];

  // Build content piece lookup
  const pieceMap = useMemo(() => {
    const m: Record<string, ContentPieceRow> = {};
    for (const p of contentPieces) {
      m[p.id] = p;
    }
    return m;
  }, [contentPieces]);

  const pillarMap = useMemo(() => {
    const m: Record<string, { name: string; color: string | null }> = {};
    for (const p of pillars) {
      m[p.id] = { name: p.name, color: p.color };
    }
    return m;
  }, [pillars]);

  // Enrich scripts with content piece data and apply filters
  const enrichedScripts: EnrichedScript[] = useMemo(() => {
    return scripts.map((s) => ({
      ...s,
      contentPiece: s.contentPieceId ? pieceMap[s.contentPieceId] ?? null : null,
    }));
  }, [scripts, pieceMap]);

  const filteredScripts = useMemo(() => {
    return enrichedScripts.filter((s) => {
      // Pillar filter
      if (filterPillar !== "all") {
        if (s.contentPiece?.pillarId !== filterPillar) return false;
      }
      // Mission filter
      if (filterMission !== "all") {
        if (s.contentPiece?.mission !== filterMission) return false;
      }
      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const title = s.contentPiece?.title?.toLowerCase() ?? "";
        const hook = s.hook?.toLowerCase() ?? "";
        if (!title.includes(q) && !hook.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedScripts, filterPillar, filterMission, search]);

  const isLoading =
    scriptsQuery.isLoading ||
    contentPiecesQuery.isLoading ||
    pillarsQuery.isLoading;
  const hasActiveFilters =
    filterPillar !== "all" ||
    filterMission !== "all" ||
    search.trim() !== "";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Scripting Studio
          </h1>
          <p className="text-muted-foreground">
            Write and manage your content scripts using the 6-part framework.
          </p>
        </div>
        <Button asChild>
          <Link href="/scripting/new">
            <Plus className="mr-1 h-4 w-4" />
            New Script
          </Link>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search scripts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Label
            htmlFor="filter-pillar"
            className="text-xs whitespace-nowrap"
          >
            Pillar
          </Label>
          <Select
            id="filter-pillar"
            value={filterPillar}
            onChange={(e) => setFilterPillar(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All Pillars</option>
            {pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Label
            htmlFor="filter-mission"
            className="text-xs whitespace-nowrap"
          >
            Mission
          </Label>
          <Select
            id="filter-mission"
            value={filterMission}
            onChange={(e) => setFilterMission(e.target.value)}
            className="h-8 w-32 text-xs"
          >
            <option value="all">All Missions</option>
            {Object.entries(ContentMission).map(([key, val]) => (
              <option key={val} value={val}>
                {key.charAt(0) + key.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => {
              setSearch("");
              setFilterPillar("all");
              setFilterMission("all");
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {/* Script Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <Skeleton className="h-5 w-3/4" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <Skeleton className="h-5 w-14 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredScripts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No scripts yet"
          description="No scripts yet — create your first script to get started."
          actionLabel="New Script"
          onAction={() => router.push("/scripting/new")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredScripts.map((script) => (
            <ScriptCard
              key={script.id}
              script={script}
              pillarMap={pillarMap}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Script Card ────────────────────────────────────────────

interface ScriptCardProps {
  script: EnrichedScript;
  pillarMap: Record<string, { name: string; color: string | null }>;
}

function ScriptCard({ script, pillarMap }: ScriptCardProps) {
  const title = script.contentPiece?.title ?? "Untitled Script";
  const mission = script.contentPiece?.mission;
  const missionCfg = mission ? MISSION_CONFIG[mission] : null;
  const status = script.contentPiece?.status;
  const pillar = script.contentPiece?.pillarId
    ? pillarMap[script.contentPiece.pillarId]
    : null;
  const hookPreview = script.hook
    ? script.hook.length > 100
      ? script.hook.substring(0, 100) + "..."
      : script.hook
    : null;
  const updatedDate = new Date(script.updatedAt).toLocaleDateString(
    "default",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    }
  );

  return (
    <Link href={`/scripting/${script.id}`}>
      <Card className="cursor-pointer transition-shadow hover:shadow-md h-full">
        <CardHeader className="pb-3">
          <CardTitle className="text-base leading-tight line-clamp-2">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {/* Badges */}
            <div className="flex flex-wrap gap-1.5">
              {status && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                  {STATUS_LABELS[status] ?? status}
                </Badge>
              )}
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

            {/* Hook preview */}
            {hookPreview && (
              <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                {hookPreview}
              </p>
            )}

            {/* Updated date */}
            <p className="text-[10px] text-muted-foreground">
              Updated {updatedDate}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
