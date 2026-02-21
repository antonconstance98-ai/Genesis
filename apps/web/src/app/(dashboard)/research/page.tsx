"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  FileText,
  Database,
  Archive,
  ExternalLink,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ResearchSourceType, ReservoirCategory } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectItem } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

// ── Constants ─────────────────────────────────────────────────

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

const CATEGORY_LABELS: Record<string, string> = {
  hooks: "Hooks",
  storytelling: "Storytelling",
  visual_sound: "Visual & Sound",
  text_captions: "Text & Captions",
  ctas: "CTAs",
  concepts: "Concepts",
};

type ViewTab = "all" | "recent" | "high_potential" | "unreviewed";

// ── Helpers ─────────────────────────────────────────────────

function formatRelativeTime(date: Date | string): string {
  const now = Date.now();
  const then = new Date(date).getTime();
  const diffMs = now - then;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);
  const diffWeek = Math.floor(diffDay / 7);
  const diffMonth = Math.floor(diffDay / 30);

  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffWeek < 5) return `${diffWeek}w ago`;
  return `${diffMonth}mo ago`;
}

function getScoreColor(score: number): string {
  if (score > 70) return "text-green-600 dark:text-green-400";
  if (score >= 40) return "text-yellow-600 dark:text-yellow-400";
  return "text-red-600 dark:text-red-400";
}

// ── Main Page ───────────────────────────────────────────────

