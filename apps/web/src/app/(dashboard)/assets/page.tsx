"use client";

import { useState, useMemo, useCallback } from "react";
import {
  FolderOpen,
  Plus,
  Trash2,
  Pencil,
  Search,
  Film,
  Image,
  Palette,
  Music,
  FileText,
  Package,
  AlertTriangle,
  Check,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { AssetType } from "@genesis/shared";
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

const ASSET_TYPE_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType; color: string; bgColor: string }
> = {
  [AssetType.BROLL]: {
    label: "B-Roll",
    icon: Film,
    color: "text-blue-600",
    bgColor: "bg-blue-100 dark:bg-blue-900/30",
  },
  [AssetType.SCREENSHOT]: {
    label: "Screenshot",
    icon: Image,
    color: "text-green-600",
    bgColor: "bg-green-100 dark:bg-green-900/30",
  },
  [AssetType.GRAPHIC]: {
    label: "Graphic",
    icon: Palette,
    color: "text-purple-600",
    bgColor: "bg-purple-100 dark:bg-purple-900/30",
  },
  [AssetType.AUDIO]: {
    label: "Audio",
    icon: Music,
    color: "text-orange-600",
    bgColor: "bg-orange-100 dark:bg-orange-900/30",
  },
  [AssetType.TEMPLATE]: {
    label: "Template",
    icon: FileText,
    color: "text-cyan-600",
    bgColor: "bg-cyan-100 dark:bg-cyan-900/30",
  },
};

const ASSET_TYPE_OPTIONS = [
  { value: AssetType.BROLL, label: "B-Roll" },
  { value: AssetType.SCREENSHOT, label: "Screenshot" },
  { value: AssetType.GRAPHIC, label: "Graphic" },
  { value: AssetType.AUDIO, label: "Audio" },
  { value: AssetType.TEMPLATE, label: "Template" },
];

type TabValue = "all" | string;

const TYPE_TABS: { value: TabValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: AssetType.BROLL, label: "B-Roll" },
  { value: AssetType.SCREENSHOT, label: "Screenshots" },
  { value: AssetType.GRAPHIC, label: "Graphics" },
  { value: AssetType.AUDIO, label: "Audio" },
  { value: AssetType.TEMPLATE, label: "Templates" },
];

const OVERUSE_THRESHOLD = 5;
const HIGH_USAGE_THRESHOLD = 3;

// ── Main Page ──────────────────────────────────────────────

