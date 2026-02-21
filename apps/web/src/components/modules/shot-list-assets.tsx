"use client";

import { useState, useEffect } from "react";
import {
  Film,
  Check,
  AlertTriangle,
  Link2,
  Search,
  Package,
  Loader2,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";

// ── Types ──────────────────────────────────────────────────

interface ShotDescription {
  id?: string;
  description: string;
  notes?: string;
}

interface MatchedAsset {
  id: string;
  name: string;
  type: string;
  usageCount: number | null;
}

interface ShotListAssetsProps {
  shotList: ShotDescription[];
  onAssetSelect?: (shotIndex: number, assetId: string) => void;
}

// ── Component ──────────────────────────────────────────────

export function ShotListAssets({
  shotList,
  onAssetSelect,
}: ShotListAssetsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Film className="h-5 w-5" />
          Shot List Assets
        </CardTitle>
        <CardDescription>
          Cross-references your shot list with your Asset Manager to find
          available clips and identify filming needs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {shotList.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No shots in your shot list yet. Add shots to see matching assets.
          </p>
        ) : (
          <div className="space-y-3">
            {shotList.map((shot, index) => (
              <ShotAssetRow
                key={shot.id ?? index}
                shot={shot}
                index={index}
                onAssetSelect={onAssetSelect}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Individual Shot Row ────────────────────────────────────

function ShotAssetRow({
  shot,
  index,
  onAssetSelect,
}: {
  shot: ShotDescription;
  index: number;
  onAssetSelect?: (shotIndex: number, assetId: string) => void;
}) {
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

  // Extract keywords from the shot description for searching
  const searchKeywords = extractKeywords(shot.description);

  const searchQuery = trpc.assets.search.useQuery(
    {
      query: searchKeywords,
      limit: 5,
    },
    {
      enabled: searchKeywords.length > 0,
    }
  );

  const matchingAssets = (searchQuery.data ?? []) as MatchedAsset[];
  const isLoading = searchQuery.isLoading;
  const hasMatches = matchingAssets.length > 0;

  const handleSelectAsset = (assetId: string) => {
    setSelectedAssetId(assetId);
    onAssetSelect?.(index, assetId);
  };

  return (
    <div
      className={cn(
        "rounded-lg border border-border p-3 space-y-2 transition-colors",
        !hasMatches && !isLoading && "border-amber-300 dark:border-amber-700"
      )}
    >
      {/* Shot Description */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="shrink-0 text-[10px] px-1.5 py-0"
            >
              Shot {index + 1}
            </Badge>
            <p className="text-sm font-medium leading-tight">
              {shot.description}
            </p>
          </div>
          {shot.notes && (
            <p className="mt-1 ml-14 text-xs text-muted-foreground">
              {shot.notes}
            </p>
          )}
        </div>

        {/* Status Badge */}
        {isLoading ? (
          <Badge
            variant="secondary"
            className="shrink-0 gap-1 text-[11px]"
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            Searching
          </Badge>
        ) : hasMatches ? (
          <Badge
            variant="secondary"
            className="shrink-0 gap-1 text-[11px] bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
          >
            <Package className="h-3 w-3" />
            {matchingAssets.length} clip{matchingAssets.length !== 1 ? "s" : ""}{" "}
            available
          </Badge>
        ) : (
          <Badge
            variant="secondary"
            className="shrink-0 gap-1 text-[11px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
          >
            <AlertTriangle className="h-3 w-3" />
            No clips -- add to filming list
          </Badge>
        )}
      </div>

      {/* Matching Assets */}
      {hasMatches && (
        <div className="ml-14 space-y-1">
          {matchingAssets.map((asset) => (
            <button
              key={asset.id}
              onClick={() => handleSelectAsset(asset.id)}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted",
                selectedAssetId === asset.id &&
                  "bg-primary/10 ring-1 ring-primary/30"
              )}
            >
              <div className="flex items-center gap-2">
                {selectedAssetId === asset.id ? (
                  <Check className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="truncate">{asset.name}</span>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                Used {asset.usageCount ?? 0}x
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Helpers ────────────────────────────────────────────────

/**
 * Extract meaningful keywords from a shot description for asset search.
 * Removes common stop words and returns a search query string.
 */
function extractKeywords(description: string): string {
  const stopWords = new Set([
    "a",
    "an",
    "the",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "could",
    "should",
    "may",
    "might",
    "shall",
    "can",
    "need",
    "dare",
    "to",
    "of",
    "in",
    "for",
    "on",
    "with",
    "at",
    "by",
    "from",
    "as",
    "into",
    "through",
    "during",
    "before",
    "after",
    "above",
    "below",
    "between",
    "and",
    "but",
    "or",
    "nor",
    "not",
    "so",
    "yet",
    "both",
    "either",
    "neither",
    "each",
    "every",
    "all",
    "any",
    "few",
    "more",
    "most",
    "other",
    "some",
    "such",
    "no",
    "only",
    "own",
    "same",
    "than",
    "too",
    "very",
    "just",
    "because",
    "if",
    "when",
    "where",
    "how",
    "what",
    "which",
    "who",
    "whom",
    "this",
    "that",
    "these",
    "those",
    "i",
    "me",
    "my",
    "we",
    "our",
    "you",
    "your",
    "he",
    "him",
    "his",
    "she",
    "her",
    "it",
    "its",
    "they",
    "them",
    "their",
    "show",
    "showing",
    "shot",
    "clip",
    "footage",
    "video",
    "cut",
  ]);

  const words = description
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stopWords.has(w));

  // Take up to 4 most meaningful keywords
  return words.slice(0, 4).join(" ");
}
