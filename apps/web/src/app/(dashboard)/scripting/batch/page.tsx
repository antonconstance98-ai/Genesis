"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  ExternalLink,
  Check,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { ContentMission, CtaType } from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  DialogTitle,
  DialogDescription,
  DialogFooter,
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

const AUTOSAVE_DELAY_MS = 1500;

// ── Types ──────────────────────────────────────────────────

interface ContentPieceRow {
  id: string;
  title: string | null;
  mission: string | null;
  status: string | null;
  [key: string]: unknown;
}

interface ScriptRow {
  id: string;
  contentPieceId: string | null;
  hook: string | null;
  hookType: string | null;
  problem: string | null;
  promise: string | null;
  credibility: string | null;
  deliveryPoints: unknown;
  cta: string | null;
  ctaType: string | null;
}

interface EnrichedScript extends ScriptRow {
  contentPiece?: ContentPieceRow | null;
}

interface DeliveryPointData {
  text: string;
  pacingNote?: string;
  sortOrder: number;
}

type SaveStatus = "saved" | "saving" | "unsaved";

// ── Main Page ──────────────────────────────────────────────

export default function BatchScriptingPage() {
  const [selectedScriptIds, setSelectedScriptIds] = useState<string[]>([]);
  const [selectorOpen, setSelectorOpen] = useState(false);

  const scriptsQuery = trpc.scripts.list.useQuery({});
  const contentPiecesQuery = trpc.contentPieces.list.useQuery({});

  const allScripts = scriptsQuery.data ?? [];
  const allPieces = contentPiecesQuery.data ?? [];

  // Build content piece lookup
  const pieceMap = useMemo(() => {
    const m: Record<string, ContentPieceRow> = {};
    for (const p of allPieces) {
      m[p.id] = p;
    }
    return m;
  }, [allPieces]);

  // Enrich scripts with content piece data
  const enrichedScripts: EnrichedScript[] = useMemo(() => {
    return allScripts.map((s) => ({
      ...s,
      contentPiece: s.contentPieceId
        ? pieceMap[s.contentPieceId] ?? null
        : null,
    }));
  }, [allScripts, pieceMap]);

  const selectedScripts = useMemo(
    () => enrichedScripts.filter((s) => selectedScriptIds.includes(s.id)),
    [enrichedScripts, selectedScriptIds]
  );

  // Mission balance
  const missionBalance = useMemo(() => {
    const counts: Record<string, number> = {
      [ContentMission.ATTRACT]: 0,
      [ContentMission.NURTURE]: 0,
      [ContentMission.POSITION]: 0,
      [ContentMission.CONVERT]: 0,
    };
    for (const script of selectedScripts) {
      const mission = script.contentPiece?.mission;
      if (mission && counts[mission] !== undefined) {
        counts[mission]++;
      }
    }
    return counts;
  }, [selectedScripts]);

  const isBalanced = useMemo(() => {
    const values = Object.values(missionBalance).filter((v) => v > 0);
    if (values.length <= 1) return true;
    const max = Math.max(...values);
    const min = Math.min(...values);
    return max - min <= 1;
  }, [missionBalance]);

  const handleToggleScript = (scriptId: string) => {
    setSelectedScriptIds((prev) =>
      prev.includes(scriptId)
        ? prev.filter((id) => id !== scriptId)
        : [...prev, scriptId]
    );
  };

  const handleRemoveScript = (scriptId: string) => {
    setSelectedScriptIds((prev) => prev.filter((id) => id !== scriptId));
  };

  const isLoading = scriptsQuery.isLoading || contentPiecesQuery.isLoading;

  return (
    <div className="flex h-full flex-col space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/scripting">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Batch Scripting
            </h1>
            <p className="text-sm text-muted-foreground">
              Write multiple scripts side by side.
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setSelectorOpen(true)}>
          <Plus className="mr-1 h-4 w-4" />
          Add Scripts
        </Button>
      </div>

      {/* Script Panels */}
      {isLoading ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="w-[400px] shrink-0">
              <Skeleton className="h-[600px] w-full rounded-lg" />
            </div>
          ))}
        </div>
      ) : selectedScripts.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No scripts selected"
          description="Add scripts to begin batch writing. Select 2-3 scripts to compare and write simultaneously."
          actionLabel="Add Scripts"
          onAction={() => setSelectorOpen(true)}
        />
      ) : (
        <ScrollArea className="flex-1">
          <div
            className="flex gap-4 pb-4"
            style={{ minWidth: `${selectedScripts.length * 420}px` }}
          >
            {selectedScripts.map((script) => (
              <BatchPanel
                key={script.id}
                script={script}
                onRemove={() => handleRemoveScript(script.id)}
              />
            ))}
          </div>
        </ScrollArea>
      )}

      {/* Bottom Bar: Mission Balance */}
      {selectedScripts.length > 0 && (
        <Card className="shrink-0">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium">Mission Balance</span>
              <div className="flex gap-2">
                {Object.entries(MISSION_CONFIG).map(([mission, cfg]) => (
                  <div key={mission} className="flex items-center gap-1.5">
                    <Badge
                      className={cn(
                        "text-[10px] px-1.5 py-0",
                        cfg.colorClass
                      )}
                    >
                      {cfg.label}
                    </Badge>
                    <span className="text-xs font-medium tabular-nums">
                      {missionBalance[mission] ?? 0}
                    </span>
                  </div>
                ))}
              </div>
              <Badge
                variant={isBalanced ? "secondary" : "destructive"}
                className="text-[10px]"
              >
                {isBalanced ? "Balanced" : "Unbalanced"}
              </Badge>
            </div>
            <div className="flex gap-2">
              {selectedScripts.map((script) => (
                <Button
                  key={script.id}
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  asChild
                >
                  <Link href={`/scripting/${script.id}`}>
                    <ExternalLink className="mr-1 h-3 w-3" />
                    {script.contentPiece?.title
                      ? script.contentPiece.title.length > 20
                        ? script.contentPiece.title.substring(0, 20) + "..."
                        : script.contentPiece.title
                      : "Untitled"}
                  </Link>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Script Selector Dialog */}
      <ScriptSelectorDialog
        open={selectorOpen}
        onOpenChange={setSelectorOpen}
        allScripts={enrichedScripts}
        selectedIds={selectedScriptIds}
        onToggle={handleToggleScript}
      />
    </div>
  );
}

// ── Batch Panel ────────────────────────────────────────────

interface BatchPanelProps {
  script: EnrichedScript;
  onRemove: () => void;
}

function BatchPanel({ script, onRemove }: BatchPanelProps) {
  const updateScript = trpc.scripts.update.useMutation();
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hook, setHook] = useState(script.hook ?? "");
  const [problem, setProblem] = useState(script.problem ?? "");
  const [promise, setPromise] = useState(script.promise ?? "");
  const [credibility, setCredibility] = useState(script.credibility ?? "");
  const [cta, setCta] = useState(script.cta ?? "");
  const [ctaType, setCtaType] = useState(script.ctaType ?? CtaType.DIRECT);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");

  const title = script.contentPiece?.title || "Untitled Script";
  const mission = script.contentPiece?.mission;
  const missionCfg = mission ? MISSION_CONFIG[mission] : null;

  const parsedDeliveryPoints: DeliveryPointData[] = useMemo(() => {
    if (Array.isArray(script.deliveryPoints)) {
      return script.deliveryPoints as DeliveryPointData[];
    }
    return [];
  }, [script.deliveryPoints]);

  const doSave = useCallback(async () => {
    setSaveStatus("saving");
    try {
      await updateScript.mutateAsync({
        id: script.id,
        data: {
          hook,
          problem,
          promise,
          credibility,
          cta,
          ctaType: ctaType as CtaType,
        },
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("unsaved");
    }
  }, [script.id, hook, problem, promise, credibility, cta, ctaType, updateScript]);

  const scheduleAutoSave = useCallback(() => {
    setSaveStatus("unsaved");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      doSave();
    }, AUTOSAVE_DELAY_MS);
  }, [doSave]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  // Auto-save on changes
  const isInitialRender = useRef(true);
  useEffect(() => {
    if (isInitialRender.current) {
      isInitialRender.current = false;
      return;
    }
    scheduleAutoSave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hook, problem, promise, credibility, cta, ctaType]);

  return (
    <Card className="w-[400px] shrink-0 flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate text-sm">{title}</CardTitle>
            <div className="mt-1 flex items-center gap-2">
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
              <span
                className={cn(
                  "text-[10px]",
                  saveStatus === "saved" && "text-emerald-600",
                  saveStatus === "saving" && "text-amber-500",
                  saveStatus === "unsaved" && "text-muted-foreground"
                )}
              >
                {saveStatus === "saved" && "Saved"}
                {saveStatus === "saving" && "Saving..."}
                {saveStatus === "unsaved" && "Unsaved"}
              </span>
            </div>
          </div>
          <button
            onClick={onRemove}
            className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </CardHeader>
      <CardContent className="flex-1 space-y-3 overflow-y-auto">
        {/* Hook */}
        <div className="space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
            Hook
          </Label>
          <Textarea
            placeholder="Hook..."
            value={hook}
            onChange={(e) => setHook(e.target.value)}
            className="min-h-[60px] text-sm"
          />
        </div>

        {/* Problem */}
        <div className="space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
            Problem
          </Label>
          <Textarea
            placeholder="Problem..."
            value={problem}
            onChange={(e) => setProblem(e.target.value)}
            className="min-h-[50px] text-sm"
          />
        </div>

        {/* Promise */}
        <div className="space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
            Promise
          </Label>
          <Textarea
            placeholder="Promise..."
            value={promise}
            onChange={(e) => setPromise(e.target.value)}
            className="min-h-[50px] text-sm"
          />
        </div>

        {/* Credibility */}
        <div className="space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
            Credibility
          </Label>
          <Textarea
            placeholder="Credibility..."
            value={credibility}
            onChange={(e) => setCredibility(e.target.value)}
            className="min-h-[50px] text-sm"
          />
        </div>

        {/* Delivery (read-only summary in batch mode) */}
        {parsedDeliveryPoints.length > 0 && (
          <div className="space-y-1">
            <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
              Delivery ({parsedDeliveryPoints.length} points)
            </Label>
            <div className="space-y-1">
              {parsedDeliveryPoints.map((dp, i) => (
                <p
                  key={i}
                  className="text-xs text-muted-foreground truncate"
                >
                  {i + 1}. {dp.text || "(empty)"}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="space-y-1">
          <Label className="text-[10px] font-semibold uppercase text-muted-foreground">
            CTA
          </Label>
          <Textarea
            placeholder="Call to action..."
            value={cta}
            onChange={(e) => setCta(e.target.value)}
            className="min-h-[50px] text-sm"
          />
          <div className="flex gap-1">
            {[CtaType.DIRECT, CtaType.SUBLIMINAL].map((ct) => (
              <button
                key={ct}
                onClick={() => setCtaType(ct)}
                className={cn(
                  "rounded border px-2 py-0.5 text-[10px] font-medium transition-colors",
                  ctaType === ct
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                {ct === CtaType.DIRECT ? "Direct" : "Subliminal"}
              </button>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Script Selector Dialog ─────────────────────────────────

interface ScriptSelectorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  allScripts: EnrichedScript[];
  selectedIds: string[];
  onToggle: (scriptId: string) => void;
}

function ScriptSelectorDialog({
  open,
  onOpenChange,
  allScripts,
  selectedIds,
  onToggle,
}: ScriptSelectorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle>Select Scripts</DialogTitle>
          <DialogDescription>
            Choose scripts to include in your batch writing session.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[400px] pr-2">
          <div className="space-y-2">
            {allScripts.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No scripts available. Create scripts first from the Scripting
                Studio.
              </p>
            ) : (
              allScripts.map((script) => {
                const isSelected = selectedIds.includes(script.id);
                const scriptTitle =
                  script.contentPiece?.title || "Untitled Script";
                const mission = script.contentPiece?.mission;
                const missionCfg = mission
                  ? MISSION_CONFIG[mission]
                  : null;

                return (
                  <div
                    key={script.id}
                    onClick={() => onToggle(script.id)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-all",
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/30"
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors",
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
                        {scriptTitle}
                      </p>
                    </div>
                    {missionCfg && (
                      <Badge
                        className={cn(
                          "shrink-0 text-[10px] px-1.5 py-0",
                          missionCfg.colorClass
                        )}
                      >
                        {missionCfg.label}
                      </Badge>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <div className="flex w-full items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {selectedIds.length} selected
            </span>
            <Button onClick={() => onOpenChange(false)}>Done</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
