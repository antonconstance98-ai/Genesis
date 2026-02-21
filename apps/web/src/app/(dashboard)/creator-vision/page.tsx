"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  Pencil,
  Save,
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CalendarCheck,
  Compass,
  MessageSquare,
  Users,
  Fingerprint,
  DollarSign,
  Layers,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

// ── Types ────────────────────────────────────────────────────

type MonetizationStage =
  | "pre_monetization"
  | "early_monetization"
  | "growing"
  | "established";

interface Avatar {
  demographics: string;
  psychographics: string;
  painPoints: string;
  aspirations: string;
}

interface Uniqueness {
  pain: string;
  passion: string;
  experience: string;
  skills: string;
  intersection: string;
}

interface Pillar {
  id: string;
  name: string;
  description: string | null;
  keywords: string[] | null;
  color: string | null;
  sortOrder: number | null;
}

// ── Constants ────────────────────────────────────────────────

const MONETIZATION_STAGES: {
  value: MonetizationStage;
  label: string;
  description: string;
}[] = [
  {
    value: "pre_monetization",
    label: "Pre-Monetization",
    description: "Building audience and finding your voice",
  },
  {
    value: "early_monetization",
    label: "Early Monetization",
    description: "First revenue streams and sponsorships",
  },
  {
    value: "growing",
    label: "Growing",
    description: "Scaling revenue and diversifying income",
  },
  {
    value: "established",
    label: "Established",
    description: "Sustainable business with multiple revenue streams",
  },
];

const DEFAULT_AVATAR: Avatar = {
  demographics: "",
  psychographics: "",
  painPoints: "",
  aspirations: "",
};

const DEFAULT_UNIQUENESS: Uniqueness = {
  pain: "",
  passion: "",
  experience: "",
  skills: "",
  intersection: "",
};

const PILLAR_COLORS = [
  "#3b82f6",
  "#ef4444",
  "#22c55e",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
];

// ── Main Page ────────────────────────────────────────────────