export default function ResearchPage() {
  const router = useRouter();
  const utils = trpc.useUtils();

  // State
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [viewTab, setViewTab] = useState<ViewTab>("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [saveToReservoirOpen, setSaveToReservoirOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [expandedAngles, setExpandedAngles] = useState<Record<string, boolean>>({});

  // Add manual form state
  const [addTitle, setAddTitle] = useState("");
  const [addUrl, setAddUrl] = useState("");
  const [addNote, setAddNote] = useState("");
  const [addSourceType, setAddSourceType] = useState("manual");

  // Save to reservoir form state
  const [reservoirNote, setReservoirNote] = useState("");
  const [reservoirCategory, setReservoirCategory] = useState("hooks");
  const [reservoirTags, setReservoirTags] = useState("");

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Data queries
  const isSearching = debouncedSearch.length > 0;

  const listQuery = trpc.research.list.useQuery(
    { archived: false },
    { enabled: !isSearching }
  );

  const searchQuery = trpc.research.search.useQuery(
    { query: debouncedSearch, limit: 50 },
    { enabled: isSearching }
  );

  const pillarsQuery = trpc.pillars.list.useQuery();

  // Mutations
  const addManualMutation = trpc.research.addManual.useMutation({
    onSuccess: () => {
      utils.research.list.invalidate();
      setAddDialogOpen(false);
      setAddTitle("");
      setAddUrl("");
      setAddNote("");
      setAddSourceType("manual");
    },
  });

  const archiveMutation = trpc.research.updateStatus.useMutation({
    onSuccess: () => {
      utils.research.list.invalidate();
    },
  });

  const createReservoirMutation = trpc.reservoir.create.useMutation({
    onSuccess: () => {
      utils.reservoir.list.invalidate();
      setSaveToReservoirOpen(false);
      setSelectedItem(null);
      setReservoirNote("");
      setReservoirCategory("hooks");
      setReservoirTags("");
    },
  });

  // Pillar name lookup
  const pillarMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of pillarsQuery.data ?? []) {
      map[p.id] = p.name;
    }
    return map;
  }, [pillarsQuery.data]);

  // Filter items by view tab
  const rawItems = isSearching ? (searchQuery.data ?? []) : (listQuery.data ?? []);

  const items = useMemo(() => {
    let filtered = [...rawItems];

    switch (viewTab) {
      case "recent":
        filtered.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      case "high_potential":
        filtered = filtered.filter((item) => (item.score ?? 0) > 70);
        filtered.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
        break;
      case "unreviewed":
        filtered = filtered.filter(
          (item) => item.score === null || item.score === undefined
        );
        break;
      default:
        // "all" — default ordering from query
        break;
    }

    return filtered;
  }, [rawItems, viewTab]);

  const isLoading = isSearching ? searchQuery.isLoading : listQuery.isLoading;

  // Handlers
  const handleArchive = useCallback(
    (id: string) => {
      archiveMutation.mutate({ id, archived: true });
    },
    [archiveMutation]
  );

  const handleSaveToReservoir = useCallback(
    (item: any) => {
      setSelectedItem(item);
      setReservoirNote(item.summary ?? "");
      setReservoirCategory("hooks");
      setReservoirTags("");
      setSaveToReservoirOpen(true);
    },
    []
  );

  const handleSubmitReservoir = useCallback(() => {
    const tags = reservoirTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    createReservoirMutation.mutate({
      category: reservoirCategory,
      note: reservoirNote,
      sourceUrl: selectedItem?.sourceUrl ?? undefined,
      tags: tags.length > 0 ? tags : undefined,
    });
  }, [
    reservoirCategory,
    reservoirNote,
    reservoirTags,
    selectedItem,
    createReservoirMutation,
  ]);

  const handleSubmitAdd = useCallback(() => {
    addManualMutation.mutate({
      title: addTitle,
      sourceUrl: addUrl || undefined,
      note: addNote || undefined,
      sourceType: addSourceType,
    });
  }, [addTitle, addUrl, addNote, addSourceType, addManualMutation]);

  const toggleAngles = useCallback((id: string) => {
    setExpandedAngles((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Research Hub</h1>
          <p className="text-muted-foreground">
            AI-powered content research with automatic crawling and analysis.
          </p>
        </div>
        <Button onClick={() => setAddDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Research
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search research items..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* View Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-px">
        {(
          [
            { key: "all", label: "All" },
            { key: "recent", label: "By Recency" },
            { key: "high_potential", label: "High Potential" },
            { key: "unreviewed", label: "Unreviewed" },
          ] as { key: ViewTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setViewTab(tab.key)}
            className={cn(
              "whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors",
              viewTab === tab.key
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-16 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                  <Skeleton className="h-3 w-4/6" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No research items yet"
          description="Add items manually or configure automatic crawling to discover content ideas."
          actionLabel="Add Research"
          onAction={() => setAddDialogOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const angles = Array.isArray(item.angles)
              ? (item.angles as string[])
              : [];
            const pillarIds = Array.isArray(item.pillarIds)
              ? (item.pillarIds as string[])
              : [];
            const isAnglesExpanded = expandedAngles[item.id] ?? false;

            return (
              <Card key={item.id} className="flex flex-col">
                <CardContent className="flex flex-1 flex-col p-4 space-y-3">
                  {/* Title + Source badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {item.sourceUrl ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-sm leading-tight hover:underline flex items-center gap-1"
                        >
                          <span className="line-clamp-2">
                            {item.title ?? "Untitled"}
                          </span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                        </a>
                      ) : (
                        <p className="font-semibold text-sm leading-tight line-clamp-2">
                          {item.title ?? "Untitled"}
                        </p>
                      )}
                    </div>
                    {item.sourceType && (
                      <Badge
                        className={cn(
                          "shrink-0 text-[10px] px-1.5 py-0",
                          SOURCE_TYPE_COLORS[item.sourceType] ?? ""
                        )}
                      >
                        {SOURCE_TYPE_LABELS[item.sourceType] ??
                          item.sourceType}
                      </Badge>
                    )}
                  </div>

                  {/* Summary */}
                  {item.summary && (
                    <p className="text-xs text-muted-foreground line-clamp-3">
                      {item.summary}
                    </p>
                  )}

                  {/* Pillar tags */}
                  {pillarIds.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {pillarIds.map((pid) => (
                        <Badge
                          key={pid}
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {pillarMap[pid] ?? "Pillar"}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Score */}
                  {item.score !== null && item.score !== undefined && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "w-fit text-xs font-medium",
                        getScoreColor(item.score)
                      )}
                    >
                      Score: {Math.round(item.score)}/100
                    </Badge>
                  )}

                  {/* Suggested Angles */}
                  {angles.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-[11px] text-muted-foreground line-clamp-1">
                        {angles[0]}
                      </p>
                      {angles.length > 1 && (
                        <>
                          <button
                            onClick={() => toggleAngles(item.id)}
                            className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                          >
                            {isAnglesExpanded ? (
                              <>
                                <ChevronUp className="h-3 w-3" />
                                Hide angles
                              </>
                            ) : (
                              <>
                                <ChevronDown className="h-3 w-3" />
                                +{angles.length - 1} more angles
                              </>
                            )}
                          </button>
                          {isAnglesExpanded && (
                            <ul className="space-y-0.5 pl-2 text-[11px] text-muted-foreground">
                              {angles.slice(1).map((angle, idx) => (
                                <li key={idx}>{angle}</li>
                              ))}
                            </ul>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* Date */}
                  <p className="text-[10px] text-muted-foreground">
                    {formatRelativeTime(item.createdAt)}
                  </p>

                  {/* Spacer to push actions to bottom */}
                  <div className="flex-1" />

                  {/* Actions */}
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-border">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() =>
                        router.push(
                          `/scripting/new?topic=${encodeURIComponent(item.title ?? "")}`
                        )
                      }
                    >
                      <FileText className="mr-1 h-3 w-3" />
                      Script This
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleSaveToReservoir(item)}
                    >
                      <Database className="mr-1 h-3 w-3" />
                      Save
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => handleArchive(item.id)}
                      disabled={archiveMutation.isPending}
                    >
                      <Archive className="mr-1 h-3 w-3" />
                      Archive
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Research Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Research Item</DialogTitle>
            <DialogDescription>
              Manually add a research item to your hub.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="add-title">Title *</Label>
              <Input
                id="add-title"
                placeholder="Research item title"
                value={addTitle}
                onChange={(e) => setAddTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-url">URL (optional)</Label>
              <Input
                id="add-url"
                placeholder="https://..."
                value={addUrl}
                onChange={(e) => setAddUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-note">Note (optional)</Label>
              <Textarea
                id="add-note"
                placeholder="Key takeaway or summary..."
                value={addNote}
                onChange={(e) => setAddNote(e.target.value)}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-source-type">Source Type</Label>
              <Select
                id="add-source-type"
                value={addSourceType}
                onChange={(e) => setAddSourceType(e.target.value)}
              >
                <SelectItem value="manual">Manual</SelectItem>
                <SelectItem value="reddit">Reddit</SelectItem>
                <SelectItem value="rss">RSS</SelectItem>
                <SelectItem value="scholar">Scholar</SelectItem>
                <SelectItem value="news">News</SelectItem>
                <SelectItem value="youtube">YouTube</SelectItem>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitAdd}
              disabled={!addTitle.trim() || addManualMutation.isPending}
            >
              {addManualMutation.isPending ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save to Reservoir Dialog */}
      <Dialog open={saveToReservoirOpen} onOpenChange={setSaveToReservoirOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save to Reservoir</DialogTitle>
            <DialogDescription>
              Save this research insight to your evergreen reservoir.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reservoir-category">Category *</Label>
              <Select
                id="reservoir-category"
                value={reservoirCategory}
                onChange={(e) => setReservoirCategory(e.target.value)}
              >
                {Object.entries(ReservoirCategory).map(([key, value]) => (
                  <SelectItem key={value} value={value}>
                    {CATEGORY_LABELS[value] ?? key}
                  </SelectItem>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="reservoir-note">Note</Label>
              <Textarea
                id="reservoir-note"
                placeholder="What makes this valuable..."
                value={reservoirNote}
                onChange={(e) => setReservoirNote(e.target.value)}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reservoir-tags">Tags (comma-separated)</Label>
              <Input
                id="reservoir-tags"
                placeholder="hook, storytelling, engagement"
                value={reservoirTags}
                onChange={(e) => setReservoirTags(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setSaveToReservoirOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitReservoir}
              disabled={createReservoirMutation.isPending}
            >
              {createReservoirMutation.isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
