"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Youtube,
  Instagram,
  Music2,
  Moon,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  ContentMission,
  ContentStatus,
  Platform,
  ContentFormat,
} from "@genesis/shared";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

// ── Helpers ────────────────────────────────────────────────

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MISSION_CONFIG: Record<
  string,
  { label: string; colorClass: string; dotClass: string }
> = {
  [ContentMission.ATTRACT]: {
    label: "Attract",
    colorClass: "bg-attract text-white",
    dotClass: "bg-attract",
  },
  [ContentMission.NURTURE]: {
    label: "Nurture",
    colorClass: "bg-nurture text-white",
    dotClass: "bg-nurture",
  },
  [ContentMission.POSITION]: {
    label: "Position",
    colorClass: "bg-position text-white",
    dotClass: "bg-position",
  },
  [ContentMission.CONVERT]: {
    label: "Convert",
    colorClass: "bg-convert text-white",
    dotClass: "bg-convert",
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

const PLATFORM_ICONS: Record<string, React.ElementType> = {
  [Platform.YOUTUBE]: Youtube,
  [Platform.INSTAGRAM]: Instagram,
  [Platform.TIKTOK]: Music2,
};

const FORMAT_LABELS: Record<string, string> = {
  [ContentFormat.LONG_FORM]: "Long Form",
  [ContentFormat.SHORT_FORM]: "Short Form",
  [ContentFormat.REEL]: "Reel",
  [ContentFormat.STORY]: "Story",
  [ContentFormat.CAROUSEL]: "Carousel",
  [ContentFormat.LIVE]: "Live",
  [ContentFormat.POST]: "Post",
};

function formatDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMonthDays(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startDayOfWeek = firstDay.getDay();
  const totalDays = lastDay.getDate();

  const days: { date: Date; isCurrentMonth: boolean }[] = [];

  // Fill in leading days from previous month
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const d = new Date(year, month, -i);
    days.push({ date: d, isCurrentMonth: false });
  }

  // Current month days
  for (let i = 1; i <= totalDays; i++) {
    days.push({ date: new Date(year, month, i), isCurrentMonth: true });
  }

  // Fill trailing days to complete the grid (always 6 rows = 42 cells)
  while (days.length < 42) {
    const d = new Date(year, month + 1, days.length - startDayOfWeek - totalDays + 1);
    days.push({ date: d, isCurrentMonth: false });
  }

  return days;
}

function getWeekDays(baseDate: Date) {
  const day = baseDate.getDay();
  const start = new Date(baseDate);
  start.setDate(start.getDate() - day);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getWeekNumber(date: Date): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const week1 = new Date(d.getFullYear(), 0, 4);
  return (
    1 +
    Math.round(
      ((d.getTime() - week1.getTime()) / 86400000 -
        3 +
        ((week1.getDay() + 6) % 7)) /
        7
    )
  );
}

// ── Types ──────────────────────────────────────────────────

interface CalendarSlot {
  id: string;
  contentPieceId: string | null;
  date: string;
  isRestWeek?: boolean;
  platform?: string | null;
  timeSlot?: string | null;
  isContentSeason?: boolean | null;
  contentPiece?: {
    id: string;
    title?: string | null;
    mission?: string | null;
    status?: string | null;
    platform?: string | null;
    format?: string | null;
    pillarId?: string | null;
  } | null;
  [key: string]: unknown;
}

// ── Main Page ──────────────────────────────────────────────

export default function StrategyCalendarPage() {
  const today = useMemo(() => new Date(), []);
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [weekBase, setWeekBase] = useState(today);
  const [newContentDialogOpen, setNewContentDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(
    formatDateString(today)
  );
  const [editSlot, setEditSlot] = useState<CalendarSlot | null>(null);
  const [restWeeks, setRestWeeks] = useState<Set<number>>(new Set());

  const utils = trpc.useUtils();

  // Compute date range for the current view
  const { startDate, endDate } = useMemo(() => {
    if (viewMode === "month") {
      const first = new Date(currentYear, currentMonth, 1);
      const last = new Date(currentYear, currentMonth + 1, 0);
      // Extend to cover days visible from adjacent months
      const start = new Date(first);
      start.setDate(start.getDate() - first.getDay());
      const end = new Date(last);
      end.setDate(end.getDate() + (6 - last.getDay()));
      return { startDate: start, endDate: end };
    } else {
      const days = getWeekDays(weekBase);
      return { startDate: days[0], endDate: days[6] };
    }
  }, [viewMode, currentYear, currentMonth, weekBase]);

  const slotsQuery = trpc.calendar.getSlots.useQuery({ startDate, endDate });
  const pillarsQuery = trpc.pillars.list.useQuery();

  const slots = slotsQuery.data ?? [];
  const pillars = pillarsQuery.data ?? [];

  // Index slots by date string for O(1) lookup
  const slotsByDate = useMemo(() => {
    const map: Record<string, CalendarSlot[]> = {};
    for (const slot of slots) {
      const dateKey = slot.date.substring(0, 10);
      if (!map[dateKey]) map[dateKey] = [];
      map[dateKey].push(slot);
    }
    return map;
  }, [slots]);

  // Navigation handlers
  const goToPrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const goToNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const goToPrevWeek = () => {
    const d = new Date(weekBase);
    d.setDate(d.getDate() - 7);
    setWeekBase(d);
  };

  const goToNextWeek = () => {
    const d = new Date(weekBase);
    d.setDate(d.getDate() + 7);
    setWeekBase(d);
  };

  const goToToday = () => {
    const now = new Date();
    setCurrentYear(now.getFullYear());
    setCurrentMonth(now.getMonth());
    setWeekBase(now);
  };

  const handleDayClick = (date: Date) => {
    setSelectedDate(formatDateString(date));
    setNewContentDialogOpen(true);
  };

  const handleSlotClick = (slot: CalendarSlot) => {
    setEditSlot(slot);
  };

  const toggleRestWeek = (weekNum: number) => {
    setRestWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(weekNum)) {
        next.delete(weekNum);
      } else {
        next.add(weekNum);
      }
      return next;
    });
  };

  // Month display
  const monthLabel = new Date(currentYear, currentMonth).toLocaleString(
    "default",
    { month: "long", year: "numeric" }
  );

  // Week display
  const weekDays = useMemo(() => getWeekDays(weekBase), [weekBase]);
  const weekLabel = `${weekDays[0].toLocaleDateString("default", { month: "short", day: "numeric" })} - ${weekDays[6].toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" })}`;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Strategy Engine
          </h1>
          <p className="text-muted-foreground">
            Plan, schedule, and balance your content calendar.
          </p>
        </div>
        <Button onClick={() => {
          setSelectedDate(formatDateString(new Date()));
          setNewContentDialogOpen(true);
        }}>
          <Plus className="mr-1 h-4 w-4" />
          New Content
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-border">
        <Link
          href="/strategy"
          className="border-b-2 border-primary px-3 pb-2 text-sm font-medium text-foreground"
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
          className="border-b-2 border-transparent px-3 pb-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          Series
        </Link>
      </div>

      {/* Calendar Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={viewMode === "month" ? goToPrevMonth : goToPrevWeek}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={viewMode === "month" ? goToNextMonth : goToNextWeek}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <span className="ml-2 text-lg font-semibold">
            {viewMode === "month" ? monthLabel : weekLabel}
          </span>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-border p-0.5">
          <button
            onClick={() => setViewMode("month")}
            className={cn(
              "rounded px-3 py-1 text-xs font-medium transition-colors",
              viewMode === "month"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Month
          </button>
          <button
            onClick={() => setViewMode("week")}
            className={cn(
              "rounded px-3 py-1 text-xs font-medium transition-colors",
              viewMode === "week"
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Week
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      {slotsQuery.isLoading ? (
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-px">
            {DAY_NAMES.map((d) => (
              <div
                key={d}
                className="py-2 text-center text-xs font-medium text-muted-foreground"
              >
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-px rounded-lg border border-border bg-border">
            {Array.from({ length: 35 }).map((_, i) => (
              <div key={i} className="bg-background p-2">
                <Skeleton className="h-4 w-6" />
                <Skeleton className="mt-1 h-3 w-12" />
              </div>
            ))}
          </div>
        </div>
      ) : viewMode === "month" ? (
        <MonthView
          year={currentYear}
          month={currentMonth}
          today={today}
          slotsByDate={slotsByDate}
          restWeeks={restWeeks}
          onDayClick={handleDayClick}
          onSlotClick={handleSlotClick}
          onToggleRestWeek={toggleRestWeek}
        />
      ) : (
        <WeekView
          days={weekDays}
          today={today}
          slotsByDate={slotsByDate}
          pillars={pillars}
          onDayClick={handleDayClick}
          onSlotClick={handleSlotClick}
        />
      )}

      {/* New Content Dialog */}
      <NewContentDialog
        open={newContentDialogOpen}
        onOpenChange={setNewContentDialogOpen}
        defaultDate={selectedDate}
        pillars={pillars}
        onCreated={() => {
          utils.calendar.getSlots.invalidate();
          utils.contentPieces.list.invalidate();
          setNewContentDialogOpen(false);
        }}
      />

      {/* Edit Slot / View Content Piece Dialog */}
      {editSlot && (
        <EditSlotDialog
          slot={editSlot}
          pillars={pillars}
          onClose={() => setEditSlot(null)}
          onUpdated={() => {
            utils.calendar.getSlots.invalidate();
            utils.contentPieces.list.invalidate();
            setEditSlot(null);
          }}
        />
      )}
    </div>
  );
}

