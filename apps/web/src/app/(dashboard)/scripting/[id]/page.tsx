"use client";

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Check,
  Loader2,
  Camera,
  StickyNote,
  Hash,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  ContentMission,
  ContentStatus,
  HookType,
  CtaType,
  Platform,
} from "@genesis/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { AIScriptPanel } from "@/components/modules/ai-script-panel";
import { SectionRegenerate } from "@/components/modules/section-regenerate";

// ── Constants ──────────────────────────────────────────────

const HOOK_TYPES: { value: HookType; label: string }[] = [
  { value: HookType.QUESTION, label: "Question" },
  { value: HookType.BOLD_CLAIM, label: "Bold Claim" },
  { value: HookType.STORY, label: "Story" },
  { value: HookType.CURIOSITY_GAP, label: "Curiosity Gap" },
  { value: HookType.CONTRADICTION, label: "Contradiction" },
  { value: HookType.STATISTIC, label: "Statistic" },
  { value: HookType.EMPATHY, label: "Empathy" },
];

const CTA_TYPES: { value: CtaType; label: string }[] = [
  { value: CtaType.DIRECT, label: "Direct" },
  { value: CtaType.SUBLIMINAL, label: "Subliminal" },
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

const STATUS_LABELS: Record<string, string> = {
  [ContentStatus.IDEA]: "Idea",
  [ContentStatus.SCRIPTED]: "Scripted",
  [ContentStatus.FILMED]: "Filmed",
  [ContentStatus.EDITED]: "Edited",
  [ContentStatus.SCHEDULED]: "Scheduled",
  [ContentStatus.POSTED]: "Posted",
};

const PLATFORM_CAPTION_LIMITS: Record<string, number> = {
  [Platform.INSTAGRAM]: 2200,
  [Platform.TIKTOK]: 4000,
  [Platform.YOUTUBE]: 5000,
};

const AUTOSAVE_DELAY_MS = 1500;

// ── Types ──────────────────────────────────────────────────

interface DeliveryPoint {
  text: string;
  pacingNote?: string;
  sortOrder: number;
}

interface ShotItem {
  description: string;
  completed: boolean;
  sortOrder: number;
}

type SaveStatus = "saved" | "saving" | "unsaved";

// ── Main Page ──────────────────────────────────────────────

export default function ScriptEditorPage() {
  const params = useParams();
  const scriptId = params.id as string;

  const scriptQuery = trpc.scripts.get.useQuery({ id: scriptId });
  const pillarsQuery = trpc.pillars.list.useQuery();
  const creatorVisionQuery = trpc.creatorVision.get.useQuery();
  const updateScript = trpc.scripts.update.useMutation();
  const updateContentPiece = trpc.contentPieces.update.useMutation();
  const utils = trpc.useUtils();

  const pillars = pillarsQuery.data ?? [];
  const pillarMap = useMemo(() => {
    const m: Record<string, { name: string; color: string | null }> = {};
    for (const p of pillars) {
      m[p.id] = { name: p.name, color: p.color };
    }
    return m;
  }, [pillars]);

  const creatorVisionRaw = creatorVisionQuery.data ?? null;
  const creatorVision = creatorVisionRaw
    ? {
        ...creatorVisionRaw,
        avatar: creatorVisionRaw.avatar as string | null,
        uniqueness: creatorVisionRaw.uniqueness as string | null,
      }
    : null;

  // ── Local state ────────────────────────────────────────

  const [title, setTitle] = useState("");
  const [hook, setHook] = useState("");
  const [hookType, setHookType] = useState<string>(HookType.QUESTION);
  const [problem, setProblem] = useState("");
  const [promise, setPromise] = useState("");
  const [credibility, setCredibility] = useState("");
  const [deliveryPoints, setDeliveryPoints] = useState<DeliveryPoint[]>([]);
  const [cta, setCta] = useState("");
  const [ctaType, setCtaType] = useState<string>(CtaType.DIRECT);
  const [caption, setCaption] = useState("");
  const [shotList, setShotList] = useState<ShotItem[]>([]);
  const [notes, setNotes] = useState("");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [initialized, setInitialized] = useState(false);

  // Collapsible sections
  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    hook: true,
    problem: true,
    promise: true,
    credibility: true,
    delivery: true,
    cta: true,
  });

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize from server data
  useEffect(() => {
    if (scriptQuery.data && !initialized) {
      const s = scriptQuery.data;
      setTitle(s.contentPiece?.title ?? "");
      setHook(s.hook ?? "");
      setHookType(s.hookType ?? HookType.QUESTION);
      setProblem(s.problem ?? "");
      setPromise(s.promise ?? "");
      setCredibility(s.credibility ?? "");
      setDeliveryPoints(
        Array.isArray(s.deliveryPoints)
          ? (s.deliveryPoints as DeliveryPoint[])
          : []
      );
      setCta(s.cta ?? "");
      setCtaType(s.ctaType ?? CtaType.DIRECT);
      setCaption(s.caption ?? "");
      setShotList(
        Array.isArray(s.shotList) ? (s.shotList as ShotItem[]) : []
      );
      setNotes(s.notes ?? "");
      setInitialized(true);
    }
  }, [scriptQuery.data, initialized]);

  // ── Auto-save logic ────────────────────────────────────

  const doSave = useCallback(async () => {
    if (!scriptQuery.data) return;
    setSaveStatus("saving");
    try {
      await updateScript.mutateAsync({
        id: scriptId,
        data: {
          hook,
          hookType: hookType as HookType,
          problem,
          promise,
          credibility,
          deliveryPoints: deliveryPoints.map((dp, i) => ({
            text: dp.text,
            pacingNote: dp.pacingNote,
            sortOrder: i,
          })),
          cta,
          ctaType: ctaType as CtaType,
          caption,
          shotList: shotList.map((s, i) => ({
            description: s.description,
            completed: s.completed,
            sortOrder: i,
          })),
          notes,
        },
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("unsaved");
    }
  }, [
    scriptId,
    scriptQuery.data,
    hook,
    hookType,
    problem,
    promise,
    credibility,
    deliveryPoints,
    cta,
    ctaType,
    caption,
    shotList,
    notes,
    updateScript,
  ]);

  const scheduleAutoSave = useCallback(() => {
    if (!initialized) return;
    setSaveStatus("unsaved");
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      doSave();
    }, AUTOSAVE_DELAY_MS);
  }, [initialized, doSave]);

  // Clear timer on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  // Trigger auto-save on content changes
  useEffect(() => {
    if (initialized) {
      scheduleAutoSave();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hook,
    hookType,
    problem,
    promise,
    credibility,
    deliveryPoints,
    cta,
    ctaType,
    caption,
    shotList,
    notes,
  ]);

  // ── Section toggle ─────────────────────────────────────

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // ── Delivery points helpers ────────────────────────────

  const addDeliveryPoint = () => {
    setDeliveryPoints((prev) => [
      ...prev,
      {
        text: "",
        pacingNote: "",
        sortOrder: prev.length,
      },
    ]);
  };

  const updateDeliveryPoint = (
    index: number,
    field: "text" | "pacingNote",
    value: string
  ) => {
    setDeliveryPoints((prev) =>
      prev.map((dp, i) => (i === index ? { ...dp, [field]: value } : dp))
    );
  };

  const removeDeliveryPoint = (index: number) => {
    setDeliveryPoints((prev) => prev.filter((_, i) => i !== index));
  };

  const moveDeliveryPoint = (index: number, direction: "up" | "down") => {
    setDeliveryPoints((prev) => {
      const arr = [...prev];
      const newIndex = direction === "up" ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= arr.length) return arr;
      [arr[index], arr[newIndex]] = [arr[newIndex], arr[index]];
      return arr;
    });
  };

  // ── Shot list helpers ──────────────────────────────────

  const addShot = () => {
    setShotList((prev) => [
      ...prev,
      {
        description: "",
        completed: false,
        sortOrder: prev.length,
      },
    ]);
  };

  const updateShot = (
    index: number,
    field: "description" | "completed",
    value: string | boolean
  ) => {
    setShotList((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: value } : s))
    );
  };

  const removeShot = (index: number) => {
    setShotList((prev) => prev.filter((_, i) => i !== index));
  };

  const moveShotItem = (index: number, direction: "up" | "down") => {
    setShotList((prev) => {
      const arr = [...prev];
      const newIndex = direction === "up" ? index - 1 : index + 1;
      if (newIndex < 0 || newIndex >= arr.length) return arr;
      [arr[index], arr[newIndex]] = [arr[newIndex], arr[index]];
      return arr;
    });
  };

  // ── Title save ─────────────────────────────────────────

  const handleTitleBlur = async () => {
    const script = scriptQuery.data;
    if (!script?.contentPieceId || !title.trim()) return;
    try {
      await updateContentPiece.mutateAsync({
        id: script.contentPieceId,
        data: { title: title.trim() },
      });
      utils.scripts.get.invalidate({ id: scriptId });
    } catch {
      // Silently fail - title change is non-critical
    }
  };

  // ── Status update ──────────────────────────────────────

  const handleStatusChange = async (newStatus: string) => {
    const script = scriptQuery.data;
    if (!script?.contentPieceId) return;
    try {
      await updateContentPiece.mutateAsync({
        id: script.contentPieceId,
        data: { status: newStatus as ContentStatus },
      });
      utils.scripts.get.invalidate({ id: scriptId });
    } catch {
      // Silently fail
    }
  };

  // ── Word count ─────────────────────────────────────────

  const wordCount = useMemo(() => {
    const countWords = (text: string) =>
      text.trim() ? text.trim().split(/\s+/).length : 0;

    const hookWords = countWords(hook);
    const problemWords = countWords(problem);
    const promiseWords = countWords(promise);
    const credibilityWords = countWords(credibility);
    const deliveryWords = deliveryPoints.reduce(
      (sum, dp) => sum + countWords(dp.text) + countWords(dp.pacingNote ?? ""),
      0
    );
    const ctaWords = countWords(cta);
    const total =
      hookWords +
      problemWords +
      promiseWords +
      credibilityWords +
      deliveryWords +
      ctaWords;

    return {
      hook: hookWords,
      problem: problemWords,
      promise: promiseWords,
      credibility: credibilityWords,
      delivery: deliveryWords,
      cta: ctaWords,
      total,
    };
  }, [hook, problem, promise, credibility, deliveryPoints, cta]);

  // ── AI Apply Handlers ──────────────────────────────────

  const handleApplyScript = (generated: {
    hook: string;
    hookType?: string;
    problem: string;
    promise: string;
    credibility: string;
    deliveryPoints?: { text: string; pacingNote?: string; sortOrder: number }[];
    cta: string;
    ctaType?: string;
    caption?: string;
  }) => {
    setHook(generated.hook);
    if (generated.hookType) setHookType(generated.hookType);
    setProblem(generated.problem);
    setPromise(generated.promise);
    setCredibility(generated.credibility);
    if (generated.deliveryPoints) {
      setDeliveryPoints(generated.deliveryPoints);
    }
    setCta(generated.cta);
    if (generated.ctaType) setCtaType(generated.ctaType);
    if (generated.caption) setCaption(generated.caption);
  };

  const handleApplyHook = (hookText: string, newHookType: string) => {
    setHook(hookText);
    setHookType(newHookType);
  };

  const handleApplyCaption = (captionText: string) => {
    setCaption(captionText);
  };

  // ── Regeneration context builder ───────────────────────

  const getRegenerateContext = useCallback(
    (excludeSection: string) => {
      const otherSections: Record<string, string> = {};
      if (excludeSection !== "hook" && hook) otherSections.hook = hook;
      if (excludeSection !== "problem" && problem)
        otherSections.problem = problem;
      if (excludeSection !== "promise" && promise)
        otherSections.promise = promise;
      if (excludeSection !== "credibility" && credibility)
        otherSections.credibility = credibility;
      if (excludeSection !== "delivery" && deliveryPoints.length > 0)
        otherSections.delivery = deliveryPoints
          .map((dp) => dp.text)
          .join("\n");
      if (excludeSection !== "cta" && cta) otherSections.cta = cta;

      return {
        topic: title || undefined,
        mission:
          scriptQuery.data?.contentPiece?.mission ?? undefined,
        creatorVision: creatorVision
          ? {
              coreMessage: creatorVision.coreMessage,
              avatar: (creatorVision.avatar as string | null) ?? undefined,
              uniqueness: (creatorVision.uniqueness as string | null) ?? undefined,
              brandVoice: creatorVision.brandVoice,
            }
          : undefined,
        otherSections,
      };
    },
    [
      title,
      hook,
      problem,
      promise,
      credibility,
      deliveryPoints,
      cta,
      scriptQuery.data,
      creatorVision,
    ]
  );

  // ── Loading / Error states ─────────────────────────────

  if (scriptQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-48 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (scriptQuery.error) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <p className="text-sm text-destructive">
          {scriptQuery.error.message || "Failed to load script."}
        </p>
        <Button variant="outline" size="sm" className="mt-4" asChild>
          <Link href="/scripting">Back to scripts</Link>
        </Button>
      </div>
    );
  }

  const script = scriptQuery.data;
  if (!script) return null;

  const contentPiece = script.contentPiece;
  const missionCfg = contentPiece?.mission
    ? MISSION_CONFIG[contentPiece.mission]
    : null;
  const pillar = contentPiece?.pillarId
    ? pillarMap[contentPiece.pillarId]
    : null;
  const platform = contentPiece?.platform;
  const captionLimit = platform
    ? PLATFORM_CAPTION_LIMITS[platform]
    : undefined;

  // Build content piece data for AI panel
  const contentPieceForAI = contentPiece
    ? {
        id: contentPiece.id,
        title: contentPiece.title,
        mission: contentPiece.mission,
        platform: contentPiece.platform,
        pillarId: contentPiece.pillarId,
        pillar: contentPiece.pillarId
          ? pillarMap[contentPiece.pillarId]
          : null,
      }
    : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="icon" className="shrink-0" asChild>
            <Link href="/scripting">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleBlur}
            placeholder="Script title..."
            className="h-auto border-0 bg-transparent p-0 text-xl font-bold shadow-none focus-visible:ring-0 placeholder:text-muted-foreground/50"
          />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {contentPiece?.status && (
            <Badge variant="outline" className="text-xs">
              {STATUS_LABELS[contentPiece.status] ?? contentPiece.status}
            </Badge>
          )}
          <span
            className={cn(
              "text-xs",
              saveStatus === "saved" && "text-emerald-600",
              saveStatus === "saving" && "text-amber-500",
              saveStatus === "unsaved" && "text-muted-foreground"
            )}
          >
            {saveStatus === "saved" && (
              <span className="flex items-center gap-1">
                <Check className="h-3 w-3" /> Saved
              </span>
            )}
            {saveStatus === "saving" && (
              <span className="flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Saving...
              </span>
            )}
            {saveStatus === "unsaved" && "Unsaved changes"}
          </span>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        {/* Editor Column */}
        <div className="space-y-4">
          {/* 1. Hook Section */}
          <CollapsibleSection
            title="Hook"
            sectionKey="hook"
            expanded={expandedSections.hook}
            onToggle={toggleSection}
            badge={`${wordCount.hook} words`}
            regenerateButton={
              <SectionRegenerate
                section="hook"
                currentContent={hook}
                context={getRegenerateContext("hook")}
                onAccept={(content) => setHook(content)}
              />
            }
          >
            <div className="space-y-3">
              <Textarea
                placeholder="Write your hook here... What will grab attention in the first 3 seconds?"
                value={hook}
                onChange={(e) => setHook(e.target.value)}
                className="min-h-[100px]"
              />
              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">
                  Hook Type
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {HOOK_TYPES.map((ht) => (
                    <button
                      key={ht.value}
                      onClick={() => setHookType(ht.value)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
                        hookType === ht.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                      )}
                    >
                      {ht.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[10px] text-muted-foreground text-right">
                {hook.length} characters / {wordCount.hook} words
              </p>
            </div>
          </CollapsibleSection>

          {/* 2. Problem Section */}
          <CollapsibleSection
            title="Problem"
            sectionKey="problem"
            expanded={expandedSections.problem}
            onToggle={toggleSection}
            badge={`${wordCount.problem} words`}
            regenerateButton={
              <SectionRegenerate
                section="problem"
                currentContent={problem}
                context={getRegenerateContext("problem")}
                onAccept={(content) => setProblem(content)}
              />
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                What problem does your audience face?
              </p>
              <Textarea
                placeholder="Describe the pain point or challenge your audience relates to..."
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </CollapsibleSection>

          {/* 3. Promise Section */}
          <CollapsibleSection
            title="Promise"
            sectionKey="promise"
            expanded={expandedSections.promise}
            onToggle={toggleSection}
            badge={`${wordCount.promise} words`}
            regenerateButton={
              <SectionRegenerate
                section="promise"
                currentContent={promise}
                context={getRegenerateContext("promise")}
                onAccept={(content) => setPromise(content)}
              />
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                What will they gain from watching?
              </p>
              <Textarea
                placeholder="What transformation or value will the viewer get?"
                value={promise}
                onChange={(e) => setPromise(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </CollapsibleSection>

          {/* 4. Credibility Section */}
          <CollapsibleSection
            title="Credibility"
            sectionKey="credibility"
            expanded={expandedSections.credibility}
            onToggle={toggleSection}
            badge={`${wordCount.credibility} words`}
            regenerateButton={
              <SectionRegenerate
                section="credibility"
                currentContent={credibility}
                context={getRegenerateContext("credibility")}
                onAccept={(content) => setCredibility(content)}
              />
            }
          >
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">
                Why should they trust you on this?
              </p>
              <Textarea
                placeholder="Share your experience, results, or proof that builds trust..."
                value={credibility}
                onChange={(e) => setCredibility(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </CollapsibleSection>

          {/* 5. Delivery Points Section */}
          <CollapsibleSection
            title="Delivery Points"
            sectionKey="delivery"
            expanded={expandedSections.delivery}
            onToggle={toggleSection}
            badge={`${deliveryPoints.length} points`}
            regenerateButton={
              <SectionRegenerate
                section="delivery"
                currentContent={deliveryPoints
                  .map((dp) => dp.text)
                  .join("\n")}
                context={getRegenerateContext("delivery")}
                onAccept={(content) => {
                  const lines = content
                    .split("\n")
                    .filter((l) => l.trim());
                  setDeliveryPoints(
                    lines.map((text, i) => ({
                      text: text.replace(/^\d+\.\s*/, "").trim(),
                      sortOrder: i,
                    }))
                  );
                }}
              />
            }
          >
            <div className="space-y-3">
              {deliveryPoints.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  No delivery points yet. Add the key points you want to cover.
                </p>
              )}
              {deliveryPoints.map((dp, index) => (
                <div
                  key={index}
                  className="group flex gap-2 rounded-lg border border-border p-3"
                >
                  <div className="flex shrink-0 flex-col items-center gap-1 pt-2">
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {index + 1}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <button
                        onClick={() => moveDeliveryPoint(index, "up")}
                        disabled={index === 0}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                      >
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => moveDeliveryPoint(index, "down")}
                        disabled={index === deliveryPoints.length - 1}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 space-y-2">
                    <Textarea
                      placeholder="What point do you want to make?"
                      value={dp.text}
                      onChange={(e) =>
                        updateDeliveryPoint(index, "text", e.target.value)
                      }
                      className="min-h-[60px]"
                    />
                    <Input
                      placeholder="Pacing note (optional) — e.g., 'slow down here', 'show B-roll'"
                      value={dp.pacingNote ?? ""}
                      onChange={(e) =>
                        updateDeliveryPoint(
                          index,
                          "pacingNote",
                          e.target.value
                        )
                      }
                      className="text-xs"
                    />
                  </div>
                  <button
                    onClick={() => removeDeliveryPoint(index)}
                    className="shrink-0 rounded p-1 text-muted-foreground opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={addDeliveryPoint}
                className="w-full"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Add Point
              </Button>
            </div>
          </CollapsibleSection>

          {/* 6. CTA Section */}
          <CollapsibleSection
            title="Call to Action"
            sectionKey="cta"
            expanded={expandedSections.cta}
            onToggle={toggleSection}
            badge={`${wordCount.cta} words`}
            regenerateButton={
              <SectionRegenerate
                section="cta"
                currentContent={cta}
                context={getRegenerateContext("cta")}
                onAccept={(content) => setCta(content)}
              />
            }
          >
            <div className="space-y-3">
              <Textarea
                placeholder="What action should the viewer take?"
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                className="min-h-[80px]"
              />
              <div>
                <Label className="text-xs text-muted-foreground mb-2 block">
                  CTA Type
                </Label>
                <div className="flex gap-1.5">
                  {CTA_TYPES.map((ct) => (
                    <button
                      key={ct.value}
                      onClick={() => setCtaType(ct.value)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                        ctaType === ct.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground"
                      )}
                    >
                      {ct.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </CollapsibleSection>

          <Separator />

          {/* Caption Section */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Hash className="h-4 w-4 text-muted-foreground" />
                  Caption
                </CardTitle>
                {platform && (
                  <Badge variant="outline" className="text-[10px]">
                    {platform.charAt(0).toUpperCase() + platform.slice(1)}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <Textarea
                  placeholder="Write your post caption here..."
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="min-h-[100px]"
                />
                <div className="flex items-center justify-between">
                  <p className="text-[10px] text-muted-foreground">
                    {caption.length} characters
                    {captionLimit && (
                      <span
                        className={cn(
                          caption.length > captionLimit && "text-destructive"
                        )}
                      >
                        {" "}
                        / {captionLimit} limit
                      </span>
                    )}
                  </p>
                  {captionLimit && caption.length > captionLimit && (
                    <span className="text-[10px] text-destructive font-medium">
                      Over limit by {caption.length - captionLimit}
                    </span>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Shot List Section */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Camera className="h-4 w-4 text-muted-foreground" />
                  Shot List
                </CardTitle>
                <Badge variant="secondary" className="text-[10px]">
                  {shotList.filter((s) => s.completed).length}/{shotList.length}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {shotList.length === 0 && (
                  <p className="py-4 text-center text-xs text-muted-foreground">
                    No shots planned yet. Add the shots you need to film.
                  </p>
                )}
                {shotList.map((shot, index) => (
                  <div key={index} className="group flex items-start gap-2">
                    <div className="flex shrink-0 flex-col items-center gap-0.5 pt-2.5">
                      <button
                        onClick={() => moveShotItem(index, "up")}
                        disabled={index === 0}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                      >
                        <ChevronUp className="h-2.5 w-2.5" />
                      </button>
                      <button
                        onClick={() => moveShotItem(index, "down")}
                        disabled={index === shotList.length - 1}
                        className="rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-30"
                      >
                        <ChevronDown className="h-2.5 w-2.5" />
                      </button>
                    </div>
                    <input
                      type="checkbox"
                      checked={shot.completed}
                      onChange={(e) =>
                        updateShot(index, "completed", e.target.checked)
                      }
                      className="mt-3 h-4 w-4 shrink-0 rounded border-border"
                    />
                    <Input
                      placeholder="Shot description..."
                      value={shot.description}
                      onChange={(e) =>
                        updateShot(index, "description", e.target.value)
                      }
                      className={cn(
                        "flex-1 text-sm",
                        shot.completed && "line-through text-muted-foreground"
                      )}
                    />
                    <button
                      onClick={() => removeShot(index)}
                      className="shrink-0 rounded p-1 pt-2.5 text-muted-foreground opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={addShot}
                  className="w-full"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  Add Shot
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Creator Notes */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <StickyNote className="h-4 w-4 text-muted-foreground" />
                Creator Notes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Personal notes, reminders, or ideas for this script..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[100px]"
              />
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Content Piece Info */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Content Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {contentPiece ? (
                <>
                  <div>
                    <Label className="text-[10px] text-muted-foreground">
                      Title
                    </Label>
                    <p className="text-sm font-medium truncate">
                      {contentPiece.title}
                    </p>
                  </div>

                  {missionCfg && (
                    <div>
                      <Label className="text-[10px] text-muted-foreground">
                        Mission
                      </Label>
                      <div className="mt-0.5">
                        <Badge
                          className={cn(
                            "text-[10px] px-1.5 py-0",
                            missionCfg.colorClass
                          )}
                        >
                          {missionCfg.label}
                        </Badge>
                      </div>
                    </div>
                  )}

                  {pillar && (
                    <div>
                      <Label className="text-[10px] text-muted-foreground">
                        Pillar
                      </Label>
                      <div className="mt-0.5">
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
                      </div>
                    </div>
                  )}

                  <Separator />

                  {/* Quick Status Update */}
                  <div>
                    <Label className="text-[10px] text-muted-foreground mb-1 block">
                      Status
                    </Label>
                    <Select
                      value={contentPiece.status ?? ""}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="h-8 text-xs"
                      disabled={updateContentPiece.isPending}
                    >
                      {Object.entries(ContentStatus).map(([key, val]) => (
                        <option key={val} value={val}>
                          {STATUS_LABELS[val] ?? key}
                        </option>
                      ))}
                    </Select>
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No content piece linked.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Word Count Summary */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Word Count</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1.5">
                <WordCountRow label="Hook" count={wordCount.hook} />
                <WordCountRow label="Problem" count={wordCount.problem} />
                <WordCountRow label="Promise" count={wordCount.promise} />
                <WordCountRow
                  label="Credibility"
                  count={wordCount.credibility}
                />
                <WordCountRow label="Delivery" count={wordCount.delivery} />
                <WordCountRow label="CTA" count={wordCount.cta} />
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Total</span>
                  <span className="text-xs font-semibold">
                    {wordCount.total}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI Script Generation Panel */}
          <AIScriptPanel
            scriptData={{
              hook,
              hookType,
              problem,
              promise,
              credibility,
              deliveryPoints,
              cta,
              ctaType,
              caption,
            }}
            contentPiece={contentPieceForAI}
            creatorVision={creatorVision}
            onApplyScript={handleApplyScript}
            onApplyHook={handleApplyHook}
            onApplyCaption={handleApplyCaption}
          />
        </div>
      </div>
    </div>
  );
}

// ── Collapsible Section ────────────────────────────────────

interface CollapsibleSectionProps {
  title: string;
  sectionKey: string;
  expanded: boolean;
  onToggle: (key: string) => void;
  badge?: string;
  regenerateButton?: React.ReactNode;
  children: React.ReactNode;
}

function CollapsibleSection({
  title,
  sectionKey,
  expanded,
  onToggle,
  badge,
  regenerateButton,
  children,
}: CollapsibleSectionProps) {
  return (
    <Card className="group">
      <CardHeader
        className="cursor-pointer pb-3 select-none"
        onClick={() => onToggle(sectionKey)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">{title}</CardTitle>
          <div className="flex items-center gap-2">
            {regenerateButton && (
              <div
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ")
                    e.stopPropagation();
                }}
              >
                {regenerateButton}
              </div>
            )}
            {badge && (
              <span className="text-[10px] text-muted-foreground">
                {badge}
              </span>
            )}
            {expanded ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>
      </CardHeader>
      {expanded && <CardContent>{children}</CardContent>}
    </Card>
  );
}

// ── Word Count Row ─────────────────────────────────────────

function WordCountRow({ label, count }: { label: string; count: number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xs tabular-nums">{count}</span>
    </div>
  );
}