export default function CreatorVisionPage() {
  const utils = trpc.useUtils();

  const visionQuery = trpc.creatorVision.get.useQuery();
  const pillarsQuery = trpc.pillars.list.useQuery();

  const updateVision = trpc.creatorVision.update.useMutation({
    onSuccess: () => {
      utils.creatorVision.get.invalidate();
    },
  });

  const vision = visionQuery.data;
  const pillars = pillarsQuery.data ?? [];

  // ── Loading State ───────────────────────────────────────────

  if (visionQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-36" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-64" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-4 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-48" />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-32 w-full rounded-lg" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Error State ─────────────────────────────────────────────

  if (visionQuery.isError) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Creator Vision</h1>
        </div>
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-6 text-center">
          <p className="text-sm text-destructive">
            Failed to load your Creator Vision: {visionQuery.error.message}
          </p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => visionQuery.refetch()}
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  // ── Helpers for saving ──────────────────────────────────────

  const currentVision = {
    coreMessage: vision?.coreMessage ?? "",
    avatar: (vision?.avatar as Avatar | null) ?? DEFAULT_AVATAR,
    uniqueness: (vision?.uniqueness as Uniqueness | null) ?? DEFAULT_UNIQUENESS,
    monetizationStage:
      (vision?.monetizationStage as MonetizationStage | null) ??
      "pre_monetization",
    brandVoice: vision?.brandVoice ?? "",
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Creator Vision</h1>
          <p className="text-muted-foreground">
            Define who you are, who you serve, and what makes you unique.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/creator-vision/review">
            <CalendarCheck className="mr-2 h-4 w-4" />
            Monthly Review
          </Link>
        </Button>
      </div>

      {/* 4 Branch Cards */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <CoreMessageCard
          coreMessage={currentVision.coreMessage}
          brandVoice={currentVision.brandVoice}
          currentVision={currentVision}
          updateVision={updateVision}
        />
        <AvatarCard
          avatar={currentVision.avatar}
          currentVision={currentVision}
          updateVision={updateVision}
        />
        <UniquenessCard
          uniqueness={currentVision.uniqueness}
          currentVision={currentVision}
          updateVision={updateVision}
        />
        <MonetizationCard
          stage={currentVision.monetizationStage}
          currentVision={currentVision}
          updateVision={updateVision}
        />
      </div>

      {/* Pillar Ecosystem */}
      <PillarEcosystem
        pillars={pillars}
        hasVision={!!vision}
        pillarsQuery={pillarsQuery}
      />
    </div>
  );
}

// ── Branch 1: Core Message ───────────────────────────────────

interface VisionState {
  coreMessage: string;
  avatar: Avatar;
  uniqueness: Uniqueness;
  monetizationStage: MonetizationStage;
  brandVoice: string;
}

interface CoreMessageCardProps {
  coreMessage: string;
  brandVoice: string;
  currentVision: VisionState;
  updateVision: ReturnType<typeof trpc.creatorVision.update.useMutation>;
}

function CoreMessageCard({
  coreMessage,
  brandVoice,
  currentVision,
  updateVision,
}: CoreMessageCardProps) {
  const [editing, setEditing] = useState(false);
  const [editMessage, setEditMessage] = useState(coreMessage);
  const [editVoice, setEditVoice] = useState(brandVoice);

  const handleSave = () => {
    updateVision.mutate(
      {
        ...currentVision,
        coreMessage: editMessage,
        brandVoice: editVoice || undefined,
      },
      {
        onSuccess: () => setEditing(false),
      }
    );
  };

  const handleCancel = () => {
    setEditMessage(coreMessage);
    setEditVoice(brandVoice);
    setEditing(false);
  };

  const handleStartEdit = () => {
    setEditMessage(coreMessage);
    setEditVoice(brandVoice);
    setEditing(true);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">The What</CardTitle>
          </div>
          {!editing ? (
            <Button variant="ghost" size="sm" onClick={handleStartEdit}>
              <Pencil className="mr-1 h-3 w-3" />
              Edit
            </Button>
          ) : (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={updateVision.isPending}
              >
                <X className="mr-1 h-3 w-3" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={updateVision.isPending}
              >
                <Save className="mr-1 h-3 w-3" />
                {updateVision.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </div>
        <CardDescription>
          Your core message -- the single idea that drives all your content.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {editing ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="core-message">Core Message</Label>
              <Textarea
                id="core-message"
                placeholder="What is the one message you want every piece of content to reinforce?"
                value={editMessage}
                onChange={(e) => setEditMessage(e.target.value)}
                className="min-h-[100px]"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="brand-voice">Brand Voice (optional)</Label>
              <Textarea
                id="brand-voice"
                placeholder="Describe your tone, personality, and communication style..."
                value={editVoice}
                onChange={(e) => setEditVoice(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
          </>
        ) : (
          <>
            {coreMessage ? (
              <blockquote className="border-l-4 border-primary pl-4 text-lg italic">
                {coreMessage}
              </blockquote>
            ) : (
              <p className="text-sm text-muted-foreground">
                No core message set yet. Click Edit to define your message.
              </p>
            )}
            {brandVoice && (
              <div className="mt-4 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Brand Voice
                </p>
                <p className="text-sm">{brandVoice}</p>
              </div>
            )}
          </>
        )}
        {updateVision.isError && (
          <p className="text-sm text-destructive">
            {updateVision.error.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Branch 2: Avatar ─────────────────────────────────────────

interface AvatarCardProps {
  avatar: Avatar;
  currentVision: VisionState;
  updateVision: ReturnType<typeof trpc.creatorVision.update.useMutation>;
}

const AVATAR_FIELDS: {
  key: keyof Avatar;
  label: string;
  placeholder: string;
}[] = [
  {
    key: "demographics",
    label: "Demographics",
    placeholder: "Age, location, occupation, income level...",
  },
  {
    key: "psychographics",
    label: "Psychographics",
    placeholder: "Values, interests, lifestyle, attitudes...",
  },
  {
    key: "painPoints",
    label: "Pain Points",
    placeholder: "What problems do they struggle with?",
  },
  {
    key: "aspirations",
    label: "Aspirations",
    placeholder: "What do they want to achieve or become?",
  },
];

function AvatarCard({ avatar, currentVision, updateVision }: AvatarCardProps) {
  const [editing, setEditing] = useState(false);
  const [editAvatar, setEditAvatar] = useState<Avatar>(avatar);

  const handleSave = () => {
    updateVision.mutate(
      { ...currentVision, avatar: editAvatar },
      { onSuccess: () => setEditing(false) }
    );
  };

  const handleCancel = () => {
    setEditAvatar(avatar);
    setEditing(false);
  };

  const handleStartEdit = () => {
    setEditAvatar(avatar);
    setEditing(true);
  };

  const handleFieldChange = (key: keyof Avatar, value: string) => {
    setEditAvatar((prev) => ({ ...prev, [key]: value }));
  };

  const hasContent = Object.values(avatar).some((v) => v.trim().length > 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">The Who</CardTitle>
          </div>
          {!editing ? (
            <Button variant="ghost" size="sm" onClick={handleStartEdit}>
              <Pencil className="mr-1 h-3 w-3" />
              Edit
            </Button>
          ) : (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={updateVision.isPending}
              >
                <X className="mr-1 h-3 w-3" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={updateVision.isPending}
              >
                <Save className="mr-1 h-3 w-3" />
                {updateVision.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </div>
        <CardDescription>
          Your ideal viewer -- the person you create every piece of content for.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {editing ? (
          AVATAR_FIELDS.map((field) => (
            <div key={field.key} className="space-y-1">
              <Label htmlFor={`avatar-${field.key}`}>{field.label}</Label>
              <Textarea
                id={`avatar-${field.key}`}
                placeholder={field.placeholder}
                value={editAvatar[field.key]}
                onChange={(e) => handleFieldChange(field.key, e.target.value)}
                className="min-h-[70px]"
              />
            </div>
          ))
        ) : hasContent ? (
          AVATAR_FIELDS.map((field) => {
            if (!avatar[field.key]) return null;
            return (
              <div key={field.key} className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {field.label}
                </p>
                <p className="text-sm">{avatar[field.key]}</p>
              </div>
            );
          })
        ) : (
          <p className="text-sm text-muted-foreground">
            No avatar defined yet. Click Edit to describe your ideal viewer.
          </p>
        )}
        {updateVision.isError && (
          <p className="text-sm text-destructive">
            {updateVision.error.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Branch 3: Uniqueness Profile ─────────────────────────────

interface UniquenessCardProps {
  uniqueness: Uniqueness;
  currentVision: VisionState;
  updateVision: ReturnType<typeof trpc.creatorVision.update.useMutation>;
}

const UNIQUENESS_FIELDS: {
  key: keyof Uniqueness;
  label: string;
  question: string;
  isIntersection?: boolean;
}[] = [
  {
    key: "pain",
    label: "Pain",
    question: "What pain have you experienced?",
  },
  {
    key: "passion",
    label: "Passion",
    question: "What lights you up?",
  },
  {
    key: "experience",
    label: "Experience",
    question: "What have you done?",
  },
  {
    key: "skills",
    label: "Skills",
    question: "What can you do?",
  },
  {
    key: "intersection",
    label: "Intersection",
    question: "Where do these overlap?",
    isIntersection: true,
  },
];

function UniquenessCard({
  uniqueness,
  currentVision,
  updateVision,
}: UniquenessCardProps) {
  const [editing, setEditing] = useState(false);
  const [editUniqueness, setEditUniqueness] =
    useState<Uniqueness>(uniqueness);

  const handleSave = () => {
    updateVision.mutate(
      { ...currentVision, uniqueness: editUniqueness },
      { onSuccess: () => setEditing(false) }
    );
  };

  const handleCancel = () => {
    setEditUniqueness(uniqueness);
    setEditing(false);
  };

  const handleStartEdit = () => {
    setEditUniqueness(uniqueness);
    setEditing(true);
  };

  const handleFieldChange = (key: keyof Uniqueness, value: string) => {
    setEditUniqueness((prev) => ({ ...prev, [key]: value }));
  };

  const hasContent = Object.values(uniqueness).some(
    (v) => v.trim().length > 0
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Fingerprint className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Uniqueness Profile</CardTitle>
          </div>
          {!editing ? (
            <Button variant="ghost" size="sm" onClick={handleStartEdit}>
              <Pencil className="mr-1 h-3 w-3" />
              Edit
            </Button>
          ) : (
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleCancel}
                disabled={updateVision.isPending}
              >
                <X className="mr-1 h-3 w-3" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={updateVision.isPending}
              >
                <Save className="mr-1 h-3 w-3" />
                {updateVision.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </div>
        <CardDescription>
          What makes you different from every other creator in your space.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {editing
          ? UNIQUENESS_FIELDS.map((field) => (
              <div
                key={field.key}
                className={cn(
                  "space-y-1",
                  field.isIntersection &&
                    "rounded-lg border-2 border-primary/30 bg-primary/5 p-3"
                )}
              >
                <Label htmlFor={`uniqueness-${field.key}`}>
                  {field.label}:{" "}
                  <span className="font-normal text-muted-foreground">
                    {field.question}
                  </span>
                </Label>
                <Textarea
                  id={`uniqueness-${field.key}`}
                  placeholder={`${field.question}`}
                  value={editUniqueness[field.key]}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="min-h-[60px]"
                />
              </div>
            ))
          : hasContent
            ? UNIQUENESS_FIELDS.map((field) => {
                if (!uniqueness[field.key]) return null;
                return (
                  <div
                    key={field.key}
                    className={cn(
                      "space-y-1",
                      field.isIntersection &&
                        "rounded-lg border-2 border-primary/30 bg-primary/5 p-3"
                    )}
                  >
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {field.label}
                      {field.isIntersection && (
                        <span className="ml-1 normal-case text-primary">
                          -- Your Differentiator
                        </span>
                      )}
                    </p>
                    <p className="text-sm">{uniqueness[field.key]}</p>
                  </div>
                );
              })
            : (
              <p className="text-sm text-muted-foreground">
                No uniqueness profile defined yet. Click Edit to discover what
                makes you stand out.
              </p>
            )}
        {updateVision.isError && (
          <p className="text-sm text-destructive">
            {updateVision.error.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Branch 4: Monetization Stage ─────────────────────────────

interface MonetizationCardProps {
  stage: MonetizationStage;
  currentVision: VisionState;
  updateVision: ReturnType<typeof trpc.creatorVision.update.useMutation>;
}

function MonetizationCard({
  stage,
  currentVision,
  updateVision,
}: MonetizationCardProps) {
  const currentIndex = MONETIZATION_STAGES.findIndex(
    (s) => s.value === stage
  );

  const handleStageChange = (newStage: string) => {
    updateVision.mutate({
      ...currentVision,
      monetizationStage: newStage as MonetizationStage,
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <DollarSign className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Monetization Stage</CardTitle>
        </div>
        <CardDescription>
          Where you are in your monetization journey -- this shapes your content
          strategy.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Stage Progression Indicator */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            {MONETIZATION_STAGES.map((s, index) => (
              <div
                key={s.value}
                className="flex flex-1 flex-col items-center text-center"
              >
                <div
                  className={cn(
                    "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                    index <= currentIndex
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground/30 bg-background text-muted-foreground"
                  )}
                >
                  {index + 1}
                </div>
                <p
                  className={cn(
                    "mt-1 text-[10px] font-medium leading-tight sm:text-xs",
                    index <= currentIndex
                      ? "text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {s.label}
                </p>
              </div>
            ))}
          </div>
          {/* Progress bar behind the dots */}
          <div className="relative mx-4 -mt-[52px] mb-6 h-0.5 bg-muted-foreground/20 sm:-mt-[56px]">
            <div
              className="absolute inset-y-0 left-0 bg-primary transition-all"
              style={{
                width:
                  currentIndex === 0
                    ? "0%"
                    : `${(currentIndex / (MONETIZATION_STAGES.length - 1)) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Current Stage Info */}
        <div className="rounded-lg bg-muted/50 p-3">
          <p className="text-sm font-medium">
            {MONETIZATION_STAGES[currentIndex]?.label}
          </p>
          <p className="text-xs text-muted-foreground">
            {MONETIZATION_STAGES[currentIndex]?.description}
          </p>
        </div>

        {/* Stage Selector */}
        <div className="space-y-2">
          <Label htmlFor="monetization-stage">Change Stage</Label>
          <Select
            id="monetization-stage"
            value={stage}
            onChange={(e) => handleStageChange(e.target.value)}
            disabled={updateVision.isPending}
          >
            {MONETIZATION_STAGES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>

        {updateVision.isError && (
          <p className="text-sm text-destructive">
            {updateVision.error.message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

// ── Pillar Ecosystem ─────────────────────────────────────────

interface PillarEcosystemProps {
  pillars: Pillar[];
  hasVision: boolean;
  pillarsQuery: ReturnType<typeof trpc.pillars.list.useQuery>;
}

function PillarEcosystem({
  pillars,
  hasVision,
  pillarsQuery,
}: PillarEcosystemProps) {
  const utils = trpc.useUtils();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingPillarId, setEditingPillarId] = useState<string | null>(null);

  const createPillar = trpc.pillars.create.useMutation({
    onSuccess: () => {
      utils.pillars.list.invalidate();
      setAddDialogOpen(false);
    },
  });

  const updatePillar = trpc.pillars.update.useMutation({
    onSuccess: () => {
      utils.pillars.list.invalidate();
      setEditingPillarId(null);
    },
  });

  const deletePillar = trpc.pillars.delete.useMutation({
    onSuccess: () => {
      utils.pillars.list.invalidate();
    },
  });

  const reorderPillars = trpc.pillars.reorder.useMutation({
    onSuccess: () => {
      utils.pillars.list.invalidate();
    },
  });

  const handleMoveUp = useCallback(
    (index: number) => {
      if (index === 0) return;
      const reordered = pillars.map((p, i) => ({
        id: p.id,
        sortOrder:
          i === index ? index - 1 : i === index - 1 ? index : i,
      }));
      reorderPillars.mutate(reordered);
    },
    [pillars, reorderPillars]
  );

  const handleMoveDown = useCallback(
    (index: number) => {
      if (index === pillars.length - 1) return;
      const reordered = pillars.map((p, i) => ({
        id: p.id,
        sortOrder:
          i === index ? index + 1 : i === index + 1 ? index : i,
      }));
      reorderPillars.mutate(reordered);
    },
    [pillars, reorderPillars]
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            <div>
              <CardTitle className="text-lg">Pillar Ecosystem</CardTitle>
              <CardDescription>
                Your content pillars -- the topic areas that define your channel.
              </CardDescription>
            </div>
          </div>
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                disabled={!hasVision}
                onClick={() => setAddDialogOpen(true)}
              >
                <Plus className="mr-1 h-4 w-4" />
                Add Pillar
              </Button>
            </DialogTrigger>
            <DialogContent>
              <PillarForm
                onSubmit={(data) => {
                  createPillar.mutate({
                    ...data,
                    sortOrder: pillars.length,
                  });
                }}
                isPending={createPillar.isPending}
                error={createPillar.error?.message}
                onCancel={() => setAddDialogOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
        {!hasVision && (
          <p className="text-sm text-amber-600">
            Create your Creator Vision above before adding pillars.
          </p>
        )}
      </CardHeader>
      <CardContent>
        {pillarsQuery.isLoading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full rounded-lg" />
            ))}
          </div>
        )}

        {pillarsQuery.isError && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            Failed to load pillars: {pillarsQuery.error.message}
          </div>
        )}

        {!pillarsQuery.isLoading && pillars.length === 0 && (
          <EmptyState
            icon={Compass}
            title="No content pillars yet"
            description="Content pillars are the 3-5 topic areas that define your channel. They help you stay focused and consistent."
            actionLabel={hasVision ? "Add Your First Pillar" : undefined}
            onAction={hasVision ? () => setAddDialogOpen(true) : undefined}
          />
        )}

        {pillars.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pillars.map((pillar, index) => (
              <PillarCard
                key={pillar.id}
                pillar={pillar}
                index={index}
                totalPillars={pillars.length}
                isEditing={editingPillarId === pillar.id}
                onStartEdit={() => {
                  setEditingPillarId(pillar.id);
                }}
                onCancelEdit={() => setEditingPillarId(null)}
                onSaveEdit={(data) => {
                  updatePillar.mutate({ id: pillar.id, data });
                }}
                onDelete={() => {
                  deletePillar.mutate({ id: pillar.id });
                }}
                onMoveUp={() => handleMoveUp(index)}
                onMoveDown={() => handleMoveDown(index)}
                isSaving={updatePillar.isPending}
                isDeleting={deletePillar.isPending}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Pillar Card ──────────────────────────────────────────────

interface PillarCardProps {
  pillar: Pillar;
  index: number;
  totalPillars: number;
  isEditing: boolean;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (data: {
    name?: string;
    description?: string;
    keywords?: string[];
    color?: string;
  }) => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isSaving: boolean;
  isDeleting: boolean;
}

function PillarCard({
  pillar,
  index,
  totalPillars,
  isEditing,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  isSaving,
  isDeleting,
}: PillarCardProps) {
  const [editName, setEditName] = useState(pillar.name);
  const [editDescription, setEditDescription] = useState(
    pillar.description ?? ""
  );
  const [editKeywords, setEditKeywords] = useState(
    (pillar.keywords ?? []).join(", ")
  );
  const [editColor, setEditColor] = useState(pillar.color ?? "#3b82f6");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleStartEdit = () => {
    setEditName(pillar.name);
    setEditDescription(pillar.description ?? "");
    setEditKeywords((pillar.keywords ?? []).join(", "));
    setEditColor(pillar.color ?? "#3b82f6");
    onStartEdit();
  };

  const handleSave = () => {
    onSaveEdit({
      name: editName,
      description: editDescription || undefined,
      keywords: editKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      color: editColor,
    });
  };

  if (isEditing) {
    return (
      <div className="space-y-3 rounded-lg border-2 border-primary/30 p-4">
        <div className="space-y-2">
          <Label htmlFor={`pillar-name-${pillar.id}`}>Name</Label>
          <Input
            id={`pillar-name-${pillar.id}`}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`pillar-desc-${pillar.id}`}>Description</Label>
          <Textarea
            id={`pillar-desc-${pillar.id}`}
            value={editDescription}
            onChange={(e) => setEditDescription(e.target.value)}
            className="min-h-[60px]"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`pillar-kw-${pillar.id}`}>
            Keywords (comma-separated)
          </Label>
          <Input
            id={`pillar-kw-${pillar.id}`}
            value={editKeywords}
            onChange={(e) => setEditKeywords(e.target.value)}
            placeholder="keyword1, keyword2, keyword3"
          />
        </div>
        <div className="space-y-2">
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2">
            {PILLAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={cn(
                  "h-6 w-6 rounded-full border-2 transition-transform",
                  editColor === c
                    ? "scale-125 border-foreground"
                    : "border-transparent hover:scale-110"
                )}
                style={{ backgroundColor: c }}
                onClick={() => setEditColor(c)}
              />
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onCancelEdit}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="group relative rounded-lg border p-4 transition-shadow hover:shadow-md">
      {/* Color indicator */}
      <div
        className="absolute left-0 top-0 h-full w-1 rounded-l-lg"
        style={{ backgroundColor: pillar.color ?? "#3b82f6" }}
      />

      <div className="pl-3">
        <div className="flex items-start justify-between">
          <h3 className="font-semibold">{pillar.name}</h3>
          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onMoveUp}
              disabled={index === 0}
            >
              <ArrowUp className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onMoveDown}
              disabled={index === totalPillars - 1}
            >
              <ArrowDown className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={handleStartEdit}
            >
              <Pencil className="h-3 w-3" />
            </Button>
            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="destructive"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={onDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "..." : "Confirm"}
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

        {pillar.description && (
          <p className="mt-1 text-sm text-muted-foreground">
            {pillar.description}
          </p>
        )}

        {pillar.keywords && pillar.keywords.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {pillar.keywords.map((keyword) => (
              <Badge key={keyword} variant="secondary" className="text-xs">
                {keyword}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Pillar Form (for Add Dialog) ─────────────────────────────

interface PillarFormProps {
  onSubmit: (data: {
    name: string;
    description?: string;
    keywords: string[];
    color: string;
    sortOrder: number;
  }) => void;
  isPending: boolean;
  error?: string;
  onCancel: () => void;
}

function PillarForm({ onSubmit, isPending, error, onCancel }: PillarFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [keywords, setKeywords] = useState("");
  const [color, setColor] = useState("#3b82f6");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      keywords: keywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      color,
      sortOrder: 0,
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <DialogHeader>
        <DialogTitle>Add Content Pillar</DialogTitle>
        <DialogDescription>
          Create a new topic area for your content strategy.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-4 py-4">
        <div className="space-y-2">
          <Label htmlFor="new-pillar-name">Name</Label>
          <Input
            id="new-pillar-name"
            placeholder="e.g., Personal Finance, Tech Reviews, Fitness"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-pillar-desc">Description (optional)</Label>
          <Textarea
            id="new-pillar-desc"
            placeholder="What kind of content falls under this pillar?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="min-h-[60px]"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="new-pillar-kw">Keywords (comma-separated)</Label>
          <Input
            id="new-pillar-kw"
            placeholder="budgeting, investing, saving"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label>Color</Label>
          <div className="flex flex-wrap gap-2">
            {PILLAR_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                className={cn(
                  "h-7 w-7 rounded-full border-2 transition-transform",
                  color === c
                    ? "scale-125 border-foreground"
                    : "border-transparent hover:scale-110"
                )}
                style={{ backgroundColor: c }}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending || !name.trim()}>
          {isPending ? "Adding..." : "Add Pillar"}
        </Button>
      </DialogFooter>
    </form>
  );
}