// ── Month View ─────────────────────────────────────────────

interface MonthViewProps {
  year: number;
  month: number;
  today: Date;
  slotsByDate: Record<string, CalendarSlot[]>;
  restWeeks: Set<number>;
  onDayClick: (date: Date) => void;
  onSlotClick: (slot: CalendarSlot) => void;
  onToggleRestWeek: (weekNum: number) => void;
}

function MonthView({
  year,
  month,
  today,
  slotsByDate,
  restWeeks,
  onDayClick,
  onSlotClick,
  onToggleRestWeek,
}: MonthViewProps) {
  const days = useMemo(() => getMonthDays(year, month), [year, month]);

  return (
    <div>
      {/* Day headers */}
      <div className="grid grid-cols-7 gap-px">
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            className="py-2 text-center text-xs font-medium text-muted-foreground"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Day cells */}
      <div className="grid grid-cols-7 gap-px rounded-lg border border-border bg-border">
        {days.map((day, index) => {
          const dateStr = formatDateString(day.date);
          const daySlots = slotsByDate[dateStr] ?? [];
          const isToday = isSameDay(day.date, today);
          const weekNum = getWeekNumber(day.date);
          const isRest = restWeeks.has(weekNum);
          const isWeekStart = day.date.getDay() === 0;

          return (
            <div
              key={index}
              className={cn(
                "relative min-h-[80px] cursor-pointer bg-background p-1.5 transition-colors hover:bg-accent/30 sm:min-h-[100px] sm:p-2",
                !day.isCurrentMonth && "bg-muted/30",
                isRest && "bg-muted/60",
                daySlots.length === 0 &&
                  day.isCurrentMonth &&
                  "border border-dashed border-border/50"
              )}
              onClick={() => onDayClick(day.date)}
            >
              {/* Date number */}
              <div className="flex items-center justify-between">
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs",
                    isToday && "bg-primary text-primary-foreground font-bold",
                    !day.isCurrentMonth && "text-muted-foreground"
                  )}
                >
                  {day.date.getDate()}
                </span>
                {/* Rest week toggle (only on Sunday cells) */}
                {isWeekStart && day.isCurrentMonth && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleRestWeek(weekNum);
                    }}
                    className={cn(
                      "rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground",
                      isRest && "text-amber-500"
                    )}
                    title={isRest ? "Remove rest week" : "Mark as rest week"}
                  >
                    <Moon className="h-3 w-3" />
                  </button>
                )}
              </div>

              {/* Content pieces */}
              <div className="mt-1 flex flex-col gap-0.5">
                {daySlots.slice(0, 3).map((slot) => {
                  const mission = slot.contentPiece?.mission;
                  const cfg = mission ? MISSION_CONFIG[mission] : null;

                  return (
                    <button
                      key={slot.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSlotClick(slot);
                      }}
                      className={cn(
                        "truncate rounded px-1 py-0.5 text-left text-[10px] font-medium leading-tight transition-opacity hover:opacity-80",
                        cfg?.colorClass ?? "bg-muted text-foreground"
                      )}
                      title={slot.contentPiece?.title ?? "Untitled"}
                    >
                      {slot.contentPiece?.title ?? "Untitled"}
                    </button>
                  );
                })}
                {daySlots.length > 3 && (
                  <span className="text-[10px] text-muted-foreground">
                    +{daySlots.length - 3} more
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Week View ──────────────────────────────────────────────

interface WeekViewProps {
  days: Date[];
  today: Date;
  slotsByDate: Record<string, CalendarSlot[]>;
  pillars: { id: string; name: string; color: string | null }[];
  onDayClick: (date: Date) => void;
  onSlotClick: (slot: CalendarSlot) => void;
}

function WeekView({
  days,
  today,
  slotsByDate,
  pillars,
  onDayClick,
  onSlotClick,
}: WeekViewProps) {
  const pillarMap = useMemo(() => {
    const m: Record<string, { name: string; color: string | null }> = {};
    for (const p of pillars) {
      m[p.id] = { name: p.name, color: p.color };
    }
    return m;
  }, [pillars]);

  return (
    <div className="grid grid-cols-7 gap-px rounded-lg border border-border bg-border">
      {days.map((date, index) => {
        const dateStr = formatDateString(date);
        const daySlots = slotsByDate[dateStr] ?? [];
        const isToday = isSameDay(date, today);

        return (
          <div
            key={index}
            className="min-h-[300px] bg-background"
          >
            {/* Day header */}
            <div
              className={cn(
                "sticky top-0 z-10 border-b border-border bg-background p-2 text-center",
                isToday && "bg-primary/5"
              )}
            >
              <p className="text-xs text-muted-foreground">
                {DAY_NAMES[date.getDay()]}
              </p>
              <p
                className={cn(
                  "text-lg font-semibold",
                  isToday && "text-primary"
                )}
              >
                {date.getDate()}
              </p>
            </div>

            {/* Slots */}
            <div className="space-y-1.5 p-1.5">
              {daySlots.length === 0 ? (
                <button
                  onClick={() => onDayClick(date)}
                  className="flex w-full items-center justify-center rounded border border-dashed border-border/50 p-4 text-xs text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                >
                  <Plus className="mr-1 h-3 w-3" />
                  Add
                </button>
              ) : (
                <>
                  {daySlots.map((slot) => {
                    const piece = slot.contentPiece;
                    const mission = piece?.mission;
                    const cfg = mission ? MISSION_CONFIG[mission] : null;
                    const PlatformIcon = piece?.platform
                      ? PLATFORM_ICONS[piece.platform]
                      : null;
                    const pillar = piece?.pillarId
                      ? pillarMap[piece.pillarId]
                      : null;

                    return (
                      <button
                        key={slot.id}
                        onClick={() => onSlotClick(slot)}
                        className="w-full rounded border border-border p-2 text-left transition-shadow hover:shadow-md"
                      >
                        <p className="truncate text-xs font-medium">
                          {piece?.title ?? "Untitled"}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {cfg && (
                            <Badge
                              className={cn(
                                "text-[10px] px-1.5 py-0",
                                cfg.colorClass
                              )}
                            >
                              {cfg.label}
                            </Badge>
                          )}
                          {piece?.status && (
                            <Badge
                              variant="outline"
                              className="text-[10px] px-1.5 py-0"
                            >
                              {STATUS_LABELS[piece.status] ?? piece.status}
                            </Badge>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          {PlatformIcon && (
                            <PlatformIcon className="h-3 w-3 text-muted-foreground" />
                          )}
                          {pillar && (
                            <span
                              className="text-[10px] text-muted-foreground"
                              style={{ color: pillar.color ?? undefined }}
                            >
                              {pillar.name}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                  <button
                    onClick={() => onDayClick(date)}
                    className="flex w-full items-center justify-center rounded border border-dashed border-border/50 p-1 text-[10px] text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    <Plus className="mr-0.5 h-2.5 w-2.5" />
                    Add
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── New Content Dialog ─────────────────────────────────────

interface NewContentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  pillars: { id: string; name: string }[];
  onCreated: () => void;
}

function NewContentDialog({
  open,
  onOpenChange,
  defaultDate,
  pillars,
  onCreated,
}: NewContentDialogProps) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [mission, setMission] = useState<string>(ContentMission.ATTRACT);
  const [pillarId, setPillarId] = useState<string>("");
  const [platform, setPlatform] = useState<string>(Platform.YOUTUBE);
  const [format, setFormat] = useState<string>(ContentFormat.LONG_FORM);
  const [scheduledDate, setScheduledDate] = useState(defaultDate);

  // Reset when defaultDate changes or dialog opens
  const handleOpenChange = (val: boolean) => {
    if (val) {
      setTitle("");
      setTopic("");
      setMission(ContentMission.ATTRACT);
      setPillarId("");
      setPlatform(Platform.YOUTUBE);
      setFormat(ContentFormat.LONG_FORM);
      setScheduledDate(defaultDate);
    }
    onOpenChange(val);
  };

  const createPiece = trpc.contentPieces.create.useMutation();
  const createSlot = trpc.calendar.createSlot.useMutation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const piece = await createPiece.mutateAsync({
        title: title.trim(),
        topic: topic.trim() || undefined,
        mission: mission as ContentMission,
        pillarId: pillarId || undefined,
        platform: platform as Platform,
        format: format as ContentFormat,
        status: ContentStatus.IDEA,
      });

      await createSlot.mutateAsync({
        contentPieceId: piece.id,
        date: new Date(scheduledDate + "T00:00:00"),
      });

      onCreated();
    } catch {
      // Error is displayed via mutation state
    }
  };

  const isPending = createPiece.isPending || createSlot.isPending;
  const error = createPiece.error?.message || createSlot.error?.message;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>New Content Piece</DialogTitle>
            <DialogDescription>
              Add a new piece of content to your calendar.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nc-title">Title</Label>
              <Input
                id="nc-title"
                placeholder="What is this content about?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="nc-topic">Topic (optional)</Label>
              <Input
                id="nc-topic"
                placeholder="Specific topic or angle"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nc-mission">Mission</Label>
                <Select
                  id="nc-mission"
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

              <div className="space-y-2">
                <Label htmlFor="nc-pillar">Pillar</Label>
                <Select
                  id="nc-pillar"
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
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nc-platform">Platform</Label>
                <Select
                  id="nc-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                >
                  {Object.entries(Platform).map(([key, val]) => (
                    <option key={val} value={val}>
                      {key.charAt(0) + key.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="nc-format">Format</Label>
                <Select
                  id="nc-format"
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  {Object.entries(ContentFormat).map(([key, val]) => (
                    <option key={val} value={val}>
                      {FORMAT_LABELS[val] ?? key}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nc-date">Scheduled Date</Label>
              <Input
                id="nc-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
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
            <Button type="submit" disabled={isPending || !title.trim()}>
              {isPending ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ── Edit Slot Dialog ───────────────────────────────────────

interface EditSlotDialogProps {
  slot: CalendarSlot;
  pillars: { id: string; name: string }[];
  onClose: () => void;
  onUpdated: () => void;
}

function EditSlotDialog({
  slot,
  pillars,
  onClose,
  onUpdated,
}: EditSlotDialogProps) {
  const piece = slot.contentPiece;

  const [title, setTitle] = useState(piece?.title ?? "");
  const [mission, setMission] = useState(piece?.mission ?? ContentMission.ATTRACT);
  const [pillarId, setPillarId] = useState(piece?.pillarId ?? "");
  const [platform, setPlatform] = useState(piece?.platform ?? Platform.YOUTUBE);
  const [format, setFormat] = useState(piece?.format ?? ContentFormat.LONG_FORM);
  const [status, setStatus] = useState(piece?.status ?? ContentStatus.IDEA);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updatePiece = trpc.contentPieces.update.useMutation();
  const deletePiece = trpc.contentPieces.delete.useMutation();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!piece) return;

    try {
      await updatePiece.mutateAsync({
        id: piece.id,
        data: {
          title: title.trim(),
          mission: mission as ContentMission,
          pillarId: pillarId || undefined,
          platform: platform as Platform,
          format: format as ContentFormat,
          status: status as ContentStatus,
        },
      });
      onUpdated();
    } catch {
      // Error shown via mutation state
    }
  };

  const handleDelete = async () => {
    if (!piece) return;
    try {
      await deletePiece.mutateAsync({ id: piece.id });
      onUpdated();
    } catch {
      // Error shown via mutation state
    }
  };

  const isPending = updatePiece.isPending || deletePiece.isPending;
  const error =
    updatePiece.error?.message || deletePiece.error?.message;

  return (
    <Dialog open={true} onOpenChange={(val) => !val && onClose()}>
      <DialogContent>
        <form onSubmit={handleSave}>
          <DialogHeader>
            <DialogTitle>Edit Content Piece</DialogTitle>
            <DialogDescription>
              Update or remove this content piece.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="ec-title">Title</Label>
              <Input
                id="ec-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ec-mission">Mission</Label>
                <Select
                  id="ec-mission"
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

              <div className="space-y-2">
                <Label htmlFor="ec-status">Status</Label>
                <Select
                  id="ec-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {Object.entries(ContentStatus).map(([key, val]) => (
                    <option key={val} value={val}>
                      {STATUS_LABELS[val] ?? key}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="ec-pillar">Pillar</Label>
                <Select
                  id="ec-pillar"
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
                <Label htmlFor="ec-platform">Platform</Label>
                <Select
                  id="ec-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value)}
                >
                  {Object.entries(Platform).map(([key, val]) => (
                    <option key={val} value={val}>
                      {key.charAt(0) + key.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="ec-format">Format</Label>
              <Select
                id="ec-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
              >
                {Object.entries(ContentFormat).map(([key, val]) => (
                  <option key={val} value={val}>
                    {FORMAT_LABELS[val] ?? key}
                  </option>
                ))}
              </Select>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <div className="flex w-full items-center justify-between">
              <div>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={handleDelete}
                      disabled={isPending}
                    >
                      {deletePiece.isPending ? "Deleting..." : "Confirm Delete"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete
                  </Button>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onClose}
                  disabled={isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending || !title.trim()}>
                  {updatePiece.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