export default function AssetsPage() {
  const [activeTab, setActiveTab] = useState<TabValue>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<{
    id: string;
    name: string;
    type: string;
    tags: string[];
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const utils = trpc.useUtils();

  // Debounce search
  const handleSearch = useCallback(
    (value: string) => {
      setSearchQuery(value);
      const timer = setTimeout(() => {
        setDebouncedSearch(value);
      }, 300);
      return () => clearTimeout(timer);
    },
    []
  );

  const assetsQuery = trpc.assets.list.useQuery({
    type: activeTab === "all" ? undefined : activeTab,
    search: debouncedSearch || undefined,
  });

  const deleteAsset = trpc.assets.delete.useMutation({
    onSuccess: () => {
      utils.assets.list.invalidate();
      setConfirmDeleteId(null);
    },
  });

  const allAssets = assetsQuery.data ?? [];

  // High-usage assets for B-Roll alerts
  const highUsageAssets = useMemo(
    () =>
      allAssets.filter(
        (a) => (a.usageCount ?? 0) > HIGH_USAGE_THRESHOLD
      ),
    [allAssets]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Asset Manager</h1>
          <p className="text-muted-foreground">
            Organize B-roll, graphics, audio, and templates for your content
            production.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search assets..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-48 pl-9 sm:w-64"
            />
          </div>

          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                Upload Asset
              </Button>
            </DialogTrigger>
            <DialogContent>
              <UploadAssetForm
                onSuccess={() => {
                  setUploadDialogOpen(false);
                  utils.assets.list.invalidate();
                }}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Type Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-md border border-border p-0.5">
        {TYPE_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setActiveTab(tab.value)}
            className={cn(
              "whitespace-nowrap rounded px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === tab.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Loading state */}
      {assetsQuery.isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-4 w-1/3" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!assetsQuery.isLoading && allAssets.length === 0 && !debouncedSearch && (
        <EmptyState
          icon={FolderOpen}
          title="No assets yet"
          description="Start uploading B-roll, graphics, and templates to build your library."
          actionLabel="Upload Asset"
          onAction={() => setUploadDialogOpen(true)}
        />
      )}

      {/* No results for search */}
      {!assetsQuery.isLoading &&
        allAssets.length === 0 &&
        debouncedSearch && (
          <EmptyState
            icon={Search}
            title="No assets found"
            description={`No assets match "${debouncedSearch}". Try a different search term.`}
          />
        )}

      {/* Asset Grid */}
      {!assetsQuery.isLoading && allAssets.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {allAssets.map((asset) => {
            const typeCfg = ASSET_TYPE_CONFIG[asset.type];
            const TypeIcon = typeCfg?.icon ?? Package;
            const usageCount = asset.usageCount ?? 0;
            const isOverUsed = usageCount > OVERUSE_THRESHOLD;
            const tags = (asset.tags as string[]) ?? [];
            const isConfirmingDelete = confirmDeleteId === asset.id;

            return (
              <Card
                key={asset.id}
                className={cn(
                  "transition-shadow hover:shadow-md",
                  isOverUsed && "border-red-400 dark:border-red-600"
                )}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-sm font-semibold leading-tight">
                      {asset.name}
                    </CardTitle>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={() =>
                          setEditingAsset({
                            id: asset.id,
                            name: asset.name,
                            type: asset.type,
                            tags,
                          })
                        }
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      {isConfirmingDelete ? (
                        <div className="flex items-center gap-0.5">
                          <Button
                            variant="destructive"
                            size="icon"
                            className="h-7 w-7"
                            disabled={deleteAsset.isPending}
                            onClick={() =>
                              deleteAsset.mutate({ id: asset.id })
                            }
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => setConfirmDeleteId(asset.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Type Badge */}
                  <Badge
                    variant="secondary"
                    className={cn(
                      "w-fit gap-1 text-[11px]",
                      typeCfg?.bgColor,
                      typeCfg?.color
                    )}
                  >
                    <TypeIcon className="h-3 w-3" />
                    {typeCfg?.label ?? asset.type}
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-2 pb-3">
                  {/* Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {tags.map((tag) => (
                        <Badge
                          key={tag}
                          variant="outline"
                          className="text-[10px] px-1.5 py-0"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Usage Counter */}
                  <div
                    className={cn(
                      "flex items-center gap-1.5 text-xs",
                      isOverUsed
                        ? "font-medium text-red-600 dark:text-red-400"
                        : "text-muted-foreground"
                    )}
                  >
                    <Package className="h-3 w-3" />
                    <span>
                      Used {usageCount} time{usageCount !== 1 ? "s" : ""}
                    </span>
                  </div>

                  {/* Over-use Warning */}
                  {isOverUsed && (
                    <div className="flex items-start gap-1.5 rounded-md bg-red-50 p-2 text-xs text-red-700 dark:bg-red-950/30 dark:text-red-400">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                      <span>Consider filming new clips</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Asset Dialog */}
      {editingAsset && (
        <Dialog
          open={!!editingAsset}
          onOpenChange={(open) => {
            if (!open) setEditingAsset(null);
          }}
        >
          <DialogContent>
            <EditAssetForm
              asset={editingAsset}
              onSuccess={() => {
                setEditingAsset(null);
                utils.assets.list.invalidate();
              }}
              onCancel={() => setEditingAsset(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* B-Roll Alerts Section */}
      {!assetsQuery.isLoading && allAssets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Film className="h-5 w-5" />
              B-Roll Alerts
            </CardTitle>
            <CardDescription>
              Assets with high usage that may need fresh alternatives.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {highUsageAssets.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  Time to film new B-roll for:
                </p>
                <div className="flex flex-wrap gap-2">
                  {highUsageAssets.map((asset) => (
                    <Badge
                      key={asset.id}
                      variant="outline"
                      className="gap-1 border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {asset.name}{" "}
                      <span className="text-muted-foreground">
                        ({asset.usageCount ?? 0}x)
                      </span>
                    </Badge>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
                <Check className="h-4 w-4" />
                All your assets are fresh.
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Upload Asset Form ──────────────────────────────────────

function UploadAssetForm({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<string>(AssetType.BROLL);
  const [url, setUrl] = useState("");
  const [tagsInput, setTagsInput] = useState("");

  const uploadAsset = trpc.assets.upload.useMutation({
    onSuccess: () => {
      setName("");
      setType(AssetType.BROLL);
      setUrl("");
      setTagsInput("");
      onSuccess();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    uploadAsset.mutate({
      name: name.trim(),
      type,
      url: url.trim(),
      tags: tags.length > 0 ? tags : undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Upload Asset</DialogTitle>
        <DialogDescription>
          Add a new asset to your library. Actual file upload coming soon --
          for now, provide a hosted URL.
        </DialogDescription>
      </DialogHeader>

      <div className="mt-4 space-y-4">
        {/* Name */}
        <div className="space-y-2">
          <Label htmlFor="asset-name">Name</Label>
          <Input
            id="asset-name"
            placeholder="e.g. Office B-Roll Pack"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Type */}
        <div className="space-y-2">
          <Label htmlFor="asset-type">Type</Label>
          <Select
            id="asset-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {ASSET_TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
        </div>

        {/* URL */}
        <div className="space-y-2">
          <Label htmlFor="asset-url">URL</Label>
          <Input
            id="asset-url"
            placeholder="https://example.com/asset.mp4"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <Label htmlFor="asset-tags">Tags (comma-separated)</Label>
          <Input
            id="asset-tags"
            placeholder="e.g. office, wide-shot, cinematic"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>

        {/* Error */}
        {uploadAsset.isError && (
          <p className="text-sm text-destructive">
            {uploadAsset.error.message}
          </p>
        )}
      </div>

      <DialogFooter className="mt-6">
        <Button
          type="submit"
          disabled={uploadAsset.isPending || !name.trim() || !url.trim()}
        >
          {uploadAsset.isPending ? "Uploading..." : "Upload Asset"}
        </Button>
      </DialogFooter>
    </form>
  );
}

// ── Edit Asset Form ────────────────────────────────────────

function EditAssetForm({
  asset,
  onSuccess,
  onCancel,
}: {
  asset: { id: string; name: string; type: string; tags: string[] };
  onSuccess: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(asset.name);
  const [type, setType] = useState(asset.type);
  const [tagsInput, setTagsInput] = useState(asset.tags.join(", "));

  const updateAsset = trpc.assets.update.useMutation({
    onSuccess: () => {
      onSuccess();
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    updateAsset.mutate({
      id: asset.id,
      name: name.trim(),
      type,
      tags,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Edit Asset</DialogTitle>
        <DialogDescription>
          Update the details for this asset.
        </DialogDescription>
      </DialogHeader>

      <div className="mt-4 space-y-4">
        {/* Name */}
        <div className="space-y-2">
          <Label htmlFor="edit-asset-name">Name</Label>
          <Input
            id="edit-asset-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Type */}
        <div className="space-y-2">
          <Label htmlFor="edit-asset-type">Type</Label>
          <Select
            id="edit-asset-type"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {ASSET_TYPE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </Select>
        </div>

        {/* Tags */}
        <div className="space-y-2">
          <Label htmlFor="edit-asset-tags">Tags (comma-separated)</Label>
          <Input
            id="edit-asset-tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
          />
        </div>

        {/* Error */}
        {updateAsset.isError && (
          <p className="text-sm text-destructive">
            {updateAsset.error.message}
          </p>
        )}
      </div>

      <DialogFooter className="mt-6">
        <Button variant="outline" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={updateAsset.isPending || !name.trim()}>
          {updateAsset.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </DialogFooter>
    </form>
  );
}
