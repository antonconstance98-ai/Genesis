"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  Search,
  Plus,
  Pencil,
  Trash2,
  ExternalLink,
  FileText,
  AlertTriangle,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ReservoirCategory } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import {
  Card,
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

const CATEGORY_COLORS: Record<string, string> = {
  hooks:
    "bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300",
  storytelling:
    "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
  visual_sound:
    "bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300",
  text_captions:
    "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
  ctas: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  concepts:
    "bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300",
};

const CATEGORY_LABELS: Record<string, string> = {
  hooks: "Hooks",
  storytelling: "Storytelling",
  visual_sound: "Visual & Sound",
  text_captions: "Text & Captions",
  ctas: "CTAs",
  concepts: "Concepts",
};

const CATEGORY_TAB_VALUES = [
  { key: "all", label: "All" },
  { key: "hooks", label: "Hooks" },
  { key: "storytelling", label: "Storytelling" },
  { key: "visual_sound", label: "Visual & Sound" },
  { key: "text_captions", label: "Text & Captions" },
  { key: "ctas", label: "CTAs" },
  { key: "concepts", label: "Concepts" },
];

// ── Helpers ─────────────────────────────────────────────────

function isStale(createdAt: Date | string): boolean {
  const sixMonthsMs = 6 * 30 * 24 * 60 * 60 * 1000;
  return Date.now() - new Date(createdAt).getTime() > sixMonthsMs;
}

function truncateUrl(url: string, maxLen = 40): string {
  try {
    const u = new URL(url);
    const display = u.hostname + u.pathname;
    return display.length > maxLen
      ? display.substring(0, maxLen) + "..."
      : display;
  } catch {
    return url.length > maxLen ? url.substring(0, maxLen) + "..." : url;
  }
}

// ── Main Page ───────────────────────────────────────────────

export default function ReservoirPage() {
  const router = useRouter();
  const utils = trpc.useUtils();

  // State
  const [searchText, setSearchText] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);

  // Form state for add/edit
  const [formCategory, setFormCategory] = useState("hooks");
  const [formNote, setFormNote] = useState("");
  const [formSourceUrl, setFormSourceUrl] = useState("");
  const [formTags, setFormTags] = useState("");

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchText);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchText]);

  // Data queries
  const isSearching = debouncedSearch.length > 0;

  const categoryFilter =
    activeCategory !== "all" ? activeCategory : undefined;

  const listQuery = trpc.reservoir.list.useQuery(
    { category: categoryFilter },
    { enabled: !isSearching }
  );

  const searchQuery = trpc.reservoir.search.useQuery(
    {
      query: debouncedSearch,
      category: categoryFilter,
      limit: 50,
    },
    { enabled: isSearching }
  );

  // Mutations
  const createMutation = trpc.reservoir.create.useMutation({
    onSuccess: () => {
      utils.reservoir.list.invalidate();
      resetForm();
      setAddDialogOpen(false);
    },
  });

  const updateMutation = trpc.reservoir.update.useMutation({
    onSuccess: () => {
      utils.reservoir.list.invalidate();
      resetForm();
      setEditDialogOpen(false);
      setSelectedItem(null);
    },
  });

  const deleteMutation = trpc.reservoir.delete.useMutation({
    onSuccess: () => {
      utils.reservoir.list.invalidate();
      setDeleteConfirmOpen(false);
      setSelectedItem(null);
    },
  });

  const items = (isSearching ? (searchQuery.data ?? []) : (listQuery.data ?? [])) as NonNullable<typeof listQuery.data>;
  const isLoading = isSearching ? searchQuery.isLoading : listQuery.isLoading;

  // Helpers
  function resetForm() {
    setFormCategory("hooks");
    setFormNote("");
    setFormSourceUrl("");
    setFormTags("");
  }

  function openAdd() {
    resetForm();
    setAddDialogOpen(true);
  }

  function openEdit(item: any) {
    setSelectedItem(item);
    setFormCategory(item.category ?? "hooks");
    setFormNote(item.note ?? "");
    setFormSourceUrl(item.sourceUrl ?? "");
    setFormTags(
      Array.isArray(item.tags) ? (item.tags as string[]).join(", ") : ""
    );
    setEditDialogOpen(true);
  }

  function openDelete(item: any) {
    setSelectedItem(item);
    setDeleteConfirmOpen(true);
  }

  const parseTags = useCallback((input: string): string[] => {
    return input
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
  }, []);

  const handleCreate = useCallback(() => {
    const tags = parseTags(formTags);
    createMutation.mutate({
      category: formCategory,
      note: formNote || undefined,
      sourceUrl: formSourceUrl || undefined,
      tags: tags.length > 0 ? tags : undefined,
    });
  }, [formCategory, formNote, formSourceUrl, formTags, parseTags, createMutation]);

  const handleUpdate = useCallback(() => {
    if (!selectedItem) return;
    const tags = parseTags(formTags);
    updateMutation.mutate({
      id: selectedItem.id,
      category: formCategory,
      note: formNote,
      sourceUrl: formSourceUrl || null,
      tags,
    });
  }, [
    selectedItem,
    formCategory,
    formNote,
    formSourceUrl,
    formTags,
    parseTags,
    updateMutation,
  ]);

  const handleDelete = useCallback(() => {
    if (!selectedItem) return;
    deleteMutation.mutate({ id: selectedItem.id });
  }, [selectedItem, deleteMutation]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Evergreen Reservoir
          </h1>
          <p className="text-muted-foreground">
            Your library of reusable content elements and inspiration.
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Add Item
        </Button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search your reservoir..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Category Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-px">
        {CATEGORY_TAB_VALUES.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveCategory(tab.key)}
            className={cn(
              "whitespace-nowrap px-4 py-2 text-sm font-medium transition-colors",
              activeCategory === tab.key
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
                <Skeleton className="h-4 w-20 rounded-full" />
                <div className="space-y-1">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-5/6" />
                  <Skeleton className="h-3 w-4/6" />
                </div>
                <div className="flex gap-1">
                  <Skeleton className="h-5 w-12 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-8" />
                  <Skeleton className="h-8 w-8" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Database}
          title="Your reservoir is empty"
          description="Start collecting hooks, storytelling structures, visual ideas, and more."
          actionLabel="Add Item"
          onAction={openAdd}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const tags = Array.isArray(item.tags)
              ? (item.tags as string[])
              : [];
            const stale = isStale(item.createdAt);

            return (
              <Card
                key={item.id}
                className={cn(
                  "flex flex-col",
                  stale && "border-l-4 border-l-amber-400"
                )}
              >
                <CardContent className="flex flex-1 flex-col p-4 space-y-3">
                  {/* Category + staleness */}
                  <div className="flex items-center gap-2">
                    {item.category && (
                      <Badge
                        className={cn(
                          "text-[10px] px-1.5 py-0",
                          CATEGORY_COLORS[item.category] ?? ""
                        )}
                      >
                        {CATEGORY_LABELS[item.category] ?? item.category}
                      </Badge>
                    )}
                    {stale && (
                      <Badge
                        variant="outline"
                        className="text-[10px] px-1.5 py-0 text-amber-600 border-amber-300 dark:text-amber-400 dark:border-amber-700"
                      >
                        <AlertTriangle className="mr-0.5 h-2.5 w-2.5" />
                        Saved 6+ months ago
                      </Badge>
                    )}
                  </div>

                  {/* Note / Description */}
                  {item.note && (
                    <p className="text-sm text-foreground leading-relaxed">
                      {item.note}
                    </p>
                  )}

                  {/* Source URL */}
                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {truncateUrl(item.sourceUrl)}
                    </a>
                  )}

                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {tags.map((tag, idx) => (
                        <Badge
                          key={idx}
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Referenced count */}
                  <p className="text-[10px] text-muted-foreground">
                    Referenced {item.timesReferenced ?? 0} times
                  </p>

                  {/* Spacer */}
                  <div className="flex-1" />

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 pt-1 border-t border-border">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => router.push("/scripting/new")}
                    >
                      <FileText className="mr-1 h-3 w-3" />
                      Use in Script
                    </Button>
                    <div className="flex-1" />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => openEdit(item)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      onClick={() => openDelete(item)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Item Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Reservoir Item</DialogTitle>
            <DialogDescription>
              Add a reusable content element to your reservoir.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="add-category">Category *</Label>
              <Select
                id="add-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
              >
                {Object.entries(ReservoirCategory).map(([key, value]) => (
                  <SelectItem key={value} value={value}>
                    {CATEGORY_LABELS[value] ?? key}
                  </SelectItem>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-note">Note *</Label>
              <Textarea
                id="add-note"
                placeholder="Describe the content element..."
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-source-url">Source URL (optional)</Label>
              <Input
                id="add-source-url"
                placeholder="https://..."
                value={formSourceUrl}
                onChange={(e) => setFormSourceUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-tags">Tags (comma-separated)</Label>
              <Input
                id="add-tags"
                placeholder="engagement, hook, intro"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
              />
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
              onClick={handleCreate}
              disabled={!formNote.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Reservoir Item</DialogTitle>
            <DialogDescription>
              Update this content element.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-category">Category</Label>
              <Select
                id="edit-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
              >
                {Object.entries(ReservoirCategory).map(([key, value]) => (
                  <SelectItem key={value} value={value}>
                    {CATEGORY_LABELS[value] ?? key}
                  </SelectItem>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-note">Note</Label>
              <Textarea
                id="edit-note"
                placeholder="Describe the content element..."
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-source-url">Source URL</Label>
              <Input
                id="edit-source-url"
                placeholder="https://..."
                value={formSourceUrl}
                onChange={(e) => setFormSourceUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-tags">Tags (comma-separated)</Label>
              <Input
                id="edit-tags"
                placeholder="engagement, hook, intro"
                value={formTags}
                onChange={(e) => setFormTags(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this reservoir item? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
