"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  FilePlus,
  ArrowRight,
  Check,
  Loader2,
} from "lucide-react";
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
  CardDescription,
} from "@/components/ui/card";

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

type StartingPoint = "scratch" | "content-piece" | null;

// ── Main Page ──────────────────────────────────────────────

export default function NewScriptPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const contentPieceIdParam = searchParams.get("contentPieceId");

  const [step, setStep] = useState<1 | 2>(contentPieceIdParam ? 2 : 1);
  const [startingPoint, setStartingPoint] = useState<StartingPoint>(
    contentPieceIdParam ? "content-piece" : null
  );
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(
    contentPieceIdParam
  );

  // Step 2 fields (from scratch only)
  const [title, setTitle] = useState("");
  const [pillarId, setPillarId] = useState<string>("");
  const [mission, setMission] = useState<string>(ContentMission.ATTRACT);

  const pillarsQuery = trpc.pillars.list.useQuery();
  const contentPiecesQuery = trpc.contentPieces.list.useQuery({
    status: ContentStatus.IDEA,
  });

  const pillars = pillarsQuery.data ?? [];
  const contentPieces = contentPiecesQuery.data ?? [];

  const createContentPiece = trpc.contentPieces.create.useMutation();
  const createScript = trpc.scripts.create.useMutation();

  const isPending = createContentPiece.isPending || createScript.isPending;
  const error =
    createContentPiece.error?.message || createScript.error?.message;

  // If contentPieceId param is set and piece exists, auto-advance
  useEffect(() => {
    if (contentPieceIdParam && contentPieces.length > 0) {
      const exists = contentPieces.some((p) => p.id === contentPieceIdParam);
      if (exists) {
        setSelectedPieceId(contentPieceIdParam);
        setStartingPoint("content-piece");
      }
    }
  }, [contentPieceIdParam, contentPieces]);

  const handleSelectStartingPoint = (point: StartingPoint) => {
    setStartingPoint(point);
    if (point === "scratch") {
      setStep(2);
    }
  };

  const handleSelectContentPiece = (pieceId: string) => {
    setSelectedPieceId(pieceId);
  };

  const handleCreateFromContentPiece = async () => {
    if (!selectedPieceId) return;
    try {
      const script = await createScript.mutateAsync({
        contentPieceId: selectedPieceId,
      });
      router.push(`/scripting/${script.id}`);
    } catch {
      // Error shown via mutation state
    }
  };

  const handleCreateFromScratch = async () => {
    if (!title.trim()) return;
    try {
      const piece = await createContentPiece.mutateAsync({
        title: title.trim(),
        mission: mission as ContentMission,
        pillarId: pillarId || undefined,
        status: ContentStatus.IDEA,
      });

      const script = await createScript.mutateAsync({
        contentPieceId: piece.id,
      });
      router.push(`/scripting/${script.id}`);
    } catch {
      // Error shown via mutation state
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/scripting">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">New Script</h1>
          <p className="text-sm text-muted-foreground">
            {step === 1
              ? "Choose how to start your script"
              : startingPoint === "scratch"
                ? "Set up your new content piece"
                : "Select a content piece to script"}
          </p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium",
            step === 1
              ? "bg-primary text-primary-foreground"
              : "bg-primary/20 text-primary"
          )}
        >
          {step > 1 ? <Check className="h-3.5 w-3.5" /> : "1"}
        </div>
        <div className="h-px flex-1 bg-border" />
        <div
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium",
            step === 2
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-muted-foreground"
          )}
        >
          2
        </div>
      </div>

      {/* Step 1: Choose Starting Point */}
      {step === 1 && !contentPieceIdParam && startingPoint === null && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Start from scratch */}
            <Card
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => handleSelectStartingPoint("scratch")}
            >
              <CardHeader className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <FilePlus className="h-6 w-6 text-muted-foreground" />
                </div>
                <CardTitle className="text-base">Start from scratch</CardTitle>
                <CardDescription>
                  Create a new content piece and script it from the ground up.
                </CardDescription>
              </CardHeader>
            </Card>

            {/* From content piece */}
            <Card
              className="cursor-pointer transition-shadow hover:shadow-md"
              onClick={() => handleSelectStartingPoint("content-piece")}
            >
              <CardHeader className="text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <FileText className="h-6 w-6 text-muted-foreground" />
                </div>
                <CardTitle className="text-base">
                  From content piece
                </CardTitle>
                <CardDescription>
                  Pick an existing idea from your content pipeline.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      )}

      {/* Step 1b: Select Content Piece */}
      {step === 1 && startingPoint === "content-piece" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Select a content piece</h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStartingPoint(null);
                setSelectedPieceId(null);
              }}
            >
              Back
            </Button>
          </div>

          {contentPiecesQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : contentPieces.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No content pieces with &quot;Idea&quot; status found. Create one
                from the Strategy Engine or start from scratch.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setStartingPoint("scratch");
                  setStep(2);
                }}
              >
                Start from scratch instead
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {contentPieces.map((piece) => {
                  const missionCfg = piece.mission
                    ? MISSION_CONFIG[piece.mission]
                    : null;
                  const isSelected = selectedPieceId === piece.id;

                  return (
                    <Card
                      key={piece.id}
                      className={cn(
                        "cursor-pointer transition-all",
                        isSelected
                          ? "ring-2 ring-primary shadow-md"
                          : "hover:shadow-sm"
                      )}
                      onClick={() => handleSelectContentPiece(piece.id)}
                    >
                      <CardContent className="flex items-center gap-3 p-4">
                        <div
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                            isSelected
                              ? "border-primary bg-primary"
                              : "border-muted-foreground/30"
                          )}
                        >
                          {isSelected && (
                            <Check className="h-3 w-3 text-primary-foreground" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {piece.title}
                          </p>
                          {piece.topic && (
                            <p className="truncate text-xs text-muted-foreground">
                              {piece.topic}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1.5">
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
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {error && <p className="text-sm text-destructive">{error}</p>}

              <div className="flex justify-end">
                <Button
                  onClick={handleCreateFromContentPiece}
                  disabled={!selectedPieceId || isPending}
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      Create Script
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Step 2: Set Context (from scratch) */}
      {step === 2 && startingPoint === "scratch" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Set up your script</h2>
            {!contentPieceIdParam && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStep(1);
                  setStartingPoint(null);
                }}
              >
                Back
              </Button>
            )}
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ns-title">Title</Label>
              <Input
                id="ns-title"
                placeholder="What is this content about?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ns-pillar">Pillar</Label>
                <Select
                  id="ns-pillar"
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
                <Label htmlFor="ns-mission">Mission</Label>
                <Select
                  id="ns-mission"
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

            <div className="flex justify-end">
              <Button
                onClick={handleCreateFromScratch}
                disabled={!title.trim() || isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    Create Script
                    <ArrowRight className="ml-1 h-4 w-4" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Auto-selected content piece (from URL param) */}
      {step === 2 && startingPoint === "content-piece" && contentPieceIdParam && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Confirm content piece</h2>

          {contentPiecesQuery.isLoading ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : (
            (() => {
              const piece = contentPieces.find(
                (p) => p.id === contentPieceIdParam
              );
              if (!piece) {
                return (
                  <div className="rounded-lg border border-dashed border-border p-8 text-center">
                    <p className="text-sm text-muted-foreground">
                      Content piece not found or is no longer in &quot;Idea&quot;
                      status.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-4"
                      onClick={() => {
                        setStartingPoint("scratch");
                      }}
                    >
                      Start from scratch instead
                    </Button>
                  </div>
                );
              }

              const missionCfg = piece.mission
                ? MISSION_CONFIG[piece.mission]
                : null;

              return (
                <>
                  <Card className="ring-2 ring-primary">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary">
                        <Check className="h-3 w-3 text-primary-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {piece.title}
                        </p>
                        {piece.topic && (
                          <p className="truncate text-xs text-muted-foreground">
                            {piece.topic}
                          </p>
                        )}
                      </div>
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
                    </CardContent>
                  </Card>

                  {error && (
                    <p className="text-sm text-destructive">{error}</p>
                  )}

                  <div className="flex justify-end">
                    <Button
                      onClick={handleCreateFromContentPiece}
                      disabled={isPending}
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          Create Script
                          <ArrowRight className="ml-1 h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
